import test from 'node:test';
import assert from 'node:assert/strict';
import { subcategories, subcategoryKey, subcategoryLabels } from '../src/config.js';
import { defaultFilters, hasFilters, indexItems, readFilters, search, statistics, toggleFilter } from '../src/search.js';
import { defaults } from '../src/store.js';
import { liveData } from './catalog-fixture.mjs';

const { items } = liveData;
const index = indexItems(items);
const expected = {
  implant: [['Head','头部',113],['Torso','躯干',108],['Leg','腿部',112],['Shield','护盾',5]],
  core: [['Assassin','刺客',11],['Bishop','毕肖',8],['Destroyer','毁灭者',13],['Recon','侦察',11],
    ['Sentinel','哨兵',9],['Thief','盗贼',11],['Triage','救援',13],['Vandal','暴徒',11]]
};

test('425 条植入物和核心完整映射，列表按部位或外壳顺序分组，组内按编号升序', () => {
  assert.deepEqual(subcategoryLabels,{implant:'部位',core:'外壳'});
  const state = defaults();
  state.settings.showLegacy = true;
  for (const [cat,rows] of Object.entries(expected)) {
    assert.deepEqual(Object.entries(subcategories[cat]),rows.map(([key,name])=>[key,name]));
    const list = search(index,'',state,readFilters({cat:[cat]})).items;
    assert.equal(list.length,rows.reduce((sum,row)=>sum+row[2],0));
    let offset = 0;
    for (const [key,,count] of rows) {
      const slice = list.slice(offset,offset+count);
      assert.ok(slice.every((item,i)=>subcategoryKey(item)===key && (!i || slice[i-1].no<item.no)),key);
      offset += count;
    }
  }
});

test('子类进度排除旧物品和默认物品，兼容 Shields 与本地取消默认旧标记', () => {
  const state = defaults();
  const stats = statistics(items,state);
  for (const [cat,rows] of Object.entries(expected)) {
    for (const [key] of rows) {
      const total = items.filter(i=>i.cat===cat && subcategoryKey(i)===key && !i.legacy).length;
      assert.deepEqual(stats.sub[cat][key],{owned:0,total});
    }
  }
  const shield = items.find(i=>i.cat==='implant' && subcategoryKey(i)==='Shield');
  const sample = [{...shield,sub:'Shields',legacy:true},{...shield,id:'free',tier:'default'}];
  state.owned = {[shield.id]:1,free:2};
  state.settings.showLegacy = true;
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
  let filters = readFilters({cat:['weapon','implant','core']});
  const count = () => search(index,'',state,filters).items.length;
  assert.equal(count(),32+338+87);
  filters = toggleFilter(filters,'sub','Head','implant');
  assert.equal(count(),32+113+87);
  filters = toggleFilter(filters,'sub','Leg','implant');
  filters = toggleFilter(filters,'sub','Bishop','core');
  filters = toggleFilter(filters,'sub','Thief','core');
  assert.equal(count(),32+113+112+8+11);
  filters = toggleFilter(filters,'cat','implant');
  assert.deepEqual(filters.sub,{implant:[],core:['Bishop','Thief']});
  assert.equal(count(),32+8+11);
  filters = toggleFilter(filters,'cat','implant');
  assert.equal(count(),32+338+8+11);
  filters = defaultFilters();
  assert.ok(!hasFilters(filters));
  assert.equal(count(),906);
});

test('读取筛选兼容旧格式，丢弃未选父类别、跨类别和无效子类值', () => {
  const old = readFilters({cat:['implant']});
  assert.deepEqual(old.sub,{implant:[],core:[]});
  const saved = {cat:['implant'],sub:{implant:['Head','Head','Bishop','unknown'],core:['Recon']}};
  assert.deepEqual(readFilters(saved).sub,{implant:['Head'],core:[]});
  assert.deepEqual(readFilters({cat:['core'],sub:{core:'Thief'}}).sub,old.sub);
});

test('全部中英文子类别名可检索，名称子串匹配优先于子类别名', () => {
  const state = defaults();
  state.settings.showLegacy = true;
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
