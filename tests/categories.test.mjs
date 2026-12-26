import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { categories, categoryIcons, subcategories, subcategoryKey } from '../web/src/config.js';
import { indexItems, readFilters, search, statistics } from '../web/src/search.js';
import { defaults } from '../web/src/store.js';
import { liveData } from './catalog-fixture.mjs';

const read = path => readFileSync(new URL(path,import.meta.url),'utf8');
const { items } = liveData;
const index = indexItems(items);

test('v1.2 快照中的 906 个 id 编号完全不变，补录物品接在方案编号末尾', () => {
  const before = JSON.parse(read('./v1.2-numbers.json'));
  assert.equal(Object.keys(before).length,906);
  assert.equal(items.length,919);
  const source = new Map(JSON.parse(read('../web/data/items.json')).map(i=>[i.id,i]));
  for (const {id,no} of items) {
    if (Object.hasOwn(before,id)) assert.equal(no,before[id],id);
    else { assert.ok(source.get(id)?.added,id+' 应带 added'); assert.ok(no>899,id); }
  }
  assert.equal(items.find(i=>i.id==='core-recon-hot-pursuit-enhanced').no,900);
});

test('原 5 条护盾保留子类别和编号，按 v1.4 部位顺序排在植入物末尾', () => {
  const source = JSON.parse(read('../web/data/items.json'));
  const shields = source.filter(i=>i.category === 'shield');
  const implants = source.filter(i=>['shield','implant'].includes(i.category));
  const byId = new Map(items.map(i=>[i.id,i]));
  assert.equal(shields.length,5);
  assert.ok(!items.some(i=>i.cat === 'shield'));
  assert.equal(subcategoryKey({cat:'implant',sub:'Shields'}),'Shield');
  for (const row of shields) {
    const item = byId.get(row.id);
    assert.equal(item.cat,'implant');
    assert.equal(item.sub,row.subcategory);
    assert.equal(subcategories.implant[subcategoryKey(item)],'护盾');
  }
  const state = defaults();
  state.settings.showUnavailable = true;
  state.settings.showGone = true;
  state.settings.showLegacy = true;
  const filters = readFilters({cat:['shield','implant']});
  assert.deepEqual(filters.cat,['implant']);
  const results = search(index,'',state,filters).items;
  assert.deepEqual(new Set(results),new Set(implants.map(i=>byId.get(i.id))));
  assert.deepEqual(new Set(results.slice(-5).map(i=>i.id)),new Set(shields.map(i=>i.id)));
  for (const row of shields) state.owned[row.id] = 1;
  const stats = statistics(items,state).cat;
  assert.ok(!Object.hasOwn(stats,'shield'));
  assert.deepEqual(stats.implant,{
    total:results.filter(i=>!i.legacy && i.sch==='schema').length,
    owned:shields.filter(row=>!byId.get(row.id).legacy && byId.get(row.id).sch==='schema').length
  });
});

test('模组及中英文别名覆盖整类，仍遵循旧物品与类别筛选', () => {
  assert.equal(categories.weapon_mod,'模组');
  const mods = items.filter(i=>i.cat === 'weapon_mod');
  const state = defaults();
  state.settings.showUnavailable = true;
  state.settings.showGone = true;
  for (const show of [false,true]) {
    state.settings.showLegacy = show;
    for (const q of ['武器配件','配件','模组','mod','MOD']) {
      const list = search(index,q,state).items.filter(i=>i.cat === 'weapon_mod');
      assert.deepEqual(new Set(list),new Set(mods.filter(i=>show || !i.legacy)),q);
      assert.ok(search(index,q,state,readFilters({cat:['weapon']})).items.every(i=>i.cat === 'weapon'));
    }
  }
});

test('仅按类别命中的模组排在名称子串之后，同级按英文名排列', () => {
  const make = (no,cat,en) => ({no,id:String(no),cat,en,zh:'',py:'',pyi:''});
  const sample = [make(2,'weapon_mod','Rail'),make(1,'weapon_mod','Scope'),
    make(4,'implant','Unmodified'),make(3,'weapon_mod','Modem')];
  const find = q => search(indexItems(sample),q,defaults()).items.map(i=>i.no);
  assert.deepEqual(find('mod'),[3,4,2,1]);
  assert.deepEqual(find('mo'),[3,4]);
});

test('全部入口和 8 类物品均使用指定的 18×18 单色像素 SVG', () => {
  assert.deepEqual(categoryIcons,{all:'all',weapon:'weapon',weapon_mod:'mod',implant:'implant',
    core:'core',backpack:'backpack',consumable:'consumable',equipment:'equipment',key:'key'});
  assert.deepEqual(Object.keys(categoryIcons),['all',...Object.keys(categories)]);
  for (const name of Object.values(categoryIcons)) {
    const svg = read('../web/assets/category-pixel/' + name + '.svg');
    assert.match(svg,/viewBox="0 0 18 18"/);
    assert.match(svg,/fill="currentColor"/);
    assert.match(svg,/shape-rendering="crispEdges"/);
  }
});
