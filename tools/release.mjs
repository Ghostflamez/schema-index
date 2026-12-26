import {createHash} from 'node:crypto';
import {existsSync,readFileSync,writeFileSync,readdirSync,mkdirSync,mkdtempSync,cpSync,rmSync,renameSync,openSync,closeSync} from 'node:fs';
import {resolve,join,dirname,posix} from 'node:path';
import {tmpdir} from 'node:os';
import {execFileSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';
import {transitionPage,transitionWorker} from '../server/src/transition.js';
import {storageVersion} from '../web/src/migrations.js';
import {cdnHashes} from '../web/src/recognize/vendor.js';

const root=resolve(import.meta.dirname,'..');
const read=file=>readFileSync(file,'utf8');
const json=data=>JSON.stringify(data,null,2)+'\n';
const hash=data=>createHash('sha256').update(data).digest('hex');
const marker=/^\/\/ <release>\r?\n[\s\S]*?^\/\/ <\/release>/m;
export function bump(version,kind) {
  const n=['major','minor','patch'].indexOf(kind);
  if(n<0 || !/^\d+\.\d+\.\d+$/.test(version)) throw Error('Expected major, minor or patch and a numeric version');
  return version.split('.').map((s,i)=>i<n?s:i===n?Number(s)+1:0).join('.');
}

function block({version,build,shell,iconsHash,vendorHash,vendor,fonts,fontsHash}) {
  const runtime={icons:iconsHash.slice(0,16),vendor:vendorHash.slice(0,16),
    fonts:fontsHash.slice(0,16),fontFiles:Object.keys(fonts),
    cdn:Object.keys(vendor).filter(url=>url.startsWith('https://'))};
  return '// <release>\nconst version = '+JSON.stringify(version)+';\nconst build = '+JSON.stringify(build)+
    ';\nconst runtime = '+JSON.stringify(runtime,null,2)+
    ';\nconst files = '+JSON.stringify(Object.keys(shell),null,2)+';\n// </release>';
}
function scan(web,pages) {
  const shell={},icons={},fonts={},vendor=pages?{}:{...cdnHashes};
  function visit(dir) {
    for(const entry of readdirSync(join(web,dir),{withFileTypes:true}).sort((a,b)=>a.name<b.name?-1:1)) {
      if(entry.name.startsWith('.')||entry.isSymbolicLink()) continue;
      const file=dir+entry.name;
      if(entry.isDirectory()) {visit(file+'/');continue;}
      if(file==='sw.js'||file==='version.json'||file==='_headers') continue;
      if(file.startsWith('assets/fonts/') && file.endsWith('.woff2')) {
        fonts[file]=hash(readFileSync(join(web,file))).slice(0,16);
      } else if(/^(vendor|data\/icons)\//.test(file)) {
        const group=file.startsWith('vendor/')?vendor:icons;
        group[file]=hash(readFileSync(join(web,file))).slice(0,16);
      } else if(!file.startsWith('data/') || ['data/app-data.json','data/review.json'].includes(file)) {
        shell[file]=hash(readFileSync(join(web,file))).slice(0,16);
      }
    }
  }
  visit('');
  return {shell,iconsHash:hash(json(icons)),vendorHash:hash(json(vendor)),fontsHash:hash(json(fonts)),icons,vendor,fonts};
}
function manifest(web,version,time,pages=false) {
  const data=JSON.parse(read(join(web,'data/app-data.json')));
  const meta={version,dataVersion:data.dataVersion??data.version,storage:storageVersion,...scan(web,pages)};
  const body=read(join(web,'sw.js')).replace(marker,'');
  return {...meta,build:time+'-'+hash(json(meta)+body).slice(0,8)};
}
export function verify(dir=root) {
  return verifyWeb(join(dir,'web'),JSON.parse(read(join(dir,'package.json'))).version);
}
export function pagesManifest(web,version,time) {
  const meta=manifest(web,version,time,true);
  write(join(web,'version.json'),json(meta));
  write(join(web,'sw.js'),read(join(web,'sw.js')).replace(marker,()=>block(meta)));
  verifyWeb(web,version,true);
  return meta;
}
function verifyWeb(web,version,pages=false) {
  const meta=JSON.parse(read(join(web,'version.json')));
  const expected=manifest(web,version,meta.build.slice(0,-9),pages);
  if(json(expected)!==json(meta)||read(join(web,'sw.js')).match(marker)?.[0]!==block(meta))
    throw Error('发布清单、文件哈希或 SW 标记块不一致');
  function check(file,url) {
    if(!url || /^(?:#|\/\/|[a-z]+:)/i.test(url)) return;
    const path=decodeURIComponent(new URL(url,'https://app.invalid/'+file).pathname.slice(1));
    if(!/^(vendor|data\/icons)\//.test(path) && !Object.hasOwn(meta.shell,path) && !Object.hasOwn(meta.fonts,path))
      throw Error('预缓存缺少 '+path+' (引用自 '+file+')');
  }
  for(const file of Object.keys(meta.shell)) {
    const pattern=file.endsWith('.html')?/\b(?:src|href)\s*=\s*["']([^"']+)/gi:
      file.endsWith('.css')?/url\(\s*["']?([^"')\s]+)/g:
      file.endsWith('.js')?/\b(?:from\s*|import\s*(?:\(\s*)?)["'](\.[^"']+)/g:null;
    if(pattern) for(const [,url] of read(join(web,file)).matchAll(pattern)) check(file,url);
    if(file.endsWith('.webmanifest')) for(const icon of JSON.parse(read(join(web,file))).icons) check(file,icon.src);
  }
}
function titles(dir,version,history) {
  if(!existsSync(join(dir,'.git'))) return '';
  const temp=mkdtempSync(join(tmpdir(),'schema-log-')),file=join(temp,'titles');
  try {
    const log=(...args)=>{
      const fd=openSync(file,'w');
      try {execFileSync('git',['log',...args],{cwd:dir,stdio:['ignore',fd,'ignore']});}
      finally {closeSync(fd);}
      return read(file).trim();
    };
    const last=history.match(/<!-- head:([a-f0-9]+) -->/)?.[1] ||
      log('-1','--format=%H','--grep=^v'+version.replaceAll('.','\\.')+'[^0-9]');
    const head=log('-1','--format=%H');
    const lines=log('--format=%s',...(last?[last+'..HEAD']:[]));
    return (lines?lines.split('\n').map(line=>'- '+line).join('\n')+'\n':'')+'\n<!-- head:'+head+' -->\n';
  } catch {return '';}
  finally {rmSync(temp,{recursive:true,force:true});}
}
function run(command,args,cwd=root,env=process.env) {
  console.log('>',command,...args);
  execFileSync(command,args,{cwd,stdio:'inherit',env});
}
function testML() {
  // ML tests put TemporaryDirectory(dir=ROOT) inside their package. Isolate those writes.
  const temp=mkdtempSync(join(tmpdir(),'schema-ml-'));
  try {
    for(const name of ['ml/marathon_ml','ml/tests','ml/tools','ml/eval','ml/models/initial',
      'contracts/examples','web/src','tests/png.mjs',...['10','40','50'].map(n=>'ref/QQ_2026-12-25_15-16-'+n+'.png')])
      cpSync(join(root,name),join(temp,name),{recursive:true,filter:p=>!p.endsWith('__pycache__')});
    run(process.env.PYTHON||'python',['-B','-m','unittest','discover','-s','tests'],join(temp,'ml'),
      {...process.env,CATALOG_DIR:join(root,'web/data'),PYTHONUTF8:'1',PYTHONDONTWRITEBYTECODE:'1'});
  } finally {rmSync(temp,{recursive:true,force:true,maxRetries:3});}
}
function tests({skipML}) {
  if(process.env.npm_execpath) run(process.execPath,[process.env.npm_execpath,'test']);
  else run(process.execPath,['--experimental-test-isolation=none','--test','tests/index.js','server/test/index.mjs']);
  if(!skipML) testML();
  else console.warn('跳过 ML 单元测试');
  run(process.execPath,['--experimental-test-isolation=none','--test','server/test/contracts.mjs']);
}
function write(file,data) {
  mkdirSync(dirname(file),{recursive:true});
  const temp=file+'.release-'+process.pid;
  try {writeFileSync(temp,data);renameSync(temp,file);}
  finally {rmSync(temp,{force:true});}
}
export function release(kind,{dir=root,portable=false,skipML=false,runTests=tests}={}) {
  const pkg=JSON.parse(read(join(dir,'package.json')));
  const previous=pkg.version, version=pkg.version=bump(previous,kind);
  const config=JSON.parse(read(join(dir,'deploy/migrations.json')));
  const backups=new Map();
  function put(name,data) {
    const file=join(dir,name);
    if(backups.has(file)) throw Error('发布文件路径冲突 '+file);
    backups.set(file,existsSync(file)?readFileSync(file):null);
    write(file,data);
  }
  const time=new Date().toISOString();
  const history=existsSync(join(dir,'CHANGELOG.md'))?read(join(dir,'CHANGELOG.md')):'';
  const entry='## v'+version+' · '+time.slice(0,10)+'\n\n'+titles(dir,previous,history);
  try {
    put('package.json',json(pkg));
    put('web/CHANGELOG.md',entry.replace(/<!-- head:.* -->\n/,''));
    const web=join(dir,'web'), worker=read(join(web,'sw.js'));
    const script=join(dir,'tools/fonts/subset.py');
    if(existsSync(script)) {
      const temp=mkdtempSync(join(tmpdir(),'schema-font-'));
      const output=join(temp,'subset.woff2');
      try {
        run(process.env.PYTHON||'python',['-B','-X','utf8',script,output],dir);
        put('web/assets/fonts/noto-sans-sc/NotoSansSC-900.woff2',readFileSync(output));
      } finally {rmSync(temp,{recursive:true,force:true});}
    }
    if(!marker.test(worker)) throw Error('缺少 SW 发布标记');
    const meta=manifest(web,version,time);
    put('web/version.json',json(meta));
    put('web/sw.js',worker.replace(marker,()=>block(meta)));
    for(const path of config.paths) {
      if(![path.from,path.to].every(p=>/^\/(?:[a-zA-Z0-9_-]+\/)*$/.test(p)) || path.from===path.to ||
        path.from.startsWith('/web/')) throw Error('过渡路径无效');
      put(posix.join(path.from.slice(1),'index.html'),transitionPage(path,config.origins));
      put(posix.join(path.from.slice(1),'sw.js'),transitionWorker(path));
    }
    console.log('v'+previous+' → v'+version,meta.build,Object.keys(meta.shell).length+' shell files');
    runTests({skipML});
    verify(dir);
    console.log('发布一致性检查通过');
    if(portable) run('powershell.exe',['-NoProfile','-ExecutionPolicy','Bypass','-File','deploy/portable/build.ps1'],dir);
    put('CHANGELOG.md',entry+'\n'+history);
    return meta;
  } catch(error) {
    const errors=[error];
    for(const [file,old] of [...backups].reverse()) {
      try {if(old===null) rmSync(file,{force:true});else write(file,old);}
      catch(e) {errors.push(e);}
    }
    if(errors.length>1) throw new AggregateError(errors,'发布回滚遇到错误');
    throw Error('发布失败，已回滚。'+error.message,{cause:error});
  }
}
if(process.argv[1] && pathToFileURL(process.argv[1]).href===import.meta.url) {
  const args=process.argv.slice(2);
  const kind=args.shift()??'patch';
  if(args.some(x=>!['--portable','--skip-ml-tests'].includes(x))) throw Error('未知发布参数');
  const meta=release(kind,{portable:args.includes('--portable')||process.env.npm_config_portable==='true',
    skipML:args.includes('--skip-ml-tests')||process.env.npm_config_skip_ml_tests==='true'});
  console.log('发布完成 v'+meta.version);
}
