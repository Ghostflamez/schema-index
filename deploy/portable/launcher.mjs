import {existsSync,mkdirSync,renameSync} from 'node:fs';
import {spawn,execFileSync} from 'node:child_process';
import {randomBytes} from 'node:crypto';
import {resolve} from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';
import {createServer} from 'node:net';
import {once} from 'node:events';
import {pathToFileURL} from 'node:url';

export function prepare(root=import.meta.dirname) {
  const python=resolve(root,'python/python.exe');
  const packages=resolve(root,'userdata/site-packages');
  mkdirSync(resolve(root,'userdata/ml'),{recursive:true});
  if(!existsSync(packages)) {
    const temp=packages+'-'+randomBytes(6).toString('hex');
    const code=[
      'import sys, pathlib, zipfile',
      'for wheel in pathlib.Path(sys.argv[1]).glob("*.whl"):',
      '    with zipfile.ZipFile(wheel) as z: z.extractall(sys.argv[2])'
    ].join('\n');
    execFileSync(python,['-B','-c',code,resolve(root,'wheels'),temp],{stdio:'inherit'});
    renameSync(temp,packages);
  }
  execFileSync(python,['-B','-c','import numpy, PIL, marathon_ml'],{stdio:'inherit'});
}

export async function launch({root=import.meta.dirname,port=8730,mlPort=8731,
  python=resolve(root,'python/python.exe'),mlCwd=resolve(root,'ml'),dbPath=resolve(root,'userdata/server.db'),mlArgs=['-B','-m','marathon_ml','serve'],open=true}={}) {
  const children=[];
  let stopping=false;
  function stop() {
    stopping=true;
    for(const child of children) if(child.exitCode===null && !child.killed) child.kill();
  }
  // All children share the foreground console on Windows. Closing the console
  // delivers CTRL_CLOSE_EVENT even when the launcher cannot finish its handler.
  for(const event of ['SIGINT','SIGTERM','SIGHUP','exit']) process.once(event,stop);
  const host='127.0.0.1',url='http://'+host+':'+port,mlUrl='http://'+host+':'+mlPort;
  const env={...process.env,ML_MODE:'local',HOST:host,ML_KEY:randomBytes(32).toString('hex'),ML_URL:mlUrl,
    DB_PATH:dbPath,ML_DATA_DIR:resolve(root,'userdata/ml'),CATALOG_DIR:resolve(root,'web/data')};
  async function run(cmd,args,cwd,PORT,health) {
    const child=spawn(cmd,args,{cwd,stdio:'inherit',env:{...env,PORT:String(PORT)}});
    children.push(child);
    child.on('error',e=>{console.error(e.message);stop();});
    child.on('exit',()=>{if(!stopping) stop();});
    for(let n=0;n<150 && !stopping;n++) {
      await delay(250);
      try {
        const res=await fetch(health,{signal:AbortSignal.timeout(2000)});
        if(res.ok && (await res.json()).mode==='local') return;
      } catch {}
    }
    throw Error('Service failed to start: '+health);
  }
  try {
    for(const p of [port,mlPort]) {
      const probe=createServer().listen(p,host);
      await once(probe,'listening');
      await new Promise(done=>probe.close(done));
    }
    await run(python,mlArgs,mlCwd,mlPort,mlUrl+'/v1/health');
    await run(process.execPath,['server/src/main.js','--mode','local'],root,port,url+'/api/v1/config');
    if(open) spawn('explorer.exe',[url+'/'],{windowsHide:true});
    console.log('Close this window to stop SCHEMA//INDEX');
    return {stop,children};
  } catch(error) { stop();throw error; }
}
if(process.argv[1] && pathToFileURL(process.argv[1]).href===import.meta.url) {
  prepare();
  if(!process.argv.includes('--prepare')) await launch();
}
