import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {readFileSync,existsSync} from 'node:fs';
import {detect,adapter,useResources,resources} from '../web/src/api/index.js';
import {collectionQueue,uploadQueue} from '../web/src/api/sync.js';
import {defaults} from '../web/src/store.js';
import {match} from '../web/src/recognize/match.js';
import {runInNewContext} from 'node:vm';
import {provider,buildModel,loadTF} from '../web/src/recognize/model.js';
import {smallModel} from '../server/mock-ml/model.js';
import {example} from '../server/test/helpers.mjs';
import {installDOM} from './mock-dom.mjs';
import {liveData} from './catalog-fixture.mjs';

test('前端 · config 检测三种适配器、静态回退与本地资源',async()=>{
  for(const mode of ['local','cloud']) {
    const calls=[];
    const api=await detect(async (url,options)=>{
      calls.push([url,options]);
      return Response.json({mode});
    });
    api.token='secret';
    await api.call('/collection');
    assert.equal(calls[0][0],'./deploy.json');
    assert.equal(calls[1][0],'/api/v1/config');
    assert.equal(calls[2][1].headers.Authorization,mode==='cloud'?'Bearer secret':undefined);
  }
  for(const request of [async()=>{throw Error();},async()=>new Response('html'),async()=>Response.json({})])
    assert.equal((await detect(request)).mode,'static');
  const fonts={};
  useResources('local',fonts);
  assert.equal(fonts.href,'./vendor/fonts.css');
  resources.mode='static';
});

test('前端 · 许可未读完不可勾选，滚动后仍需主动同意',async t=>{
  installDOM(t);
  const {licenseGate}=await import('../web/src/api/account.js');
  const area={clientHeight:200,scrollHeight:800,scrollTop:0},box={},submit={};
  licenseGate(area,box,submit);
  assert.ok(box.disabled && submit.disabled);
  area.scrollTop=400;area.onscroll();
  assert.ok(box.disabled);
  area.scrollTop=600;area.onscroll();
  assert.ok(!box.disabled && submit.disabled);
  box.checked=true;box.onchange();
  assert.equal(submit.disabled,false);
  box.checked=false;box.onchange();
  assert.equal(submit.disabled,true);
});
test('前端 · 离线持久化、在途编辑、删除操作、首次以服务器为准',async()=>{
  let state=defaults(),value;
  const storage={getItem:()=>value,setItem:(_,v)=>{value=v;}};
  const api={call:async()=>{throw Error('offline');}};
  const open=()=>collectionQueue(api,'user',()=>state,s=>state=s,storage);
  let queue=open();
  state.owned={a:1};
  queue.initialize();
  await assert.rejects(queue.flush());
  queue=open();
  assert.equal(queue.pending(),1);
  api.call=async(path,method,{ops})=>{
    assert.equal(ops[0].value,1);
    state.owned={};
    queue.track(state);
    return {rev:1,state:{...defaults(),owned:{a:{at:1,value:1}}}};
  };
  await queue.flush();
  assert.equal(queue.pending(),1);
  assert.deepEqual(state.owned,{});
  api.call=async(path,method,{ops})=>{
    assert.equal(ops[0].value,null);
    return {rev:2,state:defaults()};
  };
  await queue.flush();
  state.owned={a:3};
  queue.initialize(false);
  api.call=async path=>{assert.equal(path,'/collection');return {rev:3,state:defaults()};};
  await queue.flush();
  assert.deepEqual(state.owned,{});
});
test('前端 · 确认样本只发送灰度格及标签，分批、离线重试、上传前后撤销',async()=>{
  const row={item:{id:'x',en:' X ',cat:'implant',sub:'Leg',rar:'Deluxe'},cell:{gray:new Uint8Array(4096),wide:true,thumb:'private'},source:'manual'};
  let saved;
  const store=async(_,value)=>value===undefined?saved:(saved=value);
  const api={call:async()=>{throw Error('offline');}};
  let q=uploadQueue(api,'key',store);
  const cancel=await q.enqueue([row],123);
  await q.undo(cancel);
  assert.equal(q.pending(),0);
  const ids=await q.enqueue(Array(201).fill(row),123);
  assert.equal(ids.length,2);
  await assert.rejects(q.flush());
  q=uploadQueue(api,'key',store);
  await q.load();
  const calls=[];
  api.call=async(path,method,data)=>{
    calls.push(method);
    if(data) {
      assert.ok(Buffer.byteLength(JSON.stringify(data))<=1048576);
      assert.doesNotMatch(JSON.stringify(data),/private/);
      assert.equal(data.samples[0].scope,'implant/Leg');
      assert.equal(Buffer.from(data.samples[0].gray,'base64').length,4096);
    }
  };
  await q.flush();await q.undo(ids);await q.flush();
  assert.deepEqual(calls,['POST','POST','DELETE','DELETE']);
});
test('前端 · 融合权重、双首选一致、阈值与本机模板优先',()=>{
  const library=['A','B'].map((en,i)=>({item:{en,id:en,rar:'Deluxe'},wide:false,vector:i?[0,1]:[1,0]}));
  const cell={rar:'Deluxe',vector:[.8,.6],wide:false};
  const old=match(cell,library);
  const gallery=['A','B'].map((en,i)=>({en,shape:'square',vec:library[i].vector}));
  const fusion={weight:.6,high:.82,margin:.12};
  cell.model={gallery,vec:[1,0],fusion};
  const hit=match(cell,library);
  assert.ok(hit.high && Math.abs(hit.score-.92)<1e-6);
  cell.model.vec=[0,1];
  const disagree=match(cell,library);
  assert.equal(disagree.item.en,'B');
  assert.ok(!disagree.high);
  assert.ok(match(cell,library,null,[{id:'A',vector:cell.vector}]).learned);
  cell.model.gallery=[];
  const {missingGroups,...fallback}=match(cell,library);
  assert.deepEqual(missingGroups,['A','B']);
  assert.deepEqual(fallback,old);
});
test('前端 · 模型缓存、更新失败、版本切换、静态回退',async t=>{
  const warn=t.mock.method(console,'warn',()=>{});
  const data=new Map();
  const store=async(k,v)=>v===undefined?data.get(k):data.set(k,v);
  let downloads=0;
  const model=provider({store,fetchBundle:async m=>{downloads++;return {m};},runtime:async()=>({}),
    build:async(_,bundle)=>{const {version}=bundle.m;if(version==='bad') throw Error();
      return {version,rows:[],dispose(){},embed(){throw Error();}};}});
  await model.check(adapter('static'));
  assert.equal(await model.available(),false);
  const api={mode:'cloud',call:async()=>({version:'1'})};
  await model.check(api);await model.check(api);
  assert.equal(downloads,1);
  api.call=async()=>({version:'bad'});
  await model.check(api);
  assert.equal(model.version(),'1');
  api.call=async()=>({version:'2'});
  await model.check(api);
  assert.equal(model.version(),'2');
  const cell={model:{}};
  await model.prepare([cell]);
  assert.equal(cell.model,undefined);
  assert.equal(warn.mock.callCount(),2);
});
function bundle() {
  const files=smallModel(),json=k=>JSON.parse(files.get(k)),bytes=k=>Uint8Array.from(files.get(k)).buffer;
  return {m:example('model.manifest'),model:json('model.json'),weights:bytes('weights.bin'),
    galleryIndex:json('gallery.json'),gallery:bytes('gallery.bin')};
}
test('模型 · 示例清单与生成的小型 Layers 模型结构、权重及 gallery 对齐',()=>{
  const b=bundle();
  assert.deepEqual([...smallModel().keys()].sort(),Object.values(b.m.files).sort());
  assert.equal(b.weights.byteLength,4*64*64);
  assert.equal(b.gallery.byteLength,4*b.m.embeddingDim*b.galleryIndex.length);
  assert.deepEqual(b.model.modelTopology.config.layers.map(l=>l.class_name),['AveragePooling2D','Flatten','Dense']);
  const w=new Float32Array(b.weights);
  assert.ok(w.every((x,i)=>x===Number(i%65===0)));
});
const vendor=fileURLToPath(new URL('../web/vendor/tf.es2017.min.js',import.meta.url));
test('TF.js · 真实运行时加载生成的小模型并验证五组输出', {skip:existsSync(vendor)?false:'web/vendor/tf.es2017.min.js 尚未下载'},async()=>{
  const tf=createRequire(import.meta.url)(vendor);
  const model=await buildModel(tf,bundle());
  try {
    for(let seed=1;seed<=5;seed++) {
      const gray=Uint8Array.from({length:4096},(_,i)=>(i*seed+Math.floor(i/64))%256);
      const v=new Float32Array(64);
      gray.forEach((x,i)=>{v[(i>>9)*8+((i%64)>>3)]+=x;});
      const norm=Math.hypot(...v);
      assert.ok(model.embed([gray])[0].every((x,i)=>Math.abs(x-v[i]/norm)<1e-4));
    }
  } finally { model.dispose(); }
});

test('TF.js · 真实初始模型 golden-io 与 NumPy 五组嵌入误差 < 1e-4',
  {skip:existsSync(vendor)?false:'web/vendor/tf.es2017.min.js 尚未下载'},async t=>{
  const tf=createRequire(import.meta.url)(vendor);
  assert.equal(tf.version.tfjs,'4.22.0');
  const read=name=>readFileSync(new URL('../ml/models/initial/'+name,import.meta.url));
  const m=JSON.parse(read('manifest.json'));
  const model=await buildModel(tf,{m,model:JSON.parse(read(m.files.model)),
    weights:Uint8Array.from(read(m.files.weights)).buffer,
    galleryIndex:JSON.parse(read(m.files.galleryIndex)),gallery:Uint8Array.from(read(m.files.gallery)).buffer});
  t.after(()=>model.dispose());
  const golden=JSON.parse(read('golden-io.json'));
  assert.equal(golden.length,5);
  const vectors=model.embed(golden.map(row=>Buffer.from(row.gray,'base64')));
  assert.equal(vectors.length,golden.length);
  const errors=vectors.map((vec,i)=>{
    assert.equal(vec.length,m.embeddingDim);
    assert.equal(vec.length,golden[i].embedding.length);
    return Math.max(...Array.from(vec,(v,j)=>Math.abs(v-golden[i].embedding[j])));
  });
  t.diagnostic('golden-io 最大绝对误差 '+Math.max(...errors));
  assert.ok(Math.max(...errors)<1e-4);
});

test('界面 · 注册实际提交受许可控制，显示完整 ID，拒签时维持只读',async t=>{
  installDOM(t);
  const {connect}=await import('../web/src/api/account.js');
  const query=document.createElement('input');
  query.id='query';
  document.body.append(query);
  const memory=new Map();
  globalThis.localStorage={getItem:k=>memory.get(k),setItem:(k,v)=>memory.set(k,v)};
  window.addEventListener=()=>{};
  t.mock.method(globalThis,'setInterval',()=>0);
  t.after(()=>{delete globalThis.localStorage;});
  const sent=[];
  const api={mode:'cloud',call:async(path,method,body)=>{
    if(path==='/license') return {version:'new',title:'条款',body:'许可正文'};
    if(path==='/me') return {id:'玩家#2345',license:{signedVersion:'old',current:'new'}};
    sent.push({path,body});
    return {id:'玩家#2345',token:'token'};
  }};
  const account=connect(api,defaults,()=>{},()=>{});
  await new Promise(r=>setImmediate(r));
  const root=document.querySelector('.account-form');
  const [name,pin,repeat,agree]=root.querySelectorAll('input');
  const submit=root.querySelector('button');
  assert.ok(agree.disabled && submit.disabled && account.readOnly());
  const area=root.querySelector('.terms');
  Object.assign(area,{clientHeight:100,scrollHeight:500,scrollTop:400});
  area.onscroll();
  name.value='玩家';pin.value=repeat.value='0123';
  agree.checked=true;agree.onchange();
  await submit.onclick();
  assert.deepEqual(sent[0],{path:'/register',body:{username:'玩家',pin:'0123',accepted:true,licenseVersion:'new'}});
  assert.match(document.body.text,/玩家#2345/);
  const old=connect(api,defaults,()=>{},()=>{});
  await new Promise(r=>setImmediate(r));
  document.querySelectorAll('button').find(b=>b.text.includes('暂不同意')).click();
  assert.ok(old.readOnly());
  assert.equal(sent.length,1);
});
test('云端隐私提示随签署、许可更新、重新签署切换，已打开的识别页与入口保持一致',async t=>{
  installDOM(t);
  const {connect}=await import('../web/src/api/account.js');
  const {setupRecognition}=await import('../web/src/ui/recognition.js');
  const memory=new Map([['schema-index:session',JSON.stringify({token:'token'})]]);
  globalThis.localStorage={getItem:k=>memory.get(k),setItem:(k,v)=>memory.set(k,v)};
  t.after(()=>{delete globalThis.localStorage;});
  window.addEventListener=()=>{};
  let retry,expired=false;
  t.mock.method(globalThis,'setInterval',fn=>{retry=fn;return 0;});
  const api={mode:'cloud',call:async path=>{
    if(path==='/me') return {id:'玩家#2345',license:{signedVersion:'1',current:'1'}};
    if(path==='/license') return {version:'2',title:'许可',body:'正文'};
    if(path==='/license/sign') {expired=false;return;}
    if(expired) throw Object.assign(Error(),{code:'license_required'});
    return {rev:0,state:defaults()};
  }};
  const account=connect(api,defaults,()=>{},()=>{});
  const trigger=document.createElement('button');
  document.body.append(trigger);
  setupRecognition(trigger,[],defaults,()=>{},()=>[],account.watchPrivacy);
  trigger.click();
  const scan=document.querySelector('.scan');
  const check=pattern=>{
    assert.match(trigger.title,pattern);
    assert.equal(trigger['aria-label'],'截图识别，'+trigger.title);
    assert.equal(scan.querySelector('.signal').text,trigger.title);
  };
  check(/^截图只在本机处理，不会上传$/);
  await new Promise(r=>setImmediate(r));
  const signed=/截图只在本机处理；确认后的格子小图会用于训练模型.*上传 64×64 灰度小图和物品标签/;
  check(signed);
  expired=true;
  await retry();
  check(/^截图只在本机处理，不会上传$/);
  const area=document.querySelector('.terms');
  Object.assign(area,{clientHeight:100,scrollHeight:500,scrollTop:400});
  area.onscroll();
  const box=document.querySelector('.consent input');
  box.checked=true;box.onchange();
  await document.querySelectorAll('button').find(b=>b.text==='签署并同步').onclick();
  check(signed);
});
test('样本 · 请求在途撤销先记录删除任务，上传完成后只发一次删除',async()=>{
  let release,started;
  const barrier=new Promise(r=>{started=r;});
  const calls=[];
  const api={call:async(path,method)=>{
    calls.push(method);
    if(method==='POST') { started();await new Promise(r=>{release=r;}); }
  }};
  const q=uploadQueue(api,'k',async()=>{});
  const ids=await q.enqueue([{item:{id:'a',en:'A',cat:'weapon',rar:'Deluxe'},cell:{gray:new Uint8Array(4096)},source:'auto'}],1);
  const active=q.flush();
  await barrier;
  await q.undo(ids);
  release();await active;
  assert.deepEqual(calls,['POST','DELETE']);
  assert.equal(q.pending(),0);
});

test('TF.js · 禁止动态代码生成时 ES2017 脚本仍能初始化',{skip:!existsSync(vendor)},()=>{
  const context={TextEncoder,TextDecoder,performance,setTimeout,clearTimeout,console,fetch,Response,URL,atob,btoa};
  context.self=context.window=context;
  runInNewContext(readFileSync(vendor,'utf8'),context,{contextCodeGeneration:{strings:false,wasm:true}});
  assert.equal(typeof context.tf.loadLayersModel,'function');
  assert.equal(context.tf.version.tfjs,'4.22.0');
});

test('模型 · 拒绝空 TF.js 对象，本地及云端均加载 ES2017 并检查初始化结果',async t=>{
  installDOM(t);
  const old=globalThis.tf;
  t.after(()=>{if(old) globalThis.tf=old;else delete globalThis.tf;});
  globalThis.tf={};
  await assert.rejects(loadTF('local'),/tf.loadLayersModel/);
  for(const [mode,expected] of [['local','./vendor/tf.es2017.min.js'],
    ['cloud','https://cdn.jsdelivr.net/npm/@tensorflow/tfjs@4.22.0/dist/tf.es2017.min.js']]) {
    delete globalThis.tf;
    document.head={append(script){
      assert.equal(script.src,expected);
      if(mode==='cloud') assert.equal(script.crossOrigin,'anonymous');
      globalThis.tf={};
      script.onload();
    }};
    await assert.rejects(loadTF(mode),/TF.js 初始化失败/);
  }
});

test('识别与设置 · 失败原因、手动重试、指标和真正参与融合的版本',async t=>{
  installDOM(t);
  const {modelPanel}=await import('../web/src/ui/settings.js');
  const {recognitionMethod}=await import('../web/src/ui/recognition.js');
  const warn=t.mock.method(console,'warn',()=>{});
  let fail=true;
  const m=example('model.manifest');
  const api={mode:'local',call:async()=>m};
  const p=provider({store:async()=>null,fetchBundle:async m=>({m}),runtime:async()=>{
    if(fail) throw Error('TF.js 初始化失败');
  },build:async()=>({version:m.version,rows:[{en:'X',shape:'wide',vec:[1]}],fusion:m.fusion,embed:()=>[[1]]})});
  await p.check(api);
  const root=document.createElement('div');
  t.after(modelPanel(root,p));
  assert.match(root.text,/TF.js 初始化失败/);
  assert.match(warn.mock.calls[0].arguments[0],/TF.js 初始化失败/);
  const cell={gray:new Uint8Array(4096),rar:'Deluxe',wide:true,vector:[1]};
  const modelReason=await p.prepare([cell]);
  assert.match(recognitionMethod([{modelReason,rows:[{}]}]),/模型不可用（TF.js 初始化失败），已使用图标比对/);
  fail=false;
  const button=root.querySelector('button');
  const pending=button.onclick();
  assert.ok(button.disabled);
  await pending;
  assert.equal(button.textContent,'检查更新');
  assert.ok(!button.disabled && root.text.includes(m.version));
  assert.match(root.text,/Top 1 91.0% · Top 3 98.0%/);
  assert.ok(root.text.includes(new Date(m.createdAt).toLocaleString('zh-CN')));
  await p.prepare([cell]);
  const row=match(cell,[{item:{en:'X',id:'x',rar:cell.rar},vector:[1],wide:true}]);
  assert.equal(row.modelVersion,m.version);
  assert.ok(recognitionMethod([{rows:[row]}]).includes('模型 '+m.version+' · 融合打分'));
  assert.equal(recognitionMethod([{rows:[{learned:true}]}]),'本机模板 1 格');
});

test('弹窗 · 错误提示单独占行，支持手动关闭且聚焦不阻止 6 秒自动关闭',async t=>{
  installDOM(t);
  const {modal,toast}=await import('../web/src/ui/common.js');
  const {content}=modal('恢复账号','ACCOUNT');
  const submit=document.createElement('button');
  content.append(submit);
  const timers=new Map();
  t.mock.method(globalThis,'setTimeout',(fn,ms)=>{timers.set(fn,ms);return fn;});
  t.mock.method(globalThis,'clearTimeout',id=>timers.delete(id));
  const show=()=>toast('账号或 PIN 错误',null,'',true);
  show();
  const alert=document.querySelector('.toast');
  assert.equal(alert.parent,content.parent);
  assert.equal(alert.parent.children.indexOf(alert)+1,alert.parent.children.indexOf(content));
  assert.match(readFileSync(new URL('../web/src/styles/app.css',import.meta.url),'utf8'),/\.sheet > \.toast\s*\{\s*position:static/);
  alert.querySelector('button').click();
  assert.ok(!alert.isConnected && !timers.size);
  show();
  alert.onfocusin();
  const [[expire,ms]]=timers;
  assert.equal(ms,6000);
  expire();
  assert.ok(!alert.isConnected && submit.isConnected);
});

test('管理页 · 评估指标及耗时格式，支持无考试指标的 catalog 日志',async()=>{
  const rows=[];
  const page={input:{value:'admin'},form:{},p:{},canvas:{getContext:()=>({clearRect(){},beginPath(){},lineTo(){},fillRect(){},stroke(){}})},
    tbody:{replaceChildren(){},insertRow(){const cells=[];rows.push(cells);return {insertCell(){const cell={};cells.push(cell);return cell;}};}}};
  const data=example('runs.response');
  data.runs.push({trigger:'catalog',status:'published',publishedVersion:'refreshed',metrics:null});
  data.runs[0].metrics.candidate.top1=.630678077682686;
  data.runs[0].durationSec=45.678;
  runInNewContext(readFileSync(new URL('../server/admin/admin.js',import.meta.url),'utf8'),{
    document:{querySelector:k=>page[k]},fetch:async()=>Response.json(data)});
  await page.form.onsubmit({preventDefault(){}});
  assert.deepEqual(rows[0].slice(4,9).map(c=>c.textContent),['63.1%','98.0%','99.5%','62.0%','45.7']);
  assert.equal(rows[1][4].textContent,'—');
  assert.deepEqual(rows[2].slice(1,5).map(c=>c.textContent),['catalog','published','—','—']);
  assert.equal(rows[2][9].textContent,'refreshed');
});

test('模型 · 缓存中的 special 参考随目录迁入 muzzle，11 件物品均能参与融合',async()=>{
  const muzzle='weapon_mod/muzzle',special='weapon_mod/special';
  const moved=new Set(['Accu-Point Barrel','Quickfire Barrel','Rocksteady Barrel','Lockout Muzzle Brake','Sonar Shot']);
  const items=liveData.items.filter(i=>i.cat==='weapon_mod' && ['special','muzzle'].includes(i.sub));
  const affected=items.filter(i=>moved.has(i.en));
  assert.equal(affected.length,11);
  const oldCatalog=items.map(i=>moved.has(i.en)?{...i,sub:'special'}:i);
  const rows=oldCatalog.map(i=>({en:i.en,key:i.en,scope:'weapon_mod/'+i.sub,shape:'square',vec:[0,1]}));
  // Include a second prototype per group. Exercise name, group key and item ID resolution.
  for(const en of moved) rows.push({key:en,scope:special,shape:'square',vec:[1,0]});
  rows.push({key:affected[0].id,en:'Renamed',scope:special,vec:[1,0]});
  rows.push({key:'obsolete',en:'Removed',scope:muzzle,vec:[1,0]});
  const m={version:'cached',fusion:{weight:.6,high:.82,margin:.12}};
  const cache=new Map([['model:local:cached',{m,rows}],['model:local:version',m.version]]);
  const p=provider({
    store:async(k,v)=>v===undefined?cache.get(k):cache.set(k,v),
    fetchBundle:async()=>assert.fail('不应重新下载同一版本'),
    runtime:async()=>({}),
    build:async(_,bundle)=>({...bundle.m,rows:bundle.rows,embed:grays=>grays.map(()=>[1,0])})
  });
  await p.check({mode:'local',call:async()=>m});
  assert.ok((await p.gallery(special)).some(r=>moved.has(r.en)));
  p.setCatalog(oldCatalog);
  assert.ok(!(await p.gallery(muzzle)).some(r=>moved.has(r.en)));
  p.setCatalog(liveData.items);
  const refs=await p.gallery(muzzle);
  assert.equal(refs.length,58+moved.size+1);
  assert.ok(refs.every(r=>r.scope===muzzle));
  assert.deepEqual(new Set(refs.map(r=>r.en)),new Set(items.filter(i=>i.sub==='muzzle').map(i=>i.en)));
  assert.equal((await p.gallery(special)).length,34);
  assert.ok(!(await p.gallery(special)).some(r=>moved.has(r.en)));
  for(const scope of [undefined,'weapon_mod',muzzle]) {
    assert.ok(!(await p.gallery(scope)).some(r=>r.en==='Removed'));
  }
  assert.ok(rows.filter(r=>moved.has(r.en)).every(r=>r.scope===special));
  for(const target of affected) {
    const cell={rar:target.rar,wide:false,vector:[1,0],gray:new Uint8Array(4096)};
    const library=items.map(item=>({item,wide:false,vector:item.en===target.en?[.8,.6]:[.6,.8]}));
    await p.prepare([cell],muzzle);
    const hit=match(cell,library,muzzle);
    assert.equal(hit.item.id,target.id);
    assert.equal(hit.modelVersion,'cached');
    assert.ok(Math.abs(hit.score-.92)<1e-6);
  }
});

test('模型 · 自动区块与手工候选同形同组，缺参考时整格回退并按同名组去重汇总',async t=>{
  installDOM(t);
  const {recognitionMethod}=await import('../web/src/ui/recognition.js');
  const entry=(id,en,wide,vector)=>({item:{id,en,rar:'Deluxe'},wide,vector});
  const library=[entry('a','A',false,[1,0]),entry('b','B',false,[0,1]),entry('b2','B',false,[0,1]),
    entry('c','C',true,[1,0]),entry('d','D',false,undefined)];
  const cell={wide:false,rar:'Deluxe',vector:[1,0]};
  const manual=match(cell,library);
  const gallery=[{en:'A',vec:[0,1]},{en:'C',vec:[1,0]},{en:'D',vec:[1,0]}];
  cell.model={version:'v',vec:[1,0],gallery,fusion:{weight:.75}};
  const partial=match(cell,library);
  const {missingGroups,...fallback}=partial;
  assert.deepEqual(missingGroups,['B']);
  assert.deepEqual(fallback,manual);
  const learned=match(cell,library,'',[{id:'a',vector:[1,0]}]);
  assert.ok(learned.learned && !learned.missingGroups);
  gallery.push({en:'B',vec:[1,0]});
  const fused=match(cell,library);
  assert.equal(fused.modelVersion,'v');
  assert.equal(fused.item.id,'b');
  assert.equal(fused.choices.length,2);
  const summary=recognitionMethod([{rows:[partial,partial,learned,fused]},{rows:[{}],modelReason:'加载失败'}]);
  assert.match(summary,/模型缺少 1 组参考，已使用图标比对 2 格/);
  assert.match(summary,/模型 v · 融合打分 1 格/);
  assert.match(summary,/本机模板 1 格/);
  assert.match(summary,/模型不可用（加载失败），已使用图标比对 1 格/);
});
