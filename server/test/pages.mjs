import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,mkdtempSync,readFileSync,rmSync,writeFileSync,truncateSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {Worker} from 'node:worker_threads';
import {once} from 'node:events';
import {fixture,signup,samples,listen,close} from './helpers.mjs';
import {config} from '../src/main.js';
import {http,asset} from '../src/http.js';
import {audit,buildPages,headers,vendorBytes} from '../../tools/build-pages.mjs';
import {capabilities,detect,adapter,resources,useResources} from '../../web/src/api/index.js';
import {readTitles} from '../../web/src/recognize/ocr.js';
import {installDOM} from '../../tests/mock-dom.mjs';
import {download,provider} from '../../web/src/recognize/model.js';
import {cdn,cdnHashes,tfURL} from '../../web/src/recognize/vendor.js';

const site='https://schema.example.com',api='https://api.schema.example.com';
const deploy={api,origin:site,vendor:'local'};
const values={apiOnly:true,corsOrigins:[site],publicApiOrigin:api};
const root=resolve(import.meta.dirname,'../..');
const tmp=t=>{
  const dir=mkdtempSync(join(tmpdir(),'schema-pages-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true,maxRetries:3}));
  return dir;
};

test('部署 · CORS 配置、精确来源、预检、错误响应和管理/迁移隔离',async t=>{
  assert.deepEqual(config({MODE:'cloud',CORS_ORIGINS:site+', https://www.example.com/'},[]).corsOrigins,
    [site,'https://www.example.com']);
  assert.deepEqual(config({},['--mode','cloud','--cors-origins',site]).corsOrigins,[site]);
  assert.deepEqual(config({CORS_ORIGINS:site},[]).corsOrigins,[]);
  for(const value of ['*','null',site+'/a','https://*.example.com',site+';']) assert.throws(()=>config({MODE:'cloud',CORS_ORIGINS:value},[]));
  const {base}=await fixture(t,values);
  const request=(path,origin=site,method='GET')=>fetch(base+path,{method,headers:{
    ...(origin?{Origin:origin}:{}),...(method==='OPTIONS'?{'Access-Control-Request-Method':'POST',
    'Access-Control-Request-Headers':'authorization, content-type'}:{})}});
  const r=await request('/api/v1/collection/ops',site,'OPTIONS');
  assert.equal(r.status,204);
  assert.equal(r.headers.get('access-control-allow-origin'),site);
  assert.equal(r.headers.get('vary'),'Origin');
  assert.equal(r.headers.get('access-control-allow-headers'),'Authorization, Content-Type');
  assert.equal(r.headers.get('access-control-allow-methods'),'GET, POST, PUT, DELETE, OPTIONS');
  assert.equal(r.headers.get('access-control-max-age'),'600');
  assert.equal(r.headers.get('access-control-allow-credentials'),null);
  const unauth=await request('/api/v1/me');
  assert.equal(unauth.status,401);
  assert.equal(unauth.headers.get('access-control-allow-origin'),site);
  assert.ok(!(await unauth.text()).includes('stack'));
  for (const response of [await request('/api/v1/config',site+'.evil'),await request('/api/v1/config',null),
    await request('/api/v1/register','null','OPTIONS'),await request('/admin/'),
    await request('/api/v1/admin/runs'),await request('/api/v1/migration')]) {
    assert.ok(![...response.headers.keys()].some(k=>k.startsWith('access-control-')));
    assert.ok(!response.headers.has('vary'));
  }
  assert.equal((await request('/api/v1/register',site+'.evil','POST')).status,400);
  assert.equal((await request('/admin/')).status,200);
  assert.equal((await request('/')).status,404);
  assert.equal((await request('/web/index.html')).status,404);
});

test('部署 · 跨域探测、注册恢复、Bearer 同步、样本上传和四个模型文件均使用 API 源',async t=>{
  const {base}=await fixture(t,values);
  const request=async (url,options)=>{
    if(url==='./deploy.json') {
      assert.equal(options.cache,'no-cache');
      return Response.json({...deploy,api:base});
    }
    assert.ok(url.startsWith(base+'/api/v1/'));
    assert.equal(options.credentials,'omit');
    const response=await fetch(url,{...options,headers:{Origin:site,...options.headers}});
    assert.equal(response.headers.get('access-control-allow-origin'),site);
    return response;
  };
  const client=await detect(request);
  assert.equal(client.vendor,'local');
  assert.equal(client.config.version,JSON.parse(readFileSync(join(root,'package.json'))).version);
  const {id}=await client.call('/register','POST',signup);
  client.token=(await client.call('/recover','POST',{id,pin:signup.pin})).token;
  assert.equal((await client.call('/me')).id,id);
  await client.call('/collection/ops','POST',{baseRev:0,ops:[{path:'owned',key:'abc',value:5,at:Date.now()}]});
  assert.equal((await client.call('/collection')).state.owned.abc.value,5);
  assert.equal((await client.call('/samples','POST',{batchId:'test',samples})).accepted,1);
  const m=await client.call('/model/current');
  const bundle=await download(m,client);
  assert.ok(bundle.weights.byteLength && bundle.galleryIndex.length && bundle.gallery.byteLength);
  // A v2.8 client ignores the additional capability flags.
  const previous=adapter('cloud',(path,options)=>fetch(base+path,options));
  previous.token=client.token;
  assert.equal((await previous.call('/me')).id,id);
});

test('部署 · 旧版功能协商、关闭模型/账号/同步/上传、离线保留自托管设置',async t=>{
  installDOM(t);
  const {connect}=await import('../../web/src/api/account.js');
  const old={version:'2.8.0',mode:'cloud',features:{sync:true,model:true,upload:true}};
  assert.deepEqual(capabilities(old),{sync:true,model:true,account:true,train:false,migration:false,upload:true});
  assert.equal(capabilities({...old,mode:'local',version:'2.0.0'}).migration,false);
  assert.ok(capabilities({...old,mode:'local'}).migration);
  assert.equal(capabilities({...old,version:'1.0.0'}).sync,false);
  assert.equal(capabilities({...old,features:undefined}).upload,false);
  assert.equal(capabilities({...old,features:{...old.features,account:false}}).sync,false);
  const calls=[];
  const client=await detect(async url=>{
    calls.push(url);
    return Response.json(url==='./deploy.json'?deploy:{...old,features:{sync:false,upload:false,model:false}});
  });
  const model=provider();
  await model.start(client);
  await model.check(client);
  assert.equal(model.status().mode,'static');
  const user=connect(client);
  assert.equal(user.track,undefined);
  assert.equal(user.upload,undefined);
  assert.deepEqual(calls,['./deploy.json',api+'/api/v1/config']);
  const offline=await detect(async url=>url==='./deploy.json'?Response.json(deploy):new Response('',{status:503}));
  assert.equal(offline.vendor,'local');
  assert.equal(offline.mode,'static');
});

test('部署 · Pages OCR 工作线程、核心和语言包只指向站点的子路径',async t=>{
  installDOM(t);
  const saved={...resources};
  t.after(()=>{Object.assign(resources,saved);delete globalThis.Tesseract;});
  document.baseURI=site+'/sub/';
  const fonts={};
  useResources('cloud',fonts,'local');
  assert.equal(fonts.href,undefined);
  let opts;
  globalThis.Tesseract={createWorker:async (lang,oem,options)=>{
    opts=options;
    return {setParameters(){},terminate(){}};
  }};
  await readTitles([],()=>{},new AbortController().signal);
  const vendor=document.baseURI+'vendor/';
  assert.equal(opts.workerBlobURL,false);
  assert.equal(opts.gzip,false);
  for(const path of [opts.workerPath,opts.corePath,opts.langPath+'/eng.traineddata',opts.langPath+'/chi_sim.traineddata']) {
    assert.ok(path.startsWith(vendor));
    assert.ok(Object.hasOwn(cdnHashes,cdn+path.slice(vendor.length)));
  }
});

test('部署 · Pages CSP 与 API 安全头使用相同指令，稳定文件名全部重新验证',async t=>{
  const {base}=await fixture(t,values);
  const policy=headers(api);
  const parse=text=>Object.fromEntries(text.split('; ').map(line=>{
    const [key,...list]=line.split(' ');return [key,list];
  }));
  const backend=parse((await fetch(base+'/api/v1/config')).headers.get('content-security-policy'));
  const pages=parse(policy.match(/Content-Security-Policy: (.+)/)[1]);
  assert.deepEqual(pages,{...backend,'connect-src':["'self'",api]});
  assert.deepEqual(pages['script-src'],["'self'",'blob:',"'wasm-unsafe-eval'"]);
  assert.deepEqual(pages['worker-src'],["'self'",'blob:']);
  assert.deepEqual(pages['font-src'],["'self'"]);
  assert.deepEqual(pages['img-src'],["'self'",'blob:','data:']);
  assert.doesNotMatch(policy,/immutable|jsdelivr|'unsafe-eval'/);
  for(const route of ['sw.js','version.json','deploy.json','index.html','data/*','vendor/*','assets/*'])
    assert.ok(policy.includes('/'+route+'\n  Cache-Control: no-cache'));
  assert.throws(()=>headers(api+'\n  Other: *'));
});

test('部署 · 下载仅限清单，摘要不匹配、第三方地址、文件超限都阻止构建',async t=>{
  const dir=tmp(t),file=join(dir,'test.js');
  await assert.rejects(vendorBytes('https://other.example/',file),/Unknown vendor/);
  await assert.rejects(vendorBytes(tfURL,file,async (url,options)=>{
    assert.equal(url,tfURL);assert.equal(options.redirect,'error');
    return new Response('broken');
  }),/SHA-256/);
  for(const url of ['https://bad.example','//other.example','https://api.schema.example.com.evil']) {
    writeFileSync(file,'fetch("'+url+'")');
    assert.throws(()=>audit(dir,api,site),/Third-party URL/);
  }
  truncateSync(file,25*1024*1024+1);
  assert.throws(()=>audit(dir,api,site),/25 MiB/);
});

const paths=Object.keys(cdnHashes).map(url=>'vendor/'+(url===tfURL?'tf.es2017.min.js':url.slice(cdn.length)));
test('部署 · Pages 真实自托管产物在根和子路径加载，TF.js 可执行，SW 清单无 CDN',
  {skip:!paths.every(path=>existsSync(join(root,'web',path)))},async t=>{
  const dist=tmp(t),out=join(dist,'pages');
  const result=await buildPages(deploy,dist);
  assert.ok(result.largest<25*1024*1024);
  const read=file=>readFileSync(join(out,file),'utf8');
  const meta=JSON.parse(read('version.json'));
  assert.equal(meta.build,result.build);
  assert.deepEqual(JSON.parse(read('deploy.json')),deploy);
  assert.ok(meta.shell['deploy.json']);
  assert.ok(!meta.shell._headers);
  assert.deepEqual(Object.keys(meta.vendor).sort(),[...paths,'vendor/LICENSES.txt'].sort());
  assert.match(read('vendor/LICENSES.txt'),/Apache License/);
  for(const f of ['version.json','sw.js','src/recognize/vendor.js',...paths.filter(p=>p.endsWith('.js'))])
    assert.doesNotMatch(read(f),/jsdelivr/);
  const server=http(({path})=>asset(out,path.replace(/^\/sub\//,'/').replace(/\/$/,'/index.html')));
  const base=await listen(server);
  t.after(()=>close(server));
  for(const prefix of ['/','/sub/']) {
    for(const file of ['',...Object.keys(meta.shell),...Object.keys(meta.fonts),'sw.js','version.json',...paths]) {
      const res=await fetch(base+prefix+file);
      assert.equal(res.status,200,file);
      await res.arrayBuffer();
    }
  }
  // Isolate TF.js' global kernel registry from the portable build tests.
  const worker=new Worker(`
    const {parentPort,workerData}=require('node:worker_threads');
    parentPort.postMessage(require(workerData).version.tfjs);
  `,{eval:true,workerData:join(out,'vendor/tf.es2017.min.js')});
  try {
    const [version]=await once(worker,'message');
    assert.equal(version,'4.22.0');
  } finally { await worker.terminate(); }
});
