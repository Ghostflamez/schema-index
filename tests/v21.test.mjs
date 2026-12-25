import test from 'node:test';
import assert from 'node:assert/strict';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {runInNewContext} from 'node:vm';
import {mkdtempSync,readFileSync,writeFileSync,mkdirSync,rmSync,existsSync} from 'node:fs';
import {bump,release,verify} from '../tools/release.mjs';
import {checkUpdate,idle,switcher,restoreView} from '../web/src/updates.js';
import {storageVersion,migrate,registry,backup} from '../web/src/migrations.js';
import {pack,receive,transition,mergeLocal} from '../web/src/transfer.js';
import {key,defaults} from '../web/src/store.js';
import {fixture} from '../server/test/helpers.mjs';
import {adapter} from '../web/src/api/index.js';
import {maxMigration} from '../server/src/migration.js';
import {request} from 'node:http';

const text=file=>readFileSync(new URL('../'+file,import.meta.url),'utf8');
const config=JSON.parse(text('deploy/migrations.json'));
const {from,to}=config.origins[0];
const empty=()=>({samples:[],templates:[]});
function memory(initial={}) {
  const map=new Map(Object.entries(initial));
  return {get length(){return map.size;},key:i=>[...map.keys()][i],getItem:k=>map.get(k)??null,
    setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k),map};
}
function temp(t) {
  const dir=mkdtempSync(join(tmpdir(),'schema-release-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true,maxRetries:5}));
  return dir;
}

test('发布 · 递增、扫描、生成过渡文件和标记块，测试或一致性检查失败逐字节回滚',t=>{
  assert.deepEqual(['patch','minor','major'].map(k=>bump('1.2.3',k)),['1.2.4','1.3.0','2.0.0']);
  assert.throws(()=>bump('1.2.3','other'));
  const dir=temp(t);
  const write=(f,s)=>writeFileSync(join(dir,f),s);
  const read=f=>readFileSync(join(dir,f),'utf8');
  for(const name of ['web/data/icons','web/vendor','web/src','deploy']) mkdirSync(join(dir,name),{recursive:true});
  write('web/sw.js','// <release>\nold\n// </release>\n// logic');
  write('deploy/migrations.json',JSON.stringify(config));
  write('package.json','{"version":"1.2.3"}');
  write('web/data/app-data.json','{"version":"abc"}');
  write('web/data/icons/logo.png','x');
  write('web/vendor/runtime.js','y');
  write('web/src/file.js','export const ok=true;');
  write('web/index.html','<script src="./src/file.js"></script>');
  const publish=(runTests=()=>{})=>release('patch',{dir,runTests});
  assert.throws(()=>publish(()=>{throw Error('test failed');}),/回滚/);
  assert.ok(!existsSync(join(dir,'index.html')));
  const meta=publish();
  assert.equal(meta.version,'1.2.4');
  assert.equal(meta.dataVersion,'abc');
  assert.equal(meta.shell['web/vendor/runtime.js'],undefined);
  assert.ok(!Object.keys(meta.shell).some(k=>/vendor|icons/.test(k)));
  assert.match(meta.shell['src/file.js'],/^[0-9a-f]{16}$/);
  assert.match(meta.build,/Z-[0-9a-f]{8}$/);
  assert.ok(read('web/sw.js').includes(meta.build) && read('web/sw.js').includes('// logic'));
  assert.ok(read('index.html').includes(to));
  assert.match(read('sw.js'),/unregister/);
  const snapshot=()=>['package.json','index.html','sw.js','web/sw.js','web/version.json','CHANGELOG.md','web/CHANGELOG.md'].map(read);
  const before=snapshot();
  write('web/index.html','<link href="missing.css">');
  assert.throws(()=>publish(),/缺少 missing.css/);
  assert.deepEqual(snapshot(),before);
  write('web/sw.js',read('web/sw.js').replace(meta.build,'bad'));
  assert.throws(()=>verify(dir),/不一致/);
});

test('更新 · 空闲门槛、等待中的 SW、首次激活、刷新前快照与一次性恢复',async()=>{
  for(const name of ['dialog','recognition','sync','upload','model']) {
    assert.equal(idle({[name]:true}),false);
    assert.equal(idle({[name]:true,hidden:true}),true);
  }
  const focus={value:'1',defaultValue:'',matches:()=>true};
  assert.equal(idle({focus}),false);
  assert.equal(idle({focus:{...focus,id:'query'}}),true);
  assert.equal(idle({focus:{...focus,value:''}}),true);
  const actions=[],storage=memory({'schema-index:filters':'abc'});
  const view={query:'枪口',selected:'mod',scroll:234,preview:25,reveal:true};
  let ready=false;
  const worker={postMessage:m=>actions.push(m)};
  const control=switcher({ready:()=>ready,storage,view:()=>view,reload:()=>actions.push('reload')});
  control.tick(worker);
  ready=true;
  control.tick(null);
  assert.deepEqual(actions,[]);
  control.tick(worker);control.tick(worker);
  ready=false;
  control.changed();
  assert.deepEqual(actions,['SKIP_WAITING']);
  ready=true;
  control.tick();control.tick();
  assert.deepEqual(actions,['SKIP_WAITING','reload']);
  assert.deepEqual(restoreView(storage),view);
  assert.equal(restoreView(storage),null);
  assert.equal(storage.getItem('schema-index:filters'),'abc');
  const reg={async update(){actions.push('update');}};
  assert.equal(await checkUpdate(reg,'one',async(url,opts)=>{
    assert.equal(opts.cache,'no-cache');
    return Response.json({build:'two'});
  }),true);
  assert.equal(actions.at(-1),'update');
});

test('迁移 · v1.7.x 和 v2.0.0 基线、快照、顺序执行和失败恢复',async()=>{
  for(const version of [1,2]) {
    const state=defaults();
    state.owned.item=100;
    if(version===1) {delete state.implants;delete state.settings.view;}
    const storage=memory({[key]:JSON.stringify(state),'unrelated':'other'});
    const before=structuredClone(storage.map);
    let db={version,templates:[{key:9,row:{bytes:new Uint8Array([1])}}],samples:[]};
    const order=[],target={local:2,idb:2};
    const options={storage,target,steps:[...registry,{from:storageVersion,to:target,apply(s){
      assert.equal(JSON.parse(s.local[key]).settings.view,'list');
      order.push('step');s.local['schema-index:temp']='new';return s;
    }}],read:async()=>db,saveBackup:async snapshot=>{
      assert.equal(snapshot.local.unrelated,undefined);
      assert.equal(snapshot.local[key],before.get(key));
      assert.equal(snapshot.recognition.templates[0].key,9);
      order.push('backup');
    },write:async next=>{
      db=next;
      if(order.length===2) {order.push('error');db.templates=[];throw Error('故障');}
      order.push('write');
    }};
    await assert.rejects(migrate(options),/故障/);
    assert.deepEqual(order,['backup','step','error','write']);
    assert.deepEqual(storage.map,before);
    assert.equal(db.templates[0].key,9);
    await migrate(options);
    await migrate(options);
    assert.deepEqual(order.slice(4),['backup','step','write']);
    assert.deepEqual(JSON.parse(storage.getItem('schema-index:storage')),target);
    assert.equal(JSON.parse(storage.getItem(key)).owned.item,100);
    const base=memory({[key]:JSON.stringify(state)});
    await migrate({storage:base,read:async()=>db,saveBackup:async()=>{},write:async()=>{}});
    assert.deepEqual(JSON.parse(base.getItem('schema-index:storage')),{local:1,idb:2});
  }
});

test('迁移 · IndexedDB backups 只保留最近三份',async t=>{
  const prior=globalThis.indexedDB;
  t.after(()=>{if(prior) globalThis.indexedDB=prior;else delete globalThis.indexedDB;});
  const kept=new Map();
  const store={add:n=>kept.set(n,n),delete:k=>kept.delete(k),getAllKeys(){
    const r={result:[...kept.keys()]};queueMicrotask(()=>r.onsuccess());return r;
  }};
  globalThis.indexedDB={open(){
    const req={result:{close(){},transaction(name){
      assert.equal(name,'backups');
      const tx={objectStore:()=>store};setImmediate(()=>tx.oncomplete());return tx;
    }}};
    queueMicrotask(()=>req.onsuccess());return req;
  }};
  for(let n=1;n<=5;n++) await backup(n);
  assert.deepEqual([...kept.keys()],[3,4,5]);
});

test('过渡 SW · 仅清理旧作用域，先注销再导航，激活不等待作用域内的 fetch',async()=>{
  const events={},actions=[];
  const activated=Promise.withResolvers(),response=Promise.withResolvers();
  let registered=true,navigation;
  async function navigate(url) {
    actions.push(url);
    // An in-scope navigation cannot dispatch fetch to an activating worker.
    if(registered) await activated.promise;
    actions.push('network');
    await response.promise;
    actions.push('loaded');
  }
  const self={location:new URL('/sw.js',from),addEventListener:(name,fn)=>events[name]=fn,
    skipWaiting:async()=>actions.push('skip'),registration:{unregister:async()=>{
      await Promise.resolve();
      registered=false;
      actions.push('unregister');
      return true;
    }},
    clients:{claim:async()=>actions.push('claim'),matchAll:async()=>['/','/web/'].map(path=>({
      url:from+path,navigate:url=>navigation=navigate(url)
    }))}};
  const caches={keys:async()=>['schema-index:/:old','schema-index:/web/:new','other'],delete:k=>actions.push(k)};
  runInNewContext(text('sw.js'),{self,caches,URL});
  function dispatch(name) {
    const tasks=[];
    events[name]({waitUntil:p=>tasks.push(p)});
    return Promise.all(tasks);
  }
  await dispatch('install');
  const activation=dispatch('activate').then(()=>{
    actions.push('activated');
    activated.resolve();
  });
  try {
    // All other operations resolve within microtasks. A blocked waitUntil must fail this turn.
    await Promise.race([activation,new Promise(resolve=>setImmediate(resolve))]);
    assert.ok(actions.includes('activated'),'activate 仍在等待导航，作用域内 fetch 被阻塞');
    assert.deepEqual(actions,['skip','schema-index:/:old','claim','unregister',from+'/index.html','network','activated']);
  } finally {
    activated.resolve();
    response.resolve();
    await navigation;
  }
  assert.equal(actions.at(-1),'loaded');
});

test('过渡页 · 同源跳转，目标未启动保留入口，两个旧网址各只传一次',async()=>{
  assert.match(text('index.html'),/暂时继续使用这里/);
  const route={...config.paths[0],origins:config.origins};
  for(const {from:origin} of config.origins) {
    const storage=memory(),actions=[];
    const opts={storage,page:{origin,replace:url=>actions.push(url)},sw:{},show:t=>actions.push(t),
      collect:async()=>empty(),request:async()=>{throw Error('offline');}};
    await transition(route,opts);
    assert.match(actions.pop(),/请先启动本地版/);
    opts.request=async()=>{actions.push('sent');return Response.json({ok:true});};
    await transition(route,opts);await transition(route,opts);
    assert.deepEqual(actions,['sent',to+'/',to+'/']);
    opts.page.origin='https://example.test';
    await transition(route,opts);
    assert.equal(actions.pop(),'/web/');
  }
});

test('本地迁移接口 · Node 过渡路径、CORS、64 MB、云端禁用、磁盘过期',async t=>{
  let now=100;
  const dir=mkdtempSync(join(tmpdir(),'schema-release-'));
  const file=join(dir,'server.db');
  const {base,call}=await fixture(t,{mode:'local',file,clock:()=>now});
  // node:test runs after hooks in registration order. Close SQLite first on Windows.
  t.after(async()=>{
    await new Promise(resolve=>setImmediate(resolve));
    rmSync(dir,{recursive:true,force:true,maxRetries:5});
  });
  const path='/api/v1/migration',url=base+path;
  assert.equal(await (await fetch(base+'/sw.js')).text(),text('sw.js'));
  assert.equal((await fetch(base)).url,base+'/web/');
  for(const name of ['sw.js','version.json']) assert.equal((await fetch(base+'/web/'+name)).headers.get('cache-control'),'no-cache');
  const headers={Origin:from};
  const pre=await fetch(url,{method:'OPTIONS',headers});
  assert.equal(pre.headers.get('access-control-allow-origin'),from);
  const packet={...empty(),local:{}};
  await call('/migration',packet,null,403,'POST',{Origin:'https://example.test'});
  await call('/migration',undefined,null,403,'GET',headers);
  await call('/migration',{},null,403,'DELETE',headers);
  assert.equal(maxMigration,64*1024*1024);
  await new Promise((resolve,reject)=>{
    const req=request(url,{method:'POST',headers:{...headers,'Content-Length':maxMigration+1}},r=>{
      r.resume();if(r.statusCode===413) resolve();else reject(Error('expected 413'));
    });
    req.on('error',reject);req.end();
  });
  const large={...packet,local:{'schema-index:test':'a'.repeat(1048576)}};
  await call('/migration',large,null,200,'POST',headers);
  await call('/migration',packet,null,409,'POST',headers);
  const pending=join(file,'../migration/pending.json');
  assert.ok(existsSync(pending));
  now+=86400001;
  assert.deepEqual(await call('/migration'),{});
  assert.equal(existsSync(pending),false);
  const cloud=await fixture(t);
  await cloud.call('/migration',undefined,null,404);
});

test('换端口 · 真实 HTTP 中转，清单逐键合并及删除，模板和 64×64 灰度样本按内容去重，成功后删除',async t=>{
  const {base,call}=await fixture(t,{mode:'local'});
  const state={...defaults(),owned:{a:2,b:5,c:2,d:4},names:{a:'旧名'}};
  const old=memory({[key]:JSON.stringify(state),'schema-index:session':'private','schema-index:extra':'x'});
  const sample={id:'a',gray:new Uint8Array(4096).fill(23)};
  const template={id:'b',bytes:new Uint8Array([1,2])};
  const packet=await pack(old,async()=>({templates:[{row:template},{row:template}],
    samples:[{row:sample},{row:{...sample,timestamp:45}},{row:{...sample,id:'b'}}]}));
  assert.ok(!packet.local['schema-index:session']);
  await call('/migration',packet,null,200,'POST',{Origin:from});
  await call('/collection/ops',{baseRev:0,ops:[{path:'owned',key:'d',at:6,value:null}]});
  const current={...defaults(),owned:{a:3,b:1},names:{a:'新名'}};
  const storage=memory({[key]:JSON.stringify(current)});
  const db={templates:[],samples:[{row:sample}]};
  const api=adapter('local',(url,opts)=>fetch(base+url,opts));
  const options={storage,read:async()=>db,append:async images=>{
    for(const name in db) db[name].push(...images[name]);
  }};
  await assert.rejects(receive(api,{...options,append:async()=>{throw Error('full');}}));
  assert.ok((await call('/migration')).id);
  const message=await receive(api,options);
  assert.match(message,/2 件清单、1 条模板、1 条样本/);
  assert.equal(storage.getItem('schema-index:extra'),'x');
  const next=JSON.parse(storage.getItem(key));
  assert.deepEqual(next.owned,{a:3,b:5,c:2});
  assert.equal(next.names.a,'新名');
  assert.deepEqual(db.samples[1].row.gray,sample.gray);
  assert.equal(await receive(api,options),undefined);
  assert.deepEqual(await call('/migration'),{});
  assert.equal(mergeLocal({[key]:JSON.stringify(current)},{'schema-index:edits':'{"owned":{"a":4}}'}).data.owned.a,undefined);
});
