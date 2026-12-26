import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { baseItems, liveData as data } from './catalog-fixture.mjs';
import { createHash } from 'node:crypto';
import { indexItems, search, statistics, highlights, defaultFilters, hasFilters, readFilters } from '../web/src/search.js';
import { defaults } from '../web/src/store.js';
import { categories, code, isDefault, rarities } from '../web/src/config.js';

const index = indexItems(baseItems);
const id = 'weapon-m77-assault-rifle';
const find = (q, state = defaults(), filters, reveal) => search(index,q,state,filters,reveal);

test('919 条数据、分级、唯一编号、排序与图标文件', () => {
  assert.equal(data.count,919);
  assert.equal(data.items.length,919);
  assert.equal(new Set(data.items.map(i => i.id)).size,919);
  assert.equal(new Set(data.items.map(i => code(i.no,i.tier))).size,919);
  assert.equal(data.items.filter(i => i.tier === 'confirmed').length,59);
  for (const item of data.items) assert.ok(existsSync(new URL('../web/'+item.icon,import.meta.url)));
});
test('全部 899 个原有 SCH 编号与 v1.0 的 ID 序列完全一致，补录物品从 900 起', () => {
  const addedIds = new Set(JSON.parse(readFileSync(new URL('../web/data/items.json',import.meta.url))).filter(i=>i.added).map(i=>i.id));
  const added = data.items.filter(i => addedIds.has(i.id)).sort((a,b)=>a.no-b.no);
  added.forEach((item,i) => assert.equal(item.no,900+i,item.id));
  const schemas = data.items.filter(i => !isDefault(i) && !addedIds.has(i.id));
  assert.equal(schemas.length,899);
  // 生成 v1.1 前从 v1.0 app-data.json 按 no 取出的 ID 数组摘要。
  const digest = createHash('sha256').update(JSON.stringify(schemas.map(i=>i.id))).digest('hex');
  assert.equal(digest,'425da7898594d0fec98147e83a106e4b98df57bba3dcb552909eedade52a35ed');
  // 编号按原始分类排序，合并后的植入物包含两段独立的稀有度序列。
  const source = JSON.parse(readFileSync(new URL('../web/data/items.json',import.meta.url)));
  const original = new Map(source.map(i=>[i.id,i.category]));
  const order = Object.keys(categories);
  order.splice(order.indexOf('implant'),0,'shield');
  const ranks = Object.keys(rarities);
  schemas.forEach((b,i) => {
    assert.equal(b.no,i+1);
    const a = schemas[i-1];
    if (a) assert.ok((order.indexOf(original.get(a.id))-order.indexOf(original.get(b.id)) ||
      ranks.indexOf(a.rar)-ranks.indexOf(b.rar) || a.en.localeCompare(b.en,'en')) <= 0);
  });
});
test('真实校订数据的可见行、搜索和进度按当前默认旧物品计算', () => {
  const visible = data.items.filter(item=>!item.legacy && (isDefault(item) || item.sch==='schema'));
  const state = defaults();
  const liveIndex = indexItems(data.items);
  assert.deepEqual(search(liveIndex,'',state).items.map(i=>i.id).sort(),visible.map(i=>i.id).sort());
  assert.deepEqual(statistics(data.items,state).all,{owned:0,total:visible.filter(i=>!isDefault(i)).length});
  state.settings.showLegacy = true;
  state.settings.showUnavailable = true;
  state.settings.showGone = true;
  for (const item of data.items.filter(i=>i.zh_src === 'override')) {
    assert.ok(search(liveIndex,item.zh,state).items.includes(item),item.id);
  }
});
test('M77 中英文、拼音、乱序多词与高亮', () => {
  for (const q of ['m77','突击步枪','tjbq','tujibuqiang','rifle M77','4',"m-7'7· 突击"]) {
    assert.ok(find(q).items.some(i => i.id === id),q);
  }
  assert.equal(find('m77').items.length,1);
  assert.deepEqual(highlights('M77 Assault Rifle','rifle m77',true),[[0,3],[12,17]]);
});
test('编号长短写匹配同一物品，sch-1 仅返回马格南巨级', () => {
  for (const q of ['sch-4','SCH-0004']) {
    assert.deepEqual(find(q).items.map(i => [i.no,i.id]),[[4,id]],q);
  }
  assert.deepEqual(find('sch-1').items.map(i => [i.no,i.zh]),[[1,'马格南巨级']]);
  assert.deepEqual(find('SCH-0012').items.map(i => i.no),[12]);
  assert.equal(find('12').items[0].no,12);
});
test('默认状态无筛选，任一有效条件均可清除，包括未知稀有度', () => {
  assert.equal(hasFilters(defaultFilters()),false);
  assert.equal(hasFilters(readFilters({cat:['bad']})),false);
  for (const active of [{status:'owned'},{status:'missing'},{cat:['weapon']},{rar:['']},{tier:['current']}]) {
    assert.equal(hasFilters(readFilters(active)),true);
  }
});
test('完全相等、前缀、词首、子串、同级编号', () => {
  const fake = ['xcat','a cat','catfish','cat','bcat'].map((en,no) => ({ en,no,id:en,zh:'',py:'',pyi:'' }));
  assert.deepEqual(search(indexItems(fake.reverse()),'cat',defaults()).items.map(i=>i.no),[3,2,1,0,4]);
});
test('旧物品临时显示、多维筛选、自定义名和统计', () => {
  const s = defaults();
  s.names[id] = '新名字';
  s.owned[id] = 0;
  const f = readFilters({ status: 'owned', cat:['bad','weapon'], rar:['Enhanced'], tier:['confirmed'] });
  assert.deepEqual(f.cat,['weapon']);
  assert.equal(find('新名字',s,f).items.length,1);
  assert.equal(find('m77',s,{...f, rar:['Deluxe']}).items.length,0);
  s.legacy[id] = true;
  assert.deepEqual(find('m77',s,f),{items:[],hidden:1,hiddenUnavailable:0,hiddenGone:0});
  assert.equal(find('m77',s,defaultFilters(),true).items.length,1);
  assert.equal(find('',s).items.length,455);
  s.settings.showLegacy = true;
  assert.equal(find('m77',s).items.length,1);
  assert.deepEqual(statistics(baseItems,s).all,{owned:0,total:448});
});
