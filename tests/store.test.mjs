import test from 'node:test';
import assert from 'node:assert/strict';
import { defaults, parseState, makeExport, change, validate, applyImport, load, save, unknownCount, key, normalizeState } from '../web/src/store.js';
import { liveData } from './catalog-fixture.mjs';

function memory() {
  const map = new Map();
  return { map, get length() { return map.size; }, key: i => [...map.keys()][i],
    getItem: k => map.get(k) ?? null, setItem: (k,v) => map.set(k,v), removeItem: k => map.delete(k) };
}
test('导出、仅清空拥有、替换完整还原、兼容无 view 的 v1', () => {
  const state = change(defaults(),'owned','a',100);
  state.names.b = '名字';
  state.legacy.c = true;
  const { json, filename } = makeExport(state,'1',new Date(2026,11,1,2,3));
  assert.equal(filename,'schema-index-20261201-0203.json');
  const cleared = { ...state, owned: {} };
  assert.deepEqual(applyImport(cleared,parseState(json),'replace').next,state);
  delete state.settings.view;
  assert.equal(validate(state).settings.view,'list');
});
test('显示已拥有的格子默认关闭，旧设置兼容，新偏好可持久化并校验',()=>{
  const state=defaults(),storage=memory();
  assert.equal(state.settings.showOwnedCells,false);
  delete state.settings.showOwnedCells;
  assert.equal(validate(state).settings.showOwnedCells,false);
  state.settings.showOwnedCells=true;
  assert.ok(save(state,null,()=>storage));
  assert.equal(load(()=>storage).state.settings.showOwnedCells,true);
  assert.equal(parseState(makeExport(state,'1').json).settings.showOwnedCells,true);
  state.settings.showOwnedCells=1;
  assert.throws(()=>validate(state),/设置值无效/);
});
test('拒绝损坏的 JSON、错误版本、字段类型和无效设置', () => {
  assert.throws(() => parseState('{'),/JSON/);
  for (const patch of [{schemaVersion:2},{owned:[]},{owned:{a:-1}},{owned:{a:'1'}},{legacy:{a:'false'}},
    {names:{a:0}},{settings:null},{settings:{...defaults().settings,vibrate:1}},{dataVersion:2}]) {
    assert.throws(() => validate({...defaults(),...patch}));
  }
});
test('合并取并集，导入名优先，未知 id 保留且去重计数', () => {
  const a = defaults(), b = defaults();
  a.owned.a = 1;
  a.names.a = '旧';
  b.names.a = '新';
  b.owned.x = 2;
  b.legacy.x = true;
  b.settings.theme = 'dark';
  const { next, added, overwritten } = applyImport(a,b,'merge');
  assert.deepEqual(next.owned,{a:1,x:2});
  assert.deepEqual([a.names.a,next.names.a,next.settings.theme,added,overwritten],['旧','新','system',1,1]);
  assert.equal(unknownCount(parseState(makeExport(next,'1').json),new Set(['a'])),1);
  assert.deepEqual(applyImport(a,b,'replace').next,b);
});
test('损坏状态备份原文，存储不可用时降级', () => {
  const db = memory();
  db.setItem(key,'bad');
  const recovered = load(()=>db);
  assert.deepEqual(recovered.state,defaults());
  assert.ok(recovered.warning);
  assert.ok([...db.map].some(([k,v]) => k.startsWith(key+':corrupt-') && v==='bad'));
  const denied = () => { throw Error(); };
  assert.ok(load(denied).blocked);
  assert.equal(save(defaults(),null,denied),false);
});
test('加载真实数据时清理同值名称与旧标记，仅在有冗余时写回', () => {
  const db = memory();
  const lookup = new Map(liveData.items.map(item=>[item.id,item]));
  const input = defaults();
  for (const item of liveData.items) {
    if (item.zh) input.names[item.id] = item.zh;
    input.legacy[item.id] = item.legacy ?? false;
  }
  input.names.unknown = '保留名称';
  input.legacy.unknown = false;
  input.owned.unknown = 123;
  db.setItem(key,JSON.stringify(input));
  const {state} = load(()=>db,undefined,lookup);
  assert.deepEqual(state.names,{unknown:'保留名称'});
  assert.deepEqual(state.legacy,{unknown:false});
  assert.deepEqual(state.owned,input.owned);
  assert.deepEqual(JSON.parse(db.getItem(key)),state);
  db.setItem = () => {throw Error('不应重复写入');};
  assert.deepEqual(load(()=>db,undefined,lookup),{state});
});

test('只删除完全相同的覆盖，不修改原对象，保留用户对默认状态的反向选择',()=>{
  const lookup = new Map([['a',{zh:'校订名',legacy:true}],['b',{zh:'原名'}]]);
  const input = defaults();
  input.names = {a:'校订名 ',b:'我的名称'};
  input.legacy = {a:false,b:true};
  assert.equal(normalizeState(input,lookup),input);
  input.names.a = '校订名';
  input.legacy.b = false;
  const normalized = normalizeState(input,lookup);
  assert.deepEqual(normalized.names,{b:'我的名称'});
  assert.deepEqual(normalized.legacy,{a:false});
  assert.equal(input.names.a,'校订名');
  assert.equal(input.legacy.b,false);
});

test('先应用导入值再清理，默认值能覆盖本机的不同名称和反向标记',()=>{
  const lookup = new Map([['a',{zh:'校订名',legacy:true}],['b',{zh:'原名'}]]);
  const current = defaults(), incoming = defaults();
  current.names.a = '旧名';
  current.legacy.a = false;
  incoming.names = {a:'校订名',b:'原名'};
  incoming.legacy = {a:true,b:false};
  for (const mode of ['merge','replace']) {
    const {next,added,overwritten} = applyImport(current,incoming,mode,lookup);
    assert.deepEqual(next,defaults());
    assert.deepEqual([added,overwritten],[0,1]);
  }
  assert.equal(current.names.a,'旧名');
});

test('规范化写回失败时保留可用记录并提示，不将原数据误判为损坏',()=>{
  const input = defaults();
  input.names.a = '原名';
  input.owned.a = 123;
  const db = memory();
  db.setItem(key,JSON.stringify(input));
  db.setItem = ()=>{throw Error('quota');};
  const result = load(()=>db,undefined,new Map([['a',{zh:'原名'}]]));
  assert.match(result.warning,/无法保存/);
  assert.deepEqual(result.state.names,{});
  assert.deepEqual(result.state.owned,input.owned);
  assert.deepEqual(JSON.parse(db.getItem(key)),input);
  assert.equal(db.length,1);
});

test('导入前备份最多保留三份', () => {
  const db = memory();
  for (let n=1; n<=5; n++) assert.ok(save(defaults(),change(defaults(),'owned','a',n),()=>db));
  const copies = [...db.map].filter(([k])=>k.startsWith(key+':backup-'));
  assert.deepEqual(copies.map(([,v])=>JSON.parse(v).owned.a),[3,4,5]);
});
