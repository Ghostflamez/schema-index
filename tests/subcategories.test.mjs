import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { rarities, subcategories, subcategoryKey, subcategoryLabels } from '../web/src/config.js';
import { defaultFilters, hasFilters, indexItems, readFilters, search, statistics, toggleFilter } from '../web/src/search.js';
import { defaults } from '../web/src/store.js';
import { liveData } from './catalog-fixture.mjs';

const { items } = liveData;
const index = indexItems(items);
const expected = {
  weapon_mod: [['chip','武器芯片',59],['optic','武器瞄准镜',66],['generator','武器发电机',13],
    ['magazine','武器弹匣',121],['muzzle','武器枪口',58],['grip','武器前握把',25],['special','专用武器模组',34]],
  implant: [['Head','头部',113],['Torso','躯干',108],['Leg','腿部',112],['Shield','护盾',5]],
  core: [['Assassin','刺客',12],['Bishop','毕肖',10],['Destroyer','毁灭者',14],['Recon','侦察',12],
    ['Sentinel','哨兵',10],['Thief','盗贼',12],['Triage','救援',14],['Vandal','暴徒',12]]
};

test('810 条模组、植入物和核心按类型、部位和外壳分组，组内按稀有度、英文名、id 排序', () => {
  assert.deepEqual(subcategoryLabels,{weapon_mod:'类型',implant:'部位',core:'外壳'});
  const state = defaults();
  state.settings.showLegacy = true;
  state.settings.showUnavailable = true;
  state.settings.showGone = true;
  for (const [cat,rows] of Object.entries(expected)) {
    assert.deepEqual(Object.entries(subcategories[cat]),rows.map(([key,name])=>[key,name]));
    const list = search(index,'',state,readFilters({cat:[cat]})).items;
    assert.equal(list.length,rows.reduce((sum,row)=>sum+row[2],0));
    let offset = 0;
    for (const [key,,count] of rows) {
      const slice = list.slice(offset,offset+count);
      const expectedIds=Object.keys(rarities).flatMap(rar=>items
        .filter(i=>i.cat===cat && subcategoryKey(i)===key && i.rar===rar)
        .sort((a,b)=>a.en.localeCompare(b.en,'en') || a.id.localeCompare(b.id,'en'))
        .map(i=>i.id));
      assert.deepEqual(slice.map(i=>i.id),expectedIds,key);
      offset += count;
    }
  }
});

test('376 条模组的 sub 逐项匹配只读 slot 表，类型合法，旧物品排除在进度外', () => {
  const slots = JSON.parse(readFileSync(new URL('../web/data/mod-slots.json',import.meta.url)));
  const mods = items.filter(i=>i.cat==='weapon_mod');
  assert.equal(mods.length,376);
  assert.equal(Object.keys(slots).length,mods.length);
  for (const item of mods) {
    assert.ok(Object.hasOwn(subcategories.weapon_mod,item.sub),item.id);
    assert.equal(item.sub,slots[item.id],item.id);
  }
  const lens = mods.find(i=>i.id==='weapon_mod-clear-eyed-lens-enhanced');
  assert.equal(lens.sub,'optic');
  const state = defaults();
  for (const mod of mods) state.legacy[mod.id] = mod === lens;
  state.owned[lens.id] = 1;
  const filters = readFilters({cat:['weapon_mod'],sub:{weapon_mod:['optic']}});
  assert.equal(search(index,'',state,filters).items.length,25);
  assert.deepEqual(statistics(items,state).sub.weapon_mod.optic,{owned:0,total:25});
  state.legacy[lens.id] = false;
  assert.deepEqual(statistics(items,state).sub.weapon_mod.optic,{owned:1,total:26});
});

test('中英文模组简称检索覆盖各自整组，名称匹配先于类型别名', () => {
  const terms = {
    chip:['芯片','chip'], optic:['瞄准镜','瞄具','optic','scope'], generator:['发电机','generator'],
    magazine:['弹匣','弹膛','magazine','mag'], muzzle:['枪口','枪管','muzzle','barrel'],
    grip:['握把','前握把','grip'], special:['专用','库存模组','枪托','护盾模组','狙击枪管','special','stock']
  };
  const state = defaults();
  state.settings.showLegacy = true;
  state.settings.showUnavailable = true;
  state.settings.showGone = true;
  for (const [sub,,count] of expected.weapon_mod) {
    for (const q of terms[sub]) {
      const matches = search(index,q,state).items.filter(i=>i.cat==='weapon_mod' && i.sub===sub);
      assert.equal(matches.length,count,q);
    }
  }
  const sample = items.find(i=>i.cat==='weapon_mod' && i.sub==='magazine');
  const alias = {...sample,en:'Loader',zh:'装填器',py:'',pyi:''};
  const named = {...alias,id:'named',sub:'chip',no:999,en:'Supermag'};
  assert.deepEqual(search(indexItems([alias,named]),'MAG',state).items,[named,alias]);
});

test('搜索“专用”覆盖 14 条护盾、10 条库存模组及 10 条狙击枪管', () => {
  const raw = JSON.parse(readFileSync(new URL('../web/data/items.json',import.meta.url)));
  const source = new Map(raw.map(i=>[i.id,i.subcategory]));
  const state = defaults();
  state.settings.showLegacy = true;
  state.settings.showUnavailable = true;
  state.settings.showGone = true;
  const special = search(index,'专用',state).items.filter(i=>i.cat==='weapon_mod' && i.sub==='special');
  assert.equal(special.length,34);
  for (const [key,count] of [['Shield Mods',14],['Stock Mods',10],['Barrel Mods',10]]) {
    assert.equal(special.filter(i=>source.get(i.id)===key).length,count,key);
  }
});

test('子类进度排除旧物品和默认物品，兼容 Shields 与本地取消默认旧标记', () => {
  const state = defaults();
  const stats = statistics(items,state);
  for (const [cat,rows] of Object.entries(expected)) {
    for (const [key] of rows) {
      const total = items.filter(i=>i.cat===cat && subcategoryKey(i)===key && !i.legacy && i.sch==='schema').length;
      assert.deepEqual(stats.sub[cat][key],{owned:0,total});
    }
  }
  const shield = items.find(i=>i.cat==='implant' && subcategoryKey(i)==='Shield' && i.sch==='schema');
  const sample = [{...shield,sub:'Shields',legacy:true},{...shield,id:'free',tier:'default'}];
  state.owned = {[shield.id]:1,free:2};
  state.settings.showLegacy = true;
  state.settings.showUnavailable = true;
  state.settings.showGone = true;
  assert.deepEqual(statistics(sample,state).sub.implant.Shield,{owned:0,total:0});
  state.legacy[shield.id] = false;
  assert.deepEqual(statistics(sample,state).sub.implant.Shield,{owned:1,total:1});
  const filters = readFilters({cat:['implant'],sub:{implant:['Shield']}});
  assert.deepEqual(search(indexItems(sample),'shields',state,filters).items,sample);
  assert.deepEqual(search(indexItems(sample),'shields',state,{...filters,status:'owned'}).items,[sample[0]]);
});

test('部位与外壳分别多选，不影响武器，取消父类别只清理对应子类', () => {
  const state = defaults();
  state.settings.showLegacy = true;
  state.settings.showUnavailable = true;
  state.settings.showGone = true;
  let filters = readFilters({cat:['weapon','implant','core']});
  const count = () => search(index,'',state,filters).items.length;
  assert.equal(count(),32+338+96);
  filters = toggleFilter(filters,'sub','Head','implant');
  assert.equal(count(),32+113+96);
  filters = toggleFilter(filters,'sub','Leg','implant');
  filters = toggleFilter(filters,'sub','Bishop','core');
  filters = toggleFilter(filters,'sub','Thief','core');
  assert.equal(count(),32+113+112+10+12);
  filters = toggleFilter(filters,'cat','implant');
  assert.deepEqual(filters.sub,{weapon_mod:[],implant:[],core:['Bishop','Thief']});
  assert.equal(count(),32+10+12);
  filters = toggleFilter(filters,'cat','implant');
  assert.equal(count(),32+338+10+12);
  filters = defaultFilters();
  assert.ok(!hasFilters(filters));
  assert.equal(count(),919);
});

test('读取筛选兼容旧格式，丢弃未选父类别、跨类别和无效子类值', () => {
  const old = readFilters({cat:['implant']});
  assert.deepEqual(old.sub,{weapon_mod:[],implant:[],core:[]});
  const previous = readFilters({cat:['weapon_mod','implant'],sub:{implant:['Head'],core:[]}});
  assert.deepEqual(previous.sub,{weapon_mod:[],implant:['Head'],core:[]});
  const saved = {cat:['implant'],sub:{implant:['Head','Head','Bishop','unknown'],core:['Recon']}};
  assert.deepEqual(readFilters(saved).sub,{weapon_mod:[],implant:['Head'],core:[]});
  assert.deepEqual(readFilters({cat:['core'],sub:{core:'Thief'}}).sub,old.sub);
});

test('全部中英文子类别名可检索，名称子串匹配优先于子类别名', () => {
  const state = defaults();
  state.settings.showLegacy = true;
  state.settings.showUnavailable = true;
  state.settings.showGone = true;
  for (const [cat,rows] of Object.entries(expected)) {
    for (const [sub,label,count] of rows) {
      for (const term of [sub.toLowerCase(),label]) {
        const result = search(index,term,state).items;
        assert.equal(result.filter(i=>i.cat===cat && subcategoryKey(i)===sub).length,count,term);
      }
    }
  }
  const assassin = items.find(i=>i.cat==='core' && i.sub==='Assassin');
  const named = {...assassin,id:'alternate',no:999,sub:'Thief',zh:'测试刺客名称'};
  const sample = indexItems([assassin,named]);
  assert.deepEqual(search(sample,'刺客',state).items,[named,assassin]);
  assert.deepEqual(search(sample,'刺客外壳',state).items,[assassin]);
});
