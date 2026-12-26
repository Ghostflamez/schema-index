import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {sha} from '../src/auth.js';
import {createApp} from '../src/main.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {setTimeout as delay} from 'node:timers/promises';
import {fixture,signup,example,samples,listen,close} from './helpers.mjs';
import {loadLicense,hmac} from '../src/auth.js';
import {config} from '../src/main.js';
import {adapter,detect} from '../../web/src/api/index.js';
import {collectionQueue} from '../../web/src/api/sync.js';
import {http,asset} from '../src/http.js';
import {resolve} from 'node:path';
import {defaults} from '../../web/src/store.js';

test('云端 · 注册、许可记录、恢复、更改 PIN、单设备和全设备注销',async t=>{
  const {call,register}=await fixture(t);
  await call('/register',{...signup,accepted:false},null,403);
  await call('/register',{...signup,pin:1234},null,400);
  await call('/register',{...signup,username:'a.'},null,400);
  const {id,token}=await register();
  assert.match(id,/^玩家_1#\d{4}$/);
  assert.notEqual(id,(await register()).id);
  assert.equal(Buffer.from(token,'base64url').length,32);
  const me=await call('/me',undefined,token);
  assert.equal(me.license.signedVersion,signup.licenseVersion);
  assert.ok(Date.parse(me.license.signedAt));
  const second=await call('/recover',{id,pin:signup.pin});
  await call('/me/pin',{oldPin:signup.pin,newPin:'0412'},second.token);
  await call('/recover',{id,pin:signup.pin},null,401);
  await call('/recover',{id,pin:'0412'});
  await call('/me/logout',{},token);
  await call('/me',undefined,token,401);
  await call('/me/logout-all',{},second.token);
  await call('/me',undefined,second.token,401);
});
test('云端 · 连续 5 次与累计 20 次锁定，匿名错误与 IP 限速',async t=>{
  let now=Date.now();
  const {call,register}=await fixture(t,{clock:()=>now});
  const {id}=await register();
  const fail=id=>call('/recover',{id,pin:'0000'},null,401);
  const unknown=await fail('用户#9999');
  for(let i=0;i<20;i++) {
    const result=await fail(id);
    if(i===0) assert.deepEqual(result,unknown);
    if(i%5===4) {
      const seconds=i===19?86400:900;
      assert.equal(result.error.retryAfter,seconds);
      await call('/recover',{id,pin:signup.pin},null,401);
      now+=seconds*1000;
    }
  }
  await call('/recover',{id,pin:signup.pin});
  for(let i=0;i<9;i++) await fail('测试#000'+i);
  await call('/recover',{id,pin:signup.pin},null,429);
});
test('云端 · 超出 10 个设备时淘汰最久未使用令牌',async t=>{
  let now=Date.now();
  const {call,register}=await fixture(t,{clock:()=>now});
  const {id,token}=await register();
  for(let i=0;i<10;i++) {
    now+=61000;
    await call('/recover',{id,pin:signup.pin});
  }
  await call('/me',undefined,token,401);
});
test('许可 · 拒绝过期版本同步及上传，允许模型下载，重签后恢复',async t=>{
  const license=loadLicense(signup.licenseVersion);
  const {call,register}=await fixture(t,{license});
  const {token}=await register();
  assert.deepEqual(await call('/license'),license);
  license.version='next';
  for(const [path,data] of [['/collection'],['/collection/ops',{}],['/samples',{}]]) {
    assert.equal((await call(path,data,token,403)).error.code,'license_required');
  }
  await call('/model/current');
  await call('/license/sign',{version:'wrong'},token,403);
  await call('/license/sign',{version:'next'},token);
  await call('/collection',undefined,token);
});
test('清单 · 两个独立浏览器队列、同键冲突、删除墓碑及跨用户隔离',async t=>{
  const {base,call,register}=await fixture(t);
  const {id,token}=await register();
  const second=await call('/recover',{id,pin:signup.pin});
  function browser(token) {
    const api=adapter('cloud',(url,opts)=>fetch(base+url,opts));
    api.token=token;
    const tab={state:defaults()};
    tab.q=collectionQueue(api,'key',()=>tab.state,s=>tab.state=s,{getItem(){},setItem(){}});
    tab.q.initialize();
    return tab;
  }
  const a=browser(token),b=browser(second.token);
  a.state.owned={x:9};a.q.track(a.state);await a.q.flush();
  await b.q.flush();
  assert.equal(b.state.owned.x,9);
  b.state.owned={};b.state.names={y:'新名字'};b.q.track(b.state);await b.q.flush();
  const state=(await call('/collection/ops',{baseRev:0,ops:[{path:'owned',key:'x',value:1,at:1}]},token)).state;
  assert.equal(state.owned.x.value,null);
  await a.q.flush();
  assert.deepEqual(a.state.names,{y:'新名字'});
  assert.deepEqual(a.state.owned,{});
  assert.equal((await call('/collection',undefined,(await register()).token)).rev,0);
  await call('/collection/ops',{baseRev:0,ops:[{key:'__proto__',path:'names',value:'x',at:2}]},token,400);
});
test('云端 · 跨设备同步显示无方案设置，关闭也能同步，其他偏好保留在本机',async t=>{
  const {base,call,register}=await fixture(t);
  const {token,id}=await register();
  function device(token,theme) {
    const api=adapter('cloud',(url,opts)=>fetch(base+url,opts));
    api.token=token;
    const tab={state:defaults()};
    tab.state.settings.theme=theme;
    tab.queue=collectionQueue(api,'key',()=>tab.state,next=>tab.state=next,{getItem(){},setItem(){}});
    tab.queue.initialize();
    return tab;
  }
  const a=device(token,'dark');
  a.state.settings.showUnavailable=true;
  a.queue.track(a.state);
  await a.queue.flush();
  const b=device((await call('/recover',{id,pin:signup.pin})).token,'light');
  assert.equal(b.queue.pending(),0);
  await b.queue.flush();
  assert.deepEqual(b.state.settings,{...defaults().settings,theme:'light',showUnavailable:true});
  b.state.settings.showUnavailable=false;
  b.queue.track(b.state);
  await b.queue.flush();
  await a.queue.flush();
  assert.deepEqual(a.state.settings,{...defaults().settings,theme:'dark'});
  a.state.settings.showGone=true;
  a.state.gone={'implant-head-checkmate-enhanced':false,unknown:true};
  a.state.hasSchema={'implant-head-checkmate-enhanced':true,'unknown-schema':true};
  a.state.unobtainable={'weapon-m77-assault-rifle':true};
  a.queue.track(a.state);await a.queue.flush();await b.queue.flush();
  assert.deepEqual(b.state.gone,a.state.gone);
  assert.deepEqual(b.state.hasSchema,a.state.hasSchema);
  assert.deepEqual(b.state.unobtainable,a.state.unobtainable);
  assert.equal(b.state.settings.showGone,true);
  b.state.gone={};b.state.hasSchema={};b.state.unobtainable={};b.state.settings.showGone=false;
  b.queue.track(b.state);await b.queue.flush();await a.queue.flush();
  assert.deepEqual(a.state.gone,{});
  assert.deepEqual(a.state.hasSchema,{});
  assert.deepEqual(a.state.unobtainable,{});
  assert.equal(a.state.settings.showGone,false);
  for(const path of ['gone','unobtainable','hasSchema']) {
    await call('/collection/ops',{baseRev:0,ops:[{path,key:'item',value:1,at:1}]},token,400);
  }
  for(const [key,value] of [['theme','dark'],['showUnavailable',1],['showUnavailable',null],['showGone',1]]) {
    await call('/collection/ops',{baseRev:0,ops:[{path:'settings',key,value,at:1}]},token,400);
  }
});
test('云端 · 有方案和不存在跨设备冲突按编辑时间处理，撤销不会复活冲突标记',async t=>{
  const {call,register}=await fixture(t);
  const {token,id}=await register();
  const second=await call('/recover',{id,pin:signup.pin});
  const key='implant-head-in-plain-sight-deluxe';
  const write=async(auth,path,at,value=true)=>(await call('/collection/ops',{baseRev:0,ops:[{path,key,value,at}]},auth)).state;
  await write(token,'hasSchema',30);
  let state=await write(second.token,'gone',20);
  assert.equal(state.hasSchema[key].value,true);
  assert.equal(state.gone[key].value,null);
  state=await write(second.token,'gone',40);
  assert.equal(state.gone[key].value,true);
  assert.equal(state.hasSchema[key].value,null);
  state=await write(token,'hasSchema',50);
  assert.equal(state.gone[key].value,null);
  state=await write(token,'hasSchema',60,false);
  assert.equal(state.hasSchema[key].value,null);
  assert.equal(state.gone[key].value,null);
});
test('样本 · 格式、空白过滤、HMAC、幂等、撤销及账号删除',async t=>{
  const {call,ml,register}=await fixture(t);
  const {id,token}=await register();
  const batch={batchId:'b',samples};
  await call('/samples',{...batch,samples:[{...samples[0],gray:'AA=='}]},token,400);
  for(let i=0;i<2;i++) assert.deepEqual(await call('/samples',batch,token),{batchId:'b',accepted:1,queued:0});
  assert.deepEqual(await call('/samples/stats',undefined,token),{total:2,accepted:1,rejected:1,quarantined:0});
  assert.deepEqual((await ml.stats()).samples.byUser.top,[[hmac('test-secret',id),2]]);
  await call('/samples/batch/b',undefined,token,200,'DELETE');
  assert.equal((await ml.stats()).samples.accepted,0);
  await call('/samples',{...batch,batchId:'b2'},token);
  await call('/me',{pin:'0000'},token,401,'DELETE');
  await call('/me',{pin:signup.pin},token,200,'DELETE');
  assert.deepEqual((await ml.stats()).samples.byUser.top,[]);
  await call('/me',undefined,token,401);
});
test('样本 · ML 不可用时排队，恢复后自动发送，排队撤销不复活',async t=>{
  const {mock,register,call,ml}=await fixture(t,{retryMs:30});
  const {token}=await register();
  const port=mock.address().port;
  await close(mock);
  for(const batchId of ['a','b']) assert.equal((await call('/samples',{batchId,samples},token)).queued,2);
  await call('/samples/batch/a',undefined,token,200,'DELETE');
  await listen(mock,port);
  for(let n=0;n<50 && !(await ml.stats()).samples.accepted;n++) await delay(30);
  assert.equal((await ml.stats()).samples.accepted,1);
});
test('样本 · 每日 3000 条，撤销不返还配额，UTC 次日恢复',async t=>{
  let now=Date.now();
  const {call,register}=await fixture(t,{clock:()=>now});
  const {token}=await register();
  const list=Array.from({length:150},(_,i)=>({...samples[0],clientId:'c'+i}));
  for(let i=0;i<20;i++) await call('/samples',{samples:list,batchId:'q'+i},token);
  await call('/samples/batch/q1',undefined,token,200,'DELETE');
  await call('/samples',{samples,batchId:'q20'},token,429);
  now+=86400000;
  await call('/samples',{samples,batchId:'q20'},token);
});
test('模型代理 · 重写四个文件路径、只代理清单、不可变缓存',async t=>{
  const {base,call}=await fixture(t);
  const m=await call('/model/current');
  for(const [k,file] of Object.entries(example('model.manifest').files)) {
    assert.equal(m.files[k],'/api/v1/model/files/'+m.version+'/'+file);
    const r=await fetch(base+m.files[k]);
    assert.equal(r.headers.get('cache-control'),'public, max-age=31536000, immutable');
    assert.ok((await r.arrayBuffer()).byteLength);
  }
  await call('/model/files/'+m.version+'/private',undefined,null,404);
});
test('管理 · 令牌鉴权、训练记录、统计和封禁隔离',async t=>{
  const {base,call,ml,register}=await fixture(t);
  const {id,token}=await register();
  await call('/samples',{batchId:'abc',samples},token);
  await call('/admin/stats',undefined,token,401);
  assert.deepEqual(await call('/admin/stats',undefined,'admin'),{users:1,uploaded:2,accepted:1,quarantined:0,rejected:1});
  assert.deepEqual(await call('/admin/runs',undefined,'admin'),example('runs.response'));
  assert.ok((await call('/admin/train',{},'admin')).runId);
  assert.match(await (await fetch(base+'/admin')).text(),/训练记录/);
  await call('/admin/users/'+encodeURIComponent(id)+'/ban',{},'admin');
  assert.equal((await ml.stats()).samples.quarantined,2);
  await call('/me',undefined,token,401);
});
test('本机 · 仅回环、静态托管、安全头、1 MiB 限制、训练入口与账号隔离',async t=>{
  assert.equal(config({HOST:'0.0.0.0'},[]).host,'127.0.0.1');
  assert.throws(()=>config({ML_URL:'http://example.org'},[]));
  const {base,call}=await fixture(t,{mode:'local'});
  const page=await fetch(base);
  assert.equal(page.headers.get('x-content-type-options'),'nosniff');
  assert.equal(page.headers.get('referrer-policy'),'no-referrer');
  assert.doesNotMatch(page.headers.get('content-security-policy'),/https:|'unsafe-eval'/);
  assert.match(await page.text(),/SCHEMA/);
  assert.equal((await call('/config')).license,null);
  assert.ok((await call('/train',{})).runId);
  await call('/admin/stats',undefined,null,404);
  await call('/register',signup,null,404);
  await call('/samples',{junk:'x'.repeat(1048576)},null,413);
  await call('/samples',{batchId:'local',samples});
});

test('重启 · SQLite 只保留令牌摘要、许可证据及待转发任务，重启后自动补发',async t=>{
  const dir=mkdtempSync(join(tmpdir(),'schema-index-'));
  const file=join(dir,'server.db');
  t.after(()=>rmSync(dir,{recursive:true,force:true,maxRetries:3}));
  const {call,register,server,ml,mock,mlUrl}=await fixture(t,{file});
  const {token}=await register();
  const port=mock.address().port;
  await close(mock);
  await call('/samples',{batchId:'recover',samples},token);
  await close(server);
  await delay(10);
  const sql=new DatabaseSync(file,{readOnly:true});
  try {
    assert.equal(sql.prepare('SELECT hash FROM tokens').get().hash,sha(token));
    const row=sql.prepare('SELECT * FROM signatures').get();
    assert.equal(row.digest,sha(loadLicense(signup.licenseVersion).body));
    assert.match(row.ipHash,/^[a-f0-9]{24}$/);
    assert.ok(row.agent);
    assert.equal(sql.prepare('SELECT length(pin) n FROM users').get().n,32);
    assert.equal(sql.prepare('SELECT count(*) n FROM jobs').get().n,1);
  } finally { sql.close(); }
  await listen(mock,port);
  const next=createApp({...config({MODE:'cloud'},[]),mlKey:'test-key',mlUrl,file,adminToken:'admin',secret:'test-secret'});
  const base=await listen(next);
  try {
    for(let n=0;n<50 && !(await ml.stats()).samples.accepted;n++) await delay(30);
    const res=await fetch(base+'/api/v1/samples/stats',{headers:{Authorization:'Bearer '+token}});
    assert.equal((await res.json()).accepted,1);
  } finally { await close(next);await delay(20); }
});

test('静态 HTTP · web 独立发布，配置返回 404 时加载原目录、图标和模块',async()=>{
  const web=resolve(import.meta.dirname,'../../web');
  const server=http(({path})=>asset(web,path==='/'?'/index.html':path));
  const base=await listen(server);
  try {
    const api=await detect((url,options)=>fetch(base+url,options));
    assert.equal(api.mode,'static');
    const html=await (await fetch(base)).text();
    assert.ok(html.includes('src="./src/main.js"'));
    const data=await (await fetch(base+'/data/app-data.json')).json();
    assert.equal(data.items.length,919);
    for(const path of [data.items[0].icon,'src/main.js','src/api/index.js','manifest.webmanifest','sw.js']) {
      assert.equal((await fetch(base+'/'+path)).status,200);
    }
  } finally { await close(server); }
});
