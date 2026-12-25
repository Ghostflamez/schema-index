import {spawn} from 'node:child_process';
import {existsSync} from 'node:fs';
import {resolve} from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';
import {once} from 'node:events';
import {config,start} from './main.js';
import {mlClient} from './ml-client.js';

const root=resolve(import.meta.dirname,'../..');
const port=Number(process.env.ML_PORT||8731);
const options=config({...process.env,MODE:'local',ML_URL:'http://127.0.0.1:'+port},[]);
const client=mlClient(options.mlUrl,options.mlKey,1000);
let child,mock,server;
function close() {
  if(child?.exitCode===null) child.kill();
  mock?.close();
  server?.close();
}
process.once('exit',close);
for(const signal of ['SIGINT','SIGTERM']) process.once(signal,()=>{close();process.exit();});
async function healthy() {
  try { const h=await client.health();return h.status==='ok'&&h.mode==='local'; } catch { return false; }
}
async function launchML() {
  if(await healthy()) return;
  if(existsSync(resolve(root,'ml/marathon_ml'))) {
    child=spawn(process.env.PYTHON||'python',['-B','-m','marathon_ml','serve'],{
      cwd:resolve(root,'ml'),stdio:'inherit',windowsHide:true,env:{...process.env,
        ML_KEY:options.mlKey,ML_MODE:'local',ML_DATA_DIR:resolve(root,'userdata/ml'),
        CATALOG_DIR:resolve(root,'web/data'),HOST:'127.0.0.1',PORT:String(port)}
    });
    let failed=false;
    child.once('error',()=>{failed=true;});
    for(let i=0;i<80&&!failed&&child.exitCode===null;i++){
      await delay(250);
      if(await healthy()) return;
    }
    if(child.exitCode===null) child.kill();
  }
  console.warn('真实 ML 不可用，使用内存 mock-ml（不训练）');
  const {mockML}=await import('../mock-ml/index.js');
  mock=mockML({key:options.mlKey}).listen(port,'127.0.0.1');
  await once(mock,'listening');
}
await launchML();
server=start(options);
