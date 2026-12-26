import test from 'node:test';
import assert from 'node:assert/strict';
import {baseItems as items} from './catalog-fixture.mjs';
import {applyOverrides} from '../tools/overrides.mjs';
import {buildNameGroups} from '../web/src/data.js';
import {indexItems,search,statistics} from '../web/src/search.js';
import {defaults,setOwned,setGroupName,isLegacy,setLegacy,applyImport,parseState} from '../web/src/store.js';

const groups = buildNameGroups(items);
const group = groups.get('implant-leg-adrenal-converter-standard');

test('同名组按英文名 trim 后严格匹配，排除默认武器',()=>{
  assert.equal(groups.size,582);
  assert.equal(new Set(groups.values()).size,175);
  const rows = [' Pulse ','Pulse','pulse','Pulse','Pulse  1','Pulse 1'].map((en,id)=>({
    id,en,rar:'Enhanced',tier:id===3 ? 'default':'current'
  }));
  const actual = buildNameGroups(rows);
  assert.deepEqual([...actual.keys()],[0,1]);
  assert.deepEqual(actual.get(1),rows.slice(0,2));
});

test('整组改名、检索和恢复不会同步拥有或旧物品标记',()=>{
  const original = setLegacy(setOwned(defaults(),group[0],123),group[1],true);
  original.settings.showUnavailable = true;
  const edited = setGroupName(original,group,'联动测试名称');
  assert.deepEqual(original.names,{});
  assert.deepEqual(edited.owned,{[group[0].id]:123});
  assert.deepEqual(edited.legacy,{[group[1].id]:true});
  const result = search(indexItems(items),'联动测试名称',edited);
  assert.deepEqual(result.items,group.filter(i=>i!==group[1]));
  assert.equal(result.hidden,1);
  assert.deepEqual(setGroupName(edited,group,undefined),original);
});

test('导入合并和替换均按单个 id 写入名称，不扩散',()=>{
  const imported = defaults();
  imported.names[group[0].id] = '只改一个';
  for (const mode of ['merge','replace']) {
    const {next} = applyImport(defaults(),imported,mode);
    assert.deepEqual(next.names,{[group[0].id]:'只改一个'});
    assert.deepEqual(setGroupName(next,group,undefined).names,{});
  }
});

test('内存校订只覆盖指定 id，保留拼音，未知 id 不计入统计',()=>{
  const [a,b] = group;
  const output = applyOverrides(group,{
    names:{[a.id]:'校订名',missing:'不存在'},legacy:[b.id,'unknown']
  });
  assert.deepEqual(output.unknown,['missing','unknown']);
  assert.equal(output.nameCount,1);
  assert.equal(output.legacyCount,1);
  assert.deepEqual(output.items[0],{...a,zh:'校订名',zh_src:'override'});
  assert.deepEqual(output.items[1],{...b,legacy:true});
  assert.deepEqual(output.items.slice(2),group.slice(2));
  const state = defaults();
  state.settings.showUnavailable = true;
  assert.deepEqual(search(indexItems(output.items),'校订名',state).items,[output.items[0]]);
});

test('本地布尔值优先，回到数据默认值时移除本地键',()=>{
  for (const base of [true,false]) {
    const item = {id:'a',legacy:base};
    assert.equal(isLegacy(defaults(),item),base);
    for (const local of [false,true]) {
      const input = {...defaults(),legacy:{a:local}};
      const state = parseState(JSON.stringify(input));
      assert.equal(isLegacy(state,item),local);
      assert.deepEqual(setLegacy(state,item,base).legacy,{});
      assert.deepEqual(setLegacy(state,item,!base).legacy,{a:!base});
      for (const mode of ['merge','replace']) {
        const previous = {...defaults(),legacy:{a:!local}};
        assert.equal(applyImport(previous,state,mode).next.legacy.a,local);
      }
    }
  }
  assert.throws(()=>parseState(JSON.stringify({...defaults(),legacy:{a:0}})),/legacy/);
});

test('默认旧物品隐藏、提示、进度排除及本地取消后刷新',()=>{
  const [item] = applyOverrides([group[1]],{legacy:[group[1].id]}).items;
  const index = indexItems([item]);
  const state = setOwned(defaults(),item,7);
  assert.deepEqual(search(index,item.en,state),{items:[],hidden:1,hiddenUnavailable:0,hiddenGone:0});
  assert.deepEqual(statistics([item],state).all,{owned:0,total:0});
  state.settings.showLegacy = true;
  assert.deepEqual(search(index,item.en,state).items,[item]);
  const restored = setLegacy(state,item,false);
  assert.equal(restored.legacy[item.id],false);
  restored.settings.showLegacy = false;
  const refreshed = parseState(JSON.stringify(restored));
  assert.deepEqual(search(index,item.en,refreshed).items,[item]);
  assert.deepEqual(statistics([item],refreshed).all,{owned:1,total:1});
  assert.deepEqual(setLegacy(refreshed,item,true).legacy,{});
});
