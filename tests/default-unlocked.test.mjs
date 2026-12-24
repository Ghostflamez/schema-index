import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { code, isDefault } from '../src/config.js';
import { indexItems, search, statistics, readFilters } from '../src/search.js';
import { defaults, enterTarget, setOwned, load, parseState, applyImport, change } from '../src/store.js';

const read = name => JSON.parse(readFileSync(new URL('../data/' + name,import.meta.url)));
const { items } = read('app-data.json');
const index = indexItems(items);
const weapons = items.filter(isDefault);
const defaultIds = new Set(weapons.map(item => item.id));
const find = (text,state = defaults(),filters) => search(index,text,state,readFilters(filters)).items;

test('武器分组先列 25 个方案，再列按英文名排序的 7 把默认武器', () => {
  const source = read('default-unlocked.json').sort((a,b) => a.name_en.localeCompare(b.name_en,'en'));
  assert.equal(weapons.length,7);
  assert.deepEqual(weapons.map(w => w.id),source.map(w => w.id));
  for (const list of [items,find('')]) {
    assert.ok(list.slice(0,25).every(i => i.cat === 'weapon' && !isDefault(i)));
    assert.deepEqual(list.slice(25,32),weapons);
    assert.ok(list.slice(32).every(i => i.cat !== 'weapon'));
  }
  weapons.forEach((item,i) => {
    assert.equal(item.type_zh,source[i].type_zh);
    assert.equal(item.rar,'');
    assert.ok(item.py && item.pyi);
    assert.equal(code(item.no,item.tier),'DEF-0' + (i+1));
    for (const q of ['def-' + (i+1),'DEF-0' + (i+1)]) assert.deepEqual(find(q),[item],q);
    assert.deepEqual(find('SCH-' + (i+1)),[items[i]]);
  });
});

test('V17 的英文、中文、首字母和 DEF 编号唯一命中', () => {
  for (const q of ['V17','火焰','hyfsq','DEF-06']) {
    assert.deepEqual(find(q).map(i=>i.en),['V17 Flamethrower'],q);
  }
  assert.deepEqual(find('DEF-07').map(i=>i.en),['V22 Volt Thrower']);
});

test('默认武器只在全部状态中显示，所有进度均排除它们', () => {
  const state = defaults();
  state.owned[items[0].id] = 1;
  const baseline = statistics(items.filter(i=>!isDefault(i)),state);
  for (const item of weapons) state.owned[item.id] = 2;
  const stats = statistics(items,state);
  assert.deepEqual(stats,baseline);
  assert.deepEqual(stats.all,{owned:1,total:899});
  assert.deepEqual(stats.cat.weapon,{owned:1,total:25});
  assert.deepEqual(find('',state,{tier:['default']}),weapons);
  for (const status of ['owned','missing']) {
    assert.equal(find('',state,{status}).some(isDefault),false);
    assert.deepEqual(find('',state,{status,tier:['default']}),[]);
  }
  assert.equal(find('',state,{cat:['weapon']}).length,32);
});

test('读取及导入时忽略默认武器 owned，保留未知 ID、改名和旧物品标记', () => {
  const item = weapons[0];
  const state = defaults();
  state.owned = { [item.id]:123, [weapons[1].id]:true, removed:456 };
  state.names[item.id] = '备用别名';
  state.legacy[item.id] = true;
  const raw = JSON.stringify(state);
  const restored = load(()=>({getItem:()=>raw}),defaultIds);
  assert.equal(restored.warning,undefined);
  assert.deepEqual(restored.state.owned,{removed:456});
  const imported = parseState(raw,defaultIds);
  for (const mode of ['merge','replace']) {
    const {next} = applyImport(defaults(),imported,mode);
    assert.deepEqual(next,restored.state);
    assert.deepEqual(find('备用别名',next),[]);
    assert.equal(search(index,'备用别名',next).hidden,1);
    assert.deepEqual(find('备用别名',change(next,'legacy',item.id,undefined)),[item]);
  }
  assert.equal(state.owned[item.id],123);
});

test('所有默认武器禁用 Enter 和拥有切换，方案仍可标记', () => {
  const state = defaults();
  for (const weapon of weapons) {
    assert.equal(enterTarget([weapon],state),null);
    assert.equal(setOwned(state,weapon,123),state);
    assert.equal(setOwned(state,weapon,undefined),state);
  }
  assert.deepEqual(state,defaults());
  const schema = items[0];
  assert.equal(enterTarget([],state),null);
  assert.equal(enterTarget([schema,weapons[0]],state),null);
  assert.equal(enterTarget([schema],state),schema);
  assert.equal(enterTarget([schema],setOwned(state,schema,123)),null);
});

test('模拟 DOM 验证默认武器的行、快速确认卡与详情操作', async t => {
  // 只模拟这些组件需要的节点接口，避免引入浏览器或第三方 DOM 包。
  function node(tag) {
    const el = {
      tag, children:[], dataset:{}, className:'', textContent:'', style:{setProperty(){}},
      append(...children) { this.children.push(...children); },
      prepend(child) { this.children.unshift(child); },
      replaceChildren(...children) { this.children = children; },
      setAttribute(key,value) { this[key] = value; },
      addEventListener(event,handler) { this[event] = handler; },
      contains() { return false; },
      querySelector() { return null; },
      get text() { return this.textContent + this.children.map(c=>c.text).join(''); },
      get nodes() { return [this,...this.children.flatMap(c=>c.nodes)]; }
    };
    el.classList = {
      add(cls) { el.className += ' ' + cls; },
      toggle(cls,value) { if (value) this.add(cls); }
    };
    return el;
  }
  globalThis.document = { createElement:node, createElementNS:(_,tag)=>node(tag) };
  globalThis.window = {scrollY:0};
  globalThis.cancelAnimationFrame = () => {};
  t.after(() => {
    delete globalThis.document;
    delete globalThis.window;
    delete globalThis.cancelAnimationFrame;
  });
  const {renderResults,detail} = await import('../src/ui/catalog.js');
  const state = defaults();
  const stats = statistics(items,state);
  for (const weapon of weapons) {
    state.owned[weapon.id] = 123; // 即使传入未清洗的旧记录，界面也不能呈现已拥有。
    const root = node('div');
    const actions = {stats:()=>stats,state:()=>state,selected:()=>null};
    const number = code(weapon.no,weapon.tier);
    renderResults(root,{items:[weapon],hidden:0},state,number,stats,actions,readFilters());
    const [card,group] = root.children;
    assert.match(card.text,/DEFAULT默认解锁 · 无需方案/);
    assert.ok(card.text.includes(number) && group.text.includes(number));
    assert.equal(group.nodes.find(n=>n.className==='default-label')?.tag,'span');
    assert.ok(!root.nodes.some(n=>n.className.split(' ').includes('owned')));
    assert.deepEqual(root.nodes.filter(n=>n.tag==='button').map(n=>n.className),['open','open']);
    detail(root,weapon,state,actions);
    assert.match(root.text,/该武器默认可在军械库购买，没有方案/);
    assert.doesNotMatch(root.text,/中英对齐存疑/);
    assert.deepEqual(root.nodes.filter(n=>n.tag==='button').map(n=>n.text),['标记为旧物品','编辑中文名']);
  }
});
