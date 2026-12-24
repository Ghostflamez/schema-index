import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { applyOverrides } from '../tools/overrides.mjs';
import { installDOM, Element } from './mock-dom.mjs';
import { buildNameGroups } from '../src/data.js';
import { key } from '../src/store.js';

const data = JSON.parse(readFileSync(new URL('../data/app-data.json',import.meta.url)));
const group = buildNameGroups(data.items).get('implant-leg-adrenal-converter-standard');
const corrected = data.items.find(i=>!i.zh);

async function start(t,wide) {
  const flush = installDOM(t);
  const $ = selector => document.querySelector(selector);
  const html = readFileSync(new URL('../index.html',import.meta.url),'utf8');
  for (const [,tag,id] of html.matchAll(/<(\w+) [^>]*?id="([^"]+)"/g)) {
    const node = new Element(tag);
    node.id = id;
    document.body.append(node);
  }
  const barcode = new Element('div');
  barcode.className = 'barcode';
  document.body.append(barcode,new Element('kbd'));
  const local = new Map(), session = new Map();
  const storage = map => ({getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)});
  Object.assign(globalThis,{
    matchMedia:query=>({matches:query.includes('reduce') || (wide && query.includes('1200px')),addEventListener(){}}),
    ResizeObserver:class { observe(){} },
    Option:class extends Element { constructor(){super('option');} },
    localStorage:storage(local), sessionStorage:storage(session)
  });
  t.after(()=>{
    for (const k of ['matchMedia','ResizeObserver','Option','localStorage','sessionStorage']) delete globalThis[k];
  });
  const {items} = applyOverrides(data.items,{names:{[corrected.id]:'人工名称'},legacy:[corrected.id]});
  t.mock.method(globalThis,'fetch',async()=>({ok:true,json:async()=>({...data,items})}));
  t.mock.method(globalThis,'setTimeout',()=>0);
  // 重新创建入口及控件，保留两个存储区，模拟同一标签页刷新。
  let revision = 0;
  async function reload() {
    $('#filters').replaceChildren();
    $('#preview').replaceChildren();
    $('#query').value = '';
    await import('../src/main.js?test=' + encodeURIComponent(t.name) + '&load=' + (++revision));
    flush();
  }
  await reload();
  const row = item => $('#results').querySelector('[data-id="' + item.id + '"]');
  const dialog = () => document.querySelectorAll('dialog[open]').at(-1);
  const click = (root,label) => root.querySelectorAll('button').find(b=>b.text===label).click();
  const search = text => { $('#query').value=text; $('#query').oninput(); flush(); };
  const details = () => wide ? $('#preview') : dialog();
  const close = () => (dialog() || $('#preview')).querySelector('.icon-btn').click();
  return { $, row, click, dialog, search, details, close, flush, reload, saved:()=>JSON.parse(local.get(key)) };
}

for (const wide of [false,true]) {
  test('模拟 DOM '+(wide?'桌面侧栏':'移动抽屉')+'：中部改名、跳转、恢复、切换拥有与旧标记保持位置和焦点',async t=>{
    const { $, row, click, dialog, search, details, close, flush, saved } = await start(t,wide);
    const page = document.scrollingElement;
    const top = 28400;
    page.scrollTop = top;
    const trigger = row(group[2]).querySelector('.open');
    trigger.click();
    click(details(),'编辑中文名');
    assert.match(dialog().text,/将同步修改 5 个同名物品（标准 \/ 强化 \/ 豪华 \/ 卓越 \/ 尊享）/);
    dialog().querySelector('input').value = '同步测试名';
    click(dialog(),'保存');
    assert.equal(page.scrollTop,top);
    for (const member of group) assert.ok(row(member).text.includes('同步测试名'));
    assert.ok(details().querySelector('.detail-title').text.includes('同步测试名'));
    close();
    assert.equal(page.scrollTop,top);
    assert.ok(document.activeElement === trigger);
    trigger.click();
    const links = details().querySelectorAll('.variant');
    assert.equal(links.length,4);
    assert.equal(links[0].text,'标准未拥有');
    links[0].click();
    assert.ok(details().text.includes('SCH-0406'));
    click(details(),'标记为已拥有');
    assert.deepEqual(Object.keys(saved().owned),[group[0].id]);
    assert.equal(page.scrollTop,top);
    click(details(),'编辑中文名');
    click(dialog(),'恢复默认');
    assert.deepEqual(saved().names,{});
    for (const member of group) assert.ok(row(member).text.includes(member.zh));
    click(details(),'标记为旧物品');
    flush();
    assert.equal(page.scrollTop,top);
    assert.deepEqual(saved().legacy,{[group[0].id]:true});
    assert.ok(!row(group[0]));
    click(details(),'取消旧物品标记');
    flush();
    close();
    assert.equal(page.scrollTop,top);
    assert.ok(document.activeElement === row(group[2]).querySelector('.open'));

    // 保留筛选和搜索，当前行退出结果集时聚焦相邻行。
    search('a');
    $('#filters').querySelector('[data-value="missing"]').click();
    flush();
    const rows = $('#results').querySelectorAll('li');
    const index = Math.floor(rows.length/2);
    page.scrollTop = index*65;
    rows[index].querySelector('.open').click();
    click(details(),'标记为已拥有');
    flush();
    close();
    assert.equal(page.scrollTop,index*65);
    assert.equal($('#query').value,'a');
    assert.equal($('#filters').querySelector('[data-value="missing"]')['aria-pressed'],'true');
    assert.equal(document.activeElement.closest('li').dataset.id,rows[index+1].dataset.id);
  });
}

test('模拟 DOM：校订名无标签、默认旧物品可取消、重新标记删除本地键',async t=>{
  const { $,click,dialog,details,search,close,reload,saved } = await start(t,true);
  assert.equal($('#count').text,'0/898');
  search('人工名称');
  assert.match($('#results').text,/另有 1 个旧物品匹配/);
  $('#settings').click();
  click(dialog(),'显示旧物品');
  close();
  const list = $('#results');
  assert.match(list.text,/人工名称/);
  assert.doesNotMatch(list.text,/无译名|自定义/);
  list.querySelector('li .open').click();
  click(details(),'取消旧物品标记');
  assert.equal(saved().legacy[corrected.id],false);
  assert.equal($('#count').text,'0/899');
  assert.ok(!list.querySelector('.badge'));
  $('#settings').click();
  click(dialog(),'显示旧物品');
  close();
  await reload();
  search('人工名称');
  assert.equal(saved().legacy[corrected.id],false);
  assert.equal($('#count').text,'0/899');
  assert.equal(list.querySelectorAll('li').length,1);
  assert.doesNotMatch(list.text,/无译名|自定义|旧物品匹配/);
  click(details(),'标记为旧物品');
  assert.deepEqual(saved().legacy,{});
});
