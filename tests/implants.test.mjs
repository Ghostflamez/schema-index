import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { implantStats } from '../web/src/config.js';
import { applyOverrides } from '../tools/overrides.mjs';
import { defaults, setImplant, normalizeState, load, key, makeExport, parseState, applyImport } from '../web/src/store.js';
import { liveData } from './catalog-fixture.mjs';
import { installDOM } from './mock-dom.mjs';

const read = file => JSON.parse(readFileSync(new URL('../web/data/'+file,import.meta.url)));
const source = read('implant-stats.json');
const overrides = read('overrides.json').implants ?? {};
const lookup = new Map(liveData.items.map(i=>[i.id,i]));
const pinata = lookup.get('implant-head-pinata-enhanced');
const splash = lookup.get('implant-torso-splash-guard-superior');
// v2.5.1 起 Clean Slate 已由解包数据补齐，待核对示例改用仍为 MarathonDB 来源的 Dr. Killjoy。
const clean = lookup.get('implant-torso-dr-killjoy-superior');
const weapon = liveData.items.find(i=>i.cat==='weapon');
const missing = liveData.items.find(i=>i.cat==='implant' && !i.stats_src);

test('生成数据逐条匹配来源及校订，只有待核对时输出 stats_verify，其他类别无属性字段',()=>{
  assert.equal(Object.keys(source).length,332);
  assert.equal(Object.values(source).filter(i=>i.src==='unpack').length,329);
  assert.equal(Object.values(source).filter(i=>i.src==='mdb' && i.verify).length,3);
  assert.ok(Object.values(source).every(i=>i.stats.length > 0));
  for (const [id,item] of lookup) {
    const row = source[id], patch = overrides[id];
    if (item.cat!=='implant') {
      for (const field of ['stats','stats_src','stats_verify']) assert.ok(!Object.hasOwn(item,field),id);
      continue;
    }
    assert.deepEqual(item.stats,patch?.stats ?? row?.stats,id);
    assert.equal(item.stats_src,patch ? 'override' : row?.src,id);
    if (patch?.eff_zh!==undefined) assert.equal(item.eff_zh,patch.eff_zh);
    if (row?.verify && !patch) assert.equal(item.stats_verify,true,id);
    else assert.ok(!Object.hasOwn(item,'stats_verify'),id);
  }
});

test('内存校订可独立覆盖效果或属性，沿用其他字段，清除待核对并报告未知 id',()=>{
  const base = [{id:'a',cat:'implant',eff_zh:'原文'},{id:'b',cat:'implant',eff_zh:'原文'},weapon];
  const old = {src:'mdb',verify:true,stats:[['hardware',10]]};
  const stats = [['agility',-8]];
  const {items,unknown} = applyOverrides(base,{implants:{
    a:{eff_zh:'新文'},b:{stats},absent:{stats},[weapon.id]:{stats}
  }},{a:old,b:old});
  assert.deepEqual(items[0],{...base[0],eff_zh:'新文',stats:old.stats,stats_src:'override'});
  assert.deepEqual(items[1],{...base[1],stats,stats_src:'override'});
  assert.deepEqual(items[2],weapon);
  assert.deepEqual(unknown,['absent']);
  assert.equal(base[0].eff_zh,'原文');
});

async function renderer(t) {
  installDOM(t);
  const {detail} = await import('../web/src/ui/catalog.js');
  return (item,state=defaults())=>{
    const root = document.createElement('div');
    detail(root,item,state,{members:i=>[i]});
    return root;
  };
}

test('参考卡片：皮纳塔及溅射防护的色带、属性顺序、增量条、敏捷高亮与英文效果',async t=>{
  const render = await renderer(t);
  for (const [item,name,band,rows,widths] of [
    [pinata,'皮纳塔','强化头部植入物',['耐热性+5','敏捷+10','掠夺速度+10','坠落抗性+10'],[5,10,10,10]],
    [splash,'溅射防护','卓越躯干植入物',['近战伤害+10','硬件+35','防火墙+35'],[10,35,35]]
  ]) {
    const root = render(item);
    const card = root.querySelector('.implant-card');
    assert.equal(card.querySelector('.implant-band').text,band);
    assert.ok(card.querySelector('.category-icon'));
    assert.equal(card.querySelector('.implant-title').text,name);
    assert.equal(card.querySelector('.implant-effect').text,item.eff_zh);
    assert.deepEqual(card.querySelectorAll('.implant-line').map(r=>r.text),rows);
    assert.deepEqual(card.querySelectorAll('.implant-fill').map(r=>r.style.width),widths.map(v=>v+'%'));
    assert.equal(root.querySelector('.implant-edit').text,'编辑属性');
    assert.equal(root.querySelector('.effect').text,item.eff_en);
    assert.doesNotMatch(root.text,/物品效果|待核对/);
  }
  assert.equal(render(splash).querySelector('.implant-keyword').text,'敏捷');
});

test('护盾负值、无数据、空属性来源、待核对、自定义与非植入物原效果区',async t=>{
  const render = await renderer(t);
  const shield = liveData.items.find(i=>i.sub==='Shield');
  const root = render(shield);
  assert.match(root.querySelector('.implant-band').text,/护盾植入物/);
  assert.equal(root.querySelector('.negative').querySelector('.implant-delta').text,'-5');
  assert.equal(root.querySelector('.implant-fill').style.width,'5%');
  for (const item of [missing,{...clean,stats:[]}]) {
    const empty = render(item);
    assert.equal(empty.querySelector('.implant-empty').text,'暂无属性数据');
    assert.equal(empty.querySelector('.implant-edit').text,'添加属性');
  }
  assert.match(render(clean).text,/数值来自第 2 赛季旧数据（MarathonDB，2026-08），待核对/);
  const effect = '<b>敏捷</b>、敏捷和标记持续时间';
  const custom = render(clean,setImplant(defaults(),clean,{eff_zh:effect}));
  assert.equal(custom.querySelector('.implant-custom').text,'自定义');
  assert.ok(!custom.querySelector('.implant-verify'));
  assert.equal(custom.querySelector('.implant-effect').text,effect);
  assert.deepEqual(custom.querySelectorAll('.implant-keyword').map(n=>n.text),['敏捷','敏捷','标记持续时间']);
  const original = render({...weapon,eff_zh:'原有效果'});
  assert.match(original.text,/物品效果原有效果/);
  assert.ok(!original.querySelector('.implant-card') && !original.querySelector('.implant-edit'));
});

test('同名组只写当前 id，属性按配置顺序存储，保存同值或恢复默认移除覆盖',()=>{
  const initial = defaults();
  const changed = setImplant(initial,pinata,{eff_zh:pinata.eff_zh,stats:[['hardware',-100],['agility',100]]});
  assert.deepEqual(changed.implants,{[pinata.id]:{stats:[['agility',100],['hardware',-100]]}});
  assert.deepEqual(initial.implants,{});
  assert.deepEqual(setImplant(changed,pinata,undefined),initial);
  assert.deepEqual(setImplant(changed,pinata,{stats:[...pinata.stats].reverse(),eff_zh:pinata.eff_zh}),initial);
  assert.deepEqual(setImplant(initial,pinata,{stats:[],eff_zh:''}).implants[pinata.id],{stats:[],eff_zh:''});
  assert.equal(setImplant(changed,weapon,{stats:[]}),changed);
});

test('加载与导入清理未知 id、非植入物、同值字段及空记录，写回一次',()=>{
  const input = defaults();
  input.implants = {
    unknown:{stats:[]}, [weapon.id]:{eff_zh:'无效'}, [pinata.id]:{stats:pinata.stats},
    [splash.id]:{eff_zh:splash.eff_zh,stats:[['agility',0]]}, [clean.id]:{}
  };
  const expected = {[splash.id]:{stats:[['agility',0]]}};
  let raw = JSON.stringify(input), writes = 0;
  const db = {getItem:()=>raw,setItem(k,v){assert.equal(k,key);raw=v;writes++;}};
  for (let i=0;i<2;i++) assert.deepEqual(load(()=>db,undefined,lookup).state.implants,expected);
  assert.equal(writes,1);
  assert.deepEqual(JSON.parse(raw).implants,expected);
  assert.deepEqual(applyImport(defaults(),input,'replace',lookup).next.implants,expected);
  assert.ok(input.implants.unknown);
});

test('植入物修改导出导入往返、合并字段冲突、兼容无 implants 的旧文件',()=>{
  const state = setImplant(defaults(),clean,{stats:[['hardware',33]],eff_zh:'第一行\n第二行'});
  const parsed = parseState(makeExport(state,'test').json);
  for (const mode of ['merge','replace']) assert.deepEqual(applyImport(defaults(),parsed,mode,lookup).next,state);
  assert.equal(applyImport(state,parsed,'merge',lookup).overwritten,0);
  const incoming = defaults();
  incoming.implants[clean.id] = {eff_zh:'导入文字'};
  const merged = applyImport(state,incoming,'merge',lookup).next;
  assert.deepEqual(merged.implants[clean.id],{stats:[['hardware',33]],eff_zh:'导入文字'});
  assert.equal(normalizeState(merged,lookup),merged);
  delete incoming.implants;
  assert.deepEqual(parseState(JSON.stringify(incoming)),defaults());
  assert.deepEqual(applyImport(state,incoming,'merge',lookup).next,state);
  assert.deepEqual(applyImport(state,incoming,'replace',lookup).next,defaults());
});

test('拒绝非法属性名、重复、越界、非整数、超过六行和错误字段类型',()=>{
  const seven = Object.keys(implantStats).slice(0,7).map(k=>[k,1]);
  const invalid = [null,[],{eff_zh:3},{stats:null},{stats:seven},{stats:[['agility',2],['agility',3]]},
    {stats:[['invalid',1]]},{stats:[['agility']]},{stats:[['agility',1,2]]},
    ...[-101,101,1.5,'2',null].map(v=>({stats:[['agility',v]]}))];
  for (const value of invalid) {
    const raw = JSON.stringify({...defaults(),implants:{[clean.id]:value}});
    assert.throws(()=>parseState(raw));
  }
});
