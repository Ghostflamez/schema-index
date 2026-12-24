import test from 'node:test';
import assert from 'node:assert/strict';
import { defaults, parseState, makeExport, change, validate, applyImport, load, save, unknownCount, key } from '../src/store.js';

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
test('导入前备份最多保留三份', () => {
  const db = memory();
  for (let n=1; n<=5; n++) assert.ok(save(defaults(),change(defaults(),'owned','a',n),()=>db));
  const copies = [...db.map].filter(([k])=>k.startsWith(key+':backup-'));
  assert.deepEqual(copies.map(([,v])=>JSON.parse(v).owned.a),[3,4,5]);
});
