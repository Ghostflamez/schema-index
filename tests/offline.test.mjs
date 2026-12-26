import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { createHash } from 'node:crypto';
import { runInNewContext } from 'node:vm';
import { categoryIcons } from '../web/src/config.js';
import {offlineIcons} from '../web/src/offline.js';
import {cdnHashes} from '../web/src/recognize/vendor.js';
import {release} from '../tools/release.mjs';
import {installDOM} from './mock-dom.mjs';

const base = 'https://example.test/project/';
const read = path => readFileSync(new URL('../web/' + path,import.meta.url),'utf8');

function worker(fetch,cachesByName=new Map(),code=read('sw.js')) {
  const listeners = {}, notices = [];
  let skips=0;
  const caches = {
    async open(name) {
      if (!cachesByName.has(name)) {
        const values = new Map();
        cachesByName.set(name,{
          async addAll(requests) {
            for (const req of requests) await this.put(req,await fetch(req));
          },
          // Cache.put consumes the response. Each match gets a fresh body,
          // including when activation reads the same manifest as install.
          async put(req,res) {
            values.set(req.url,{body:await res.arrayBuffer(),status:res.status,headers:res.headers});
          },
          async keys() { return [...values.keys()].map(url=>new Request(url)); },
          async match(req) {
            const entry=values.get(req.url);
            if(entry) return new Response(entry.body,entry);
          }
        });
      }
      return cachesByName.get(name);
    },
    async keys() { return [...cachesByName.keys()]; },
    async delete(key) { return cachesByName.delete(key); },
    async match(req,options) { return (await this.open(options.cacheName)).match(req); }
  };
  const self = {
    location: new URL('sw.js',base), registration:{active:{}},skipWaiting:async()=>{skips++;},
    addEventListener(name,listener) { listeners[name] = listener; },
    clients:{claim:async()=>{},matchAll:async()=>[{postMessage:m=>notices.push(m)}]}
  };
  runInNewContext(code,{self,caches,fetch,URL,Request,Response,crypto,console});
  async function send(name,path = '') {
    let response;
    const work = [];
    listeners[name]({
      request:new Request(new URL(path,base)),
      waitUntil(pending) { work.push(pending); },
      respondWith(pending) { response = pending; }
    });
    await Promise.all(work);
    return response;
  }
  return {caches,cachesByName,notices,send,listeners,get skips(){return skips;}};
}

test('子路径部署、外壳预缓存、图标复用、离线刷新与数据更新', async () => {
  let online = true, version = '1';
  const sw=worker(async request=>{
    if (!online) throw Error('offline');
    if (request.url.startsWith('https://cdn.jsdelivr.net/')) return new Response('ocr');
    assert.ok(request.url.startsWith(base));
    const path = request.url.slice(base.length) || 'index.html';
    if(path==='version.json') return new Response(read(path));
    if(path==='data/review.json') return new Response(read(path));
    assert.ok(existsSync(new URL('../web/' + path,import.meta.url)),path);
    return new Response(path === 'data/app-data.json'
      ? JSON.stringify({version,count:1,items:[{}]}) : path);
  });
  const {caches,cachesByName,notices,send,listeners}=sw;
  await caches.open('schema-index:/project/:shell-v1.7.0');
  await caches.open('schema-index:/project/:shell-v2.0.0-es2017');
  await caches.open('another-app');
  await send('install');
  assert.equal(sw.skips,0);
  assert.equal(notices.shift().type,'UPDATE_READY');
  let activation;
  listeners.message({data:'SKIP_WAITING',waitUntil:p=>activation=p});
  await activation;
  assert.equal(sw.skips,1);
  await send('activate');
  assert.ok(cachesByName.has('another-app'));
  assert.ok(!cachesByName.has('schema-index:/project/:shell-v1.7.0'));
  assert.ok(!cachesByName.has('schema-index:/project/:shell-v2.0.0-es2017'));
  assert.ok(cachesByName.has('schema-index:/project/:shell-'+JSON.parse(read('version.json')).build));
  assert.deepEqual(notices,[]);
  const icon = JSON.parse(read('data/app-data.json')).items[0].icon;
  await send('fetch',icon);
  const model='https://cdn.jsdelivr.net/gh/tesseract-ocr/tessdata_fast@4.1.0/eng.traineddata';
  const tf='https://cdn.jsdelivr.net/npm/@tensorflow/tfjs@4.22.0/dist/tf.es2017.min.js';
  await send('fetch',tf);
  await send('fetch',model);
  online = false;
  assert.deepEqual(await (await send('fetch','data/review.json')).json(),JSON.parse(read('data/review.json')));
  assert.equal(await (await send('fetch',tf)).text(),'ocr');
  assert.equal(await (await send('fetch',model)).text(),'ocr');
  for(const font of Object.keys(JSON.parse(read('version.json')).fonts||{})) {
    assert.equal(await (await send('fetch',font)).text(),font);
  }
  assert.equal(await (await send('fetch','src/ui/recognition.js')).text(),'src/ui/recognition.js');
  assert.equal(await (await send('fetch','src/ui/pending.js')).text(),'src/ui/pending.js');
  const pixels = Object.values(categoryIcons).map(name=>'assets/category-pixel/' + name + '.svg');
  for (const path of ['',icon,'src/main.js','src/ui/implants.js','assets/symbols.svg','src/styles/app.css',...pixels]) {
    assert.equal(await (await send('fetch',path)).text(),path || 'index.html');
  }
  const data = async () => (await (await send('fetch','data/app-data.json')).json()).version;
  assert.equal(await data(),'1');
  online = true;
  version = '2';
  assert.equal(await data(),'1');
  assert.equal(await data(),'2');
  assert.deepEqual(notices,['updated']);
});

const prefix='schema-index:/project/:';
test('部署 · 子路径 SW 预缓存 deploy.json，联网重新验证，离线恢复最近一次配置',async()=>{
  let api='',policy,offline=false;
  const {send}=worker(async(req,options)=>{
    if(offline) throw Error('offline');
    if(req.url===base+'deploy.json') {
      policy=options?.cache??req.cache;
      return Response.json({api,vendor:'local'});
    }
    return new Response(req.url===base+'version.json'?read('version.json'):'shell');
  });
  await send('install');
  assert.equal(policy,'reload');
  api='https://api.example.com';
  assert.equal((await (await send('fetch','deploy.json')).json()).api,api);
  assert.equal(policy,'no-cache');
  offline=true;
  assert.equal((await (await send('fetch','deploy.json')).json()).api,api);
});
const hash=data=>createHash('sha256').update(data).digest('hex').slice(0,16);
test('缓存 · 从 v2.3.0 的 icons、ocr 及 shell 逐项核验迁移，等待期间写入的图标也保留',async()=>{
  const {send,caches,cachesByName}=worker(async req=>new Response(req.url===base+'version.json'?read('version.json'):'shell'));
  const meta=JSON.parse(read('version.json'));
  const items=JSON.parse(read('data/app-data.json')).items;
  const bytes=path=>readFileSync(new URL('../web/'+path,import.meta.url));
  for(const {icon} of items) assert.equal(meta.icons[icon],hash(bytes(icon)));
  const [corrupt,late,...valid]=items.map(item=>item.icon);
  const old='2026-12-25T13:08:08.710Z-c1b3c31d';
  const oldIcons=await caches.open(prefix+'icons-'+old);
  const put=(store,path,data)=>store.put(new Request(new URL(path,base)),new Response(data));
  for(const path of valid) await put(oldIcons,path,bytes(path));
  await put(oldIcons,corrupt,'corrupt');
  await put(oldIcons,'data/icons/deleted.png','deleted');
  const oldOCR=await caches.open(prefix+'ocr-'+old);
  const oldShell=await caches.open(prefix+'shell-'+old);
  const keep=[];
  for(const url of Object.keys(cdnHashes)) {
    const tf=url.includes('/tfjs@');
    const file='vendor/'+(tf?'tf.es2017.min.js':new URL(url).pathname.slice(1));
    if(!existsSync(new URL('../web/'+file,import.meta.url))) continue;
    for(const key of [url,file]) {
      const data=bytes(file);
      if(key===url && hash(data)!==meta.vendor[key]) continue;
      assert.equal(hash(data),meta.vendor[key]);
      await put(tf?oldShell:oldOCR,key,data);
      keep.push(key);
    }
  }
  await send('install');
  const target=cachesByName.get(prefix+'icons-'+meta.iconsHash.slice(0,16));
  assert.deepEqual(new Set((await target.keys()).map(req=>req.url)),new Set(valid.map(path=>base+path)));
  assert.ok(cachesByName.has(prefix+'icons-'+old));
  await put(oldIcons,late,bytes(late));
  await send('activate');
  assert.deepEqual(new Set((await target.keys()).map(req=>req.url)),new Set([...valid,late].map(path=>base+path)));
  assert.ok(![...cachesByName.keys()].some(k=>k.endsWith(old)));
  const vendor=cachesByName.get(prefix+'vendor-'+meta.vendorHash.slice(0,16));
  assert.deepEqual(new Set((await vendor.keys()).map(req=>req.url)),new Set(keep.map(url=>new URL(url,base).href)));
});

test('缓存 · 连续发布跨 build 复用离线图标和 vendor，内容更新时仅重新获取变化的单个文件',async t=>{
  const dir=mkdtempSync(join(tmpdir(),'offline-release-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true,maxRetries:3}));
  const web=join(dir,'web'),stores=new Map(),downloads=[];
  for(const path of ['deploy','web/data/icons','web/vendor','web/assets/fonts']) mkdirSync(join(dir,path),{recursive:true});
  writeFileSync(join(dir,'package.json'),'{"version":"0.0.1"}');
  writeFileSync(join(dir,'deploy/migrations.json'),'{"paths":[]}');
  const put=(path,body)=>writeFileSync(join(web,path),body);
  put('sw.js',read('sw.js'));put('index.html','ok');put('data/app-data.json','{"version":"test"}');
  const files=['data/icons/a.png','data/icons/b.png','vendor/a.js','vendor/b.js'];
  const fonts=['assets/fonts/a.woff2','assets/fonts/b.woff2'];
  for(const font of fonts) put(font,font);
  const fontRequests=[];
  for(const path of files) put(path,path);
  let online=true;
  const fetch=async req=>{
    const file=req.url.slice(base.length)||'index.html';
    if(fonts.includes(file)) {
      fontRequests.push(file);
      if(!online) throw Error('fonts offline');
    }
    if(files.includes(file)) {
      downloads.push(file);
      if(!online) throw Error('offline');
    }
    return new Response(readFileSync(join(web,file)));
  };
  async function publish() {
    const meta=release('patch',{dir,runTests(){}});
    const {send}=worker(fetch,stores,readFileSync(join(web,'sw.js'),'utf8'));
    await send('install');await send('activate');
    return {...meta,get:async path=>(await send('fetch',path)).text()};
  }
  const first=await publish();
  assert.equal(fontRequests.length,2);
  fontRequests.length=0;
  for(const path of files) assert.equal(await first.get(path),path);
  downloads.length=0;online=false;
  for(let i=0;i<2;i++) {
    const next=await publish();
    assert.notEqual(first.build,next.build);
    assert.equal(first.iconsHash,next.iconsHash);
    assert.equal(first.vendorHash,next.vendorHash);
    assert.equal(first.fontsHash,next.fontsHash);
    for(const font of fonts) assert.equal(await next.get(font),font);
    for(const path of files) assert.equal(await next.get(path),path);
  }
  assert.deepEqual(downloads,[]);
  online=true;
  put(files[0],'new icon');
  const changed=await publish();
  assert.notEqual(changed.iconsHash,first.iconsHash);
  assert.equal(changed.vendorHash,first.vendorHash);
  assert.equal(await changed.get(files[1]),files[1]);
  assert.equal(await changed.get(files[0]),'new icon');
  put(files[2],'new vendor');
  const last=await publish();
  assert.equal(last.iconsHash,changed.iconsHash);
  assert.notEqual(last.vendorHash,first.vendorHash);
  assert.equal(await last.get(files[2]),'new vendor');
  assert.equal(await last.get(files[3]),files[3]);
  assert.equal(await last.get(files[0]),'new icon');
  assert.deepEqual(downloads,[files[0],files[2]]);
  assert.deepEqual(fontRequests,[]);
  put(fonts[1],'updated');
  const patched=await publish();
  assert.notEqual(patched.fontsHash,last.fontsHash);
  assert.equal(patched.vendorHash,last.vendorHash);
  assert.deepEqual(fontRequests,[fonts[1]]);
  online=false;
  assert.equal(await patched.get(fonts[0]),fonts[0]);
  assert.equal(await patched.get(fonts[1]),'updated');
});

test('离线图标 · 等待空闲、按列表顺序每批最多 20、跳过已有、失败延迟重试、设置页计数与立即补全',async t=>{
  installDOM(t);
  const {iconPanel}=await import('../web/src/ui/settings.js');
  const items=Array.from({length:47},(_,i)=>({icon:'data/icons/'+i+'.png'}));
  const urls=items.map(i=>base+i.icon),cached=new Set([urls[2],base+'deleted']),requests=[];
  let ready=false,fail=true,timer;
  const cache={keys:async()=>[...cached].map(url=>({url})),match:async url=>cached.has(url)};
  const connection=new EventTarget();
  const offline=offlineIcons(items,()=>{},{
    connection,schedule:(fn,ms)=>timer={fn,ms},cancel:()=>{timer=null;},
    async request(url) {
      requests.push(url);
      if(url===urls[1] && fail) {fail=false;throw Error('offline');}
      cached.add(url);
      return {ok:true};
    }
  });
  await offline.start(cache,base,()=>ready);
  const step=()=>{const {fn}=timer;timer=null;return fn();};
  const root=document.body;
  iconPanel(root,offline);
  assert.match(root.text,/离线图标已缓存 1 \/ 47/);
  await step();
  assert.equal(requests.length,0);
  ready=true;
  await step();
  assert.deepEqual(requests,urls.slice(0,21).filter(url=>url!==urls[2]));
  assert.match(root.text,/已缓存 20 \/ 47/);
  assert.ok(timer.ms>0);
  connection.saveData=true;
  connection.dispatchEvent(new Event('change'));
  assert.ok(!timer && root.querySelector('button').disabled);
  connection.saveData=false;
  connection.dispatchEvent(new Event('change'));
  await step();
  assert.equal(requests.length,40);
  await step();
  assert.equal(requests.length,47);
  assert.equal(timer,null);
  assert.match(root.text,/已缓存 47 \/ 47/);
  cached.delete(urls[3]);
  fail=true;
  cached.delete(urls[1]);
  ready=false;
  root.replaceChildren();
  iconPanel(root,offline);
  await new Promise(resolve=>setImmediate(resolve));
  assert.match(root.text,/已缓存 45 \/ 47/);
  root.querySelector('button').click();
  await step();
  assert.equal(timer.ms,30000);
  assert.match(root.text,/已缓存 46 \/ 47/);
  ready=true;
  await step();
  assert.equal(requests.at(-1),urls[1]);
  assert.match(root.text,/已缓存 47 \/ 47/);
});

test('离线图标 · 失败后用分类像素图与提示替换破图，联网重试成功才撤下占位图',async t=>{
  installDOM(t);
  const {art,retryIcons}=await import('../web/src/ui/catalog.js');
  const box=art({cat:'implant',icon:'data/icons/a.png'});
  document.body.append(box);
  box.querySelector('img').onerror();
  assert.ok(box.querySelector('.category-icon'));
  assert.equal(box.querySelector('img'),null);
  assert.equal(box.title,'图标暂不可用，联网后自动恢复');
  const create=document.createElement;
  let image;
  document.createElement=tag=>tag==='img'?(image=create(tag)):create(tag);
  retryIcons();
  assert.ok(box.querySelector('.category-icon'));
  assert.equal(image.src,'data/icons/a.png');
  image.onload();
  assert.equal(box.querySelector('img'),image);
  assert.equal(box.title,'');
});
