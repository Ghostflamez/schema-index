import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { categoryIcons } from '../web/src/config.js';

const base = 'https://example.test/project/';
const read = path => readFileSync(new URL('../web/' + path,import.meta.url),'utf8');

test('子路径部署、外壳预缓存、图标复用、离线刷新与数据更新', async () => {
  const listeners = {}, cachesByName = new Map(), notices = [];
  let online = true, version = '1',skips=0;
  async function fetch(request) {
    if (!online) throw Error('offline');
    if (request.url.startsWith('https://cdn.jsdelivr.net/')) return new Response('ocr');
    assert.ok(request.url.startsWith(base));
    const path = request.url.slice(base.length) || 'index.html';
    assert.ok(existsSync(new URL('../web/' + path,import.meta.url)),path);
    return new Response(path === 'data/app-data.json'
      ? JSON.stringify({version,count:1,items:[{}]}) : path);
  }
  const caches = {
    async open(name) {
      if (!cachesByName.has(name)) {
        const values = new Map();
        cachesByName.set(name,{
          async addAll(requests) {
            for (const req of requests) await this.put(req,await fetch(req));
          },
          async put(req,res) { values.set(req.url,res); },
          async match(req) { return values.get(req.url)?.clone(); }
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
  runInNewContext(read('sw.js'),{self,caches,fetch,URL,Request,Response});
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
  await caches.open('schema-index:/project/:shell-v1.7.0');
  await caches.open('schema-index:/project/:shell-v2.0.0-es2017');
  await caches.open('another-app');
  await send('install');
  assert.equal(skips,0);
  assert.equal(notices.shift().type,'UPDATE_READY');
  let activation;
  listeners.message({data:'SKIP_WAITING',waitUntil:p=>activation=p});
  await activation;
  assert.equal(skips,1);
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
  assert.equal(await (await send('fetch',tf)).text(),'ocr');
  assert.equal(await (await send('fetch',model)).text(),'ocr');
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
