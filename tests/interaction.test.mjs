import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { applyOverrides } from '../tools/overrides.mjs';
import { installDOM, Element } from './mock-dom.mjs';
import { buildNameGroups } from '../web/src/data.js';
import { defaults, key } from '../web/src/store.js';
import { categories, categoryIcons, rarities } from '../web/src/config.js';
import {baseItems, liveData as data} from './catalog-fixture.mjs';
import {png} from './png.mjs';
import {recognitionDB,settle} from './mock-recognition-db.mjs';
import {scrollRestorer} from '../web/src/updates.js';
import {feature,quantize} from '../web/src/recognize/match.js';
import {crop,sections} from '../web/src/recognize/grid.js';
import {model} from '../web/src/recognize/model.js';
import {setLang,onLangChange} from '../web/src/i18n.js';
import {setTimeout as delay} from 'node:timers/promises';

const group = buildNameGroups(baseItems).get('implant-leg-adrenal-converter-standard');
const corrected = baseItems.find(i=>!i.zh && i.sch==='schema');

async function start(t,wide,live = false,localServer,browser) {
  const flush = installDOM(t);
  if(browser) window.addEventListener=browser.addEventListener.bind(browser);
  t.mock.getter(navigator,'languages',()=>browser?.languages ?? ['zh-CN']);
  t.after(()=>setLang('zh'));
  const $ = selector => document.querySelector(selector);
  const html = readFileSync(new URL('../web/index.html',import.meta.url),'utf8');
  for (const [,tag,id] of html.matchAll(/<(\w+) [^>]*?id="([^"]+)"/g)) {
    const node = new Element(tag);
    node.id = id;
    document.body.append(node);
  }
  for(const [,view] of html.matchAll(/data-view="([^"]+)"/g)) {
    const control=new Element('button');
    control.dataset.view=view;
    $('#views').append(control);
  }
  const barcode = new Element('div');
  barcode.className = 'barcode';
  document.body.append(barcode,new Element('kbd'));
  const local = new Map(), session = new Map();
  const storage = map => ({get length(){return map.size;},key:i=>[...map.keys()][i],
    getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)});
  Object.assign(globalThis,{
    matchMedia:query=>({matches:query.includes('reduce') || (wide && query.includes('min-width')),addEventListener(){}}),
    ResizeObserver:class { observe(){} },
    Option:class extends Element { constructor(){super('option');} },
    localStorage:storage(local), sessionStorage:storage(session)
  });
  t.after(()=>{
    for (const k of ['matchMedia','ResizeObserver','Option','localStorage','sessionStorage']) delete globalThis[k];
  });
  const {items} = applyOverrides(baseItems,{names:{[corrected.id]:'人工名称'},legacy:[corrected.id]});
  if (localServer) {
    window.addEventListener=()=>{};
    local.set('schema-index:notice','1');
    t.mock.method(globalThis,'setInterval',()=>0);
    t.mock.method(model,'start',()=>{});
  }
  const request=globalThis.fetch;
  t.mock.method(globalThis,'fetch',async(url,opts)=>{
    if (String(url).endsWith('/data/review.json')) return {ok:true,json:async()=>JSON.parse(readFileSync(url))};
    if(localServer && String(url).startsWith('/api/v1/')) {
      localServer.requests.push({url,...opts});
      return request(localServer.base+url,opts);
    }
    if(localServer && String(url).startsWith('http://127.0.0.1:')) return request(url,opts);
    return {ok:true,json:async()=>live ? data : {...data,items}};
  });
  const timeout=globalThis.setTimeout;
  if (!browser?.useClock) t.mock.method(globalThis,'setTimeout',(fn,ms,...args)=>localServer && ms!==6000?timeout(fn,ms,...args):0);
  // 重新创建入口及控件，保留两个存储区，模拟同一标签页刷新。
  let revision = 0;
  async function reload() {
    $('#filters').replaceChildren();
    $('#preview').replaceChildren();
    $('#query').value = '';
    await import('../web/src/main.js?test=' + encodeURIComponent(t.name) + '&load=' + (++revision));
    flush();
  }
  await reload();
  const row = item => $('#results').querySelector('[data-id="' + item.id + '"]');
  const dialog = () => document.querySelectorAll('dialog[open]').at(-1);
  const click = (root,label) => root.querySelectorAll('button').find(b=>b.text===label).click();
  const search = text => { $('#query').value=text; $('#query').oninput(); flush(); };
  const details = () => wide ? $('#preview') : dialog();
  const close = () => (dialog() || $('#preview')).querySelector('.icon-btn').click();
  return { $, row, click, dialog, search, details, close, flush, reload, saved:()=>JSON.parse(local.get(key) ?? 'null') };
}

test('启动时恢复 v2.6.2 误判备份，恢复提示随中英文切换',async t=>{
  const {$,reload,saved}=await start(t,false,true);
  const old=defaults();
  delete old.settings.lang;
  old.owned[corrected.id]=123;
  localStorage.setItem(key,JSON.stringify(defaults()));
  localStorage.setItem(key+':corrupt-123',JSON.stringify(old));
  await reload();
  assert.equal(saved().settings.lang,'auto');
  assert.deepEqual(saved().owned,old.owned);
  assert.equal($('#warning').hidden,false);
  assert.match($('#warning').text,/自动恢复/);
  $('#language').querySelector('.lang-flip').click();
  assert.match($('#warning').text,/automatically restored from backup/);
  assert.deepEqual(saved().owned,old.owned);
});

const availabilitySetting = '显示无方案和暂不可获取的物品';

test('模拟 DOM · 识别结果和待确认搜索随语言变化，保留改选和查询',async t=>{
  const {$,dialog,click}=await start(t,false,true);
  const {showResults}=await import('../web/src/ui/recognition.js');
  const {defaults}=await import('../web/src/store.js');
  const item=data.items.find(i=>i.zh==='独行侠');
  const state=defaults();
  state.names[item.id]='自定义名称';
  const row={cell:{thumb:new Element('canvas'),rar:item.rar},item,rar:item.rar,
    scope:'weapon',high:true,learned:true,source:'auto',checked:true,choice:0,choices:[{variants:[item]}]};
  $('#recognize').click();
  const scan=dialog().querySelector('.scan');
  scan.replaceChildren();
  showResults(scan,[{rows:[row],cells:[row.cell],scope:'weapon'}],state,()=>{},()=>{},()=>[[item]]);
  assert.match(scan.text,/自定义名称/);
  dialog().querySelector('.lang-flip').click();
  assert.match(scan.querySelector('.scan-result').text,/MaverickStandard · Weapons/);
  assert.match(scan.text,/Local templates for 1 cell/);
  assert.doesNotMatch(scan.text,/\p{Script=Han}/u);
  click(scan,'Report Error');
  const input=scan.querySelector('.pending-search input');
  input.value='duxingxia';
  input.oninput();
  assert.match(scan.querySelector('.pending-option').text,/MaverickStandard · Weapons/);
  dialog().querySelector('.lang-flip').click();
  assert.equal(scan.querySelector('.pending-search input').value,'duxingxia');
  assert.match(scan.text,/自定义名称/);
  assert.equal(row.pending,true);
});

test('模拟 DOM · 自定义中文名仅在详情显示，校对依据、已拥有与撤销提示使用英文',async t=>{
  const {$,dialog,click,details,search,flush,saved}=await start(t,true,true);
  search('Maverick');
  click(details(),'编辑中文名');
  const field=dialog().querySelector('input');
  field.value='自定义名称';
  dialog().querySelector('.lang-flip').click();
  assert.equal(field.value,'自定义名称');
  click(dialog(),'Save');
  search('自定义名称');
  assert.doesNotMatch($('#results').text,/\p{Script=Han}/u);
  assert.match(details().querySelector('.english').text,/自定义名称中文原文 \/ Chinese only/);
  click(details(),'Mark as Owned');
  assert.match($('.toast').title,/Maverick · Owned/);
  $('#language').querySelector('.lang-flip').click();
  assert.match($('.toast').title,/已标记「自定义名称」/);
  $('#language').querySelector('.lang-flip').click();
  click($('.toast'),'Undo');
  search('V17 Flamethrower');
  assert.equal(details().querySelector('.type-category').text,'Weapons · Flamethrower');
  search('V75 SCAR');
  $('.reveal-unavailable').click();
  flush();
  await settle();
  assert.equal(details().querySelector('.schema-reason').text,'This schema is blocked by the game.');
  assert.doesNotMatch(details().querySelector('.review-basis ul').text,/\p{Script=Han}/u);
  click(details().querySelector('.review-section'),'Has Schema');
  assert.match($('.toast').title,/Review updated · /);
  assert.doesNotMatch($('.toast').text,/\p{Script=Han}/u);
  click($('.toast'),'Undo');
  assert.deepEqual(saved().hasSchema,{});
});

for (const width of [320,390,1440]) for(const theme of ['dark','light']) {
  test('模拟 DOM · '+width+' '+theme+' · 中英切换保留筛选、焦点、详情与滚动',async t=>{
    const wide=width>=1200;
    const {$,row,details,dialog,search,flush,close,saved,click}=await start(t,wide,true);
    document.documentElement.clientWidth=width;
    $('#settings').click();
    const themeSelect=dialog().querySelectorAll('select').find(s=>s!==dialog().querySelector('.language-select'));
    themeSelect.value=theme;
    themeSelect.onchange();
    close();
    assert.equal(document.documentElement.dataset.theme,theme);
    const filter=$('#filters').querySelector('[data-value="weapon"]');
    filter.click();
    const item=data.items.find(i=>i.zh==='独行侠');
    search(item.zh);
    assert.equal(row(item).querySelector('.name').text,item.zh);
    const control=root=>root.querySelector(wide?'.lang-choice':'.lang-flip');
    assert.equal($('#language')['role'],'group');
    assert.equal($('#language')['aria-label'],'界面语言 / Language');
    assert.equal($('#language').querySelector('.lang-flip')['aria-label'],'Switch to English');
    const choices=$('#language').querySelectorAll('.lang-choice');
    assert.deepEqual(choices.map(b=>b.lang),['zh-CN','en']);
    assert.equal(choices[0]['aria-pressed'],'true');
    row(item).querySelector('.open').click();
    const pane=wide?details():dialog().querySelector('.sheet-body');
    const active=pane.querySelector('[data-action="own"]');
    active.focus();
    pane.scrollTop=107;
    document.scrollingElement.scrollTop=700;
    (wide?choices[1]:control(dialog())).click();
    flush();
    assert.equal(document.documentElement.lang,'en');
    assert.equal(document.title,'SCHEMA//INDEX');
    assert.equal(document.documentElement.dataset.theme,theme);
    assert.equal(saved().settings.lang,'en');
    assert.equal(choices[1]['aria-pressed'],'true');
    assert.equal($('#language').querySelector('.lang-flip')['aria-label'],'切换到中文');
    assert.equal($('#query').placeholder,'Search schemas · name / pinyin / SCH-0004');
    assert.equal($('#query').value,item.zh);
    assert.equal(filter['aria-pressed'],'true');
    assert.match(filter.text,/Weapons/);
    assert.equal(document.scrollingElement.scrollTop,700);
    assert.equal(pane.scrollTop,107);
    assert.ok(document.activeElement===pane.querySelector('[data-action="own"]'));
    for(const view of [row(item),$('.quick')]) {
      assert.equal(view.querySelector('.name').text,item.en);
      assert.equal(view.querySelector('.name').querySelector('mark'),null);
      assert.equal(view.querySelector('.meta').querySelector('.rarity').text,item.rar);
      assert.equal(view.querySelector('.meta').querySelector('.category').text,'Weapons');
      assert.equal(view.querySelector('.meta').querySelector('.english'),null);
      assert.doesNotMatch(view.text,/\p{Script=Han}/u);
    }
    assert.ok(pane.querySelector('.detail-title').text.startsWith(item.en));
    assert.equal(pane.querySelector('.english').lang,'zh-CN');
    assert.equal(pane.querySelector('.english').text,item.zh);
    assert.equal(pane.querySelector('.effect').text,item.eff_en);
    const fold=pane.querySelector('.chinese-effect');
    assert.ok(!fold.open);
    assert.equal(fold.querySelector('.effect').text,item.eff_zh);
    click(pane,'Mark as Owned');
    assert.match($('.toast').text,/Owned.*Undo/);
    $('.toast button').click();
    assert.deepEqual(saved().owned,{});
    if(!wide) close();
    search('mave');
    assert.equal(row(item).querySelector('mark').text,'Mave');
    $('#query').focus();
    control($('#language')).click();
    assert.ok(document.activeElement===$('#query'));
    assert.equal($('#query').value,'mave');
    assert.equal(document.documentElement.lang,'zh-CN');
    assert.equal(row(item).querySelector('.name').text,item.zh);
  });
}

test('减少动效 · 设置立即生效、随刷新保留，可恢复跟随系统',async t=>{
  const {$,dialog,reload,saved}=await start(t,false,true);
  $('#settings').click();
  const motion=dialog().querySelector('.motion-select');
  assert.equal(motion.value,'system');
  motion.value='always';
  motion.onchange();
  assert.equal(saved().settings.reduceMotion,'always');
  assert.equal(document.documentElement.dataset.reduceMotion,'');
  dialog().querySelector('.lang-flip').click();
  assert.equal(dialog().querySelector('.lang-status').text,'Switched to English');
  assert.equal(motion.text,'Follow systemAlways');
  assert.equal(document.querySelector('.lx'),null);
  delete document.documentElement.dataset.reduceMotion;
  await reload();
  assert.equal(document.documentElement.dataset.reduceMotion,'');
  $('#settings').click();
  const restored=dialog().querySelector('.motion-select');
  assert.equal(restored.value,'always');
  restored.value='system';
  restored.onchange();
  assert.equal(document.documentElement.dataset.reduceMotion,undefined);
});

test('模拟 DOM · 设置、校对、统计与扫描弹窗就地切换，刷新记住语言',async t=>{
  const {$,dialog,search,click,close,reload,saved,flush}=await start(t,true,true);
  $('#settings').click();
  const language=dialog().querySelector('.language-select');
  assert.equal(language.value,'auto');
  language.value='en';
  language.onchange();
  assert.equal(dialog().querySelector('h2').text,'Settings');
  assert.equal($('#language').querySelectorAll('.lang-choice')[1]['aria-pressed'],'true');
  assert.match(dialog().text,/Screenshots are processed on this device/);
  click(dialog(),'Review List');
  await settle();
  const list=dialog().querySelector('.review-list');
  const query=list.querySelector('input');
  query.value='a';
  query.oninput();
  assert.doesNotMatch(list.querySelector('.review-row').text,/\p{Script=Han}/u);
  dialog().querySelector('.lang-flip').click();
  assert.equal(query.value,'a');
  assert.equal(dialog().querySelector('h2').text,'校对清单');
  assert.equal(language.value,'zh');
  close();
  dialog().querySelector('.lang-flip').click();
  assert.equal(saved().settings.lang,'en');
  close();
  await reload();
  assert.equal(document.documentElement.lang,'en');
  $('#stats').click();
  assert.match(dialog().text,/Weapon Mods/);
  dialog().querySelector('.lang-flip').click();
  assert.match(dialog().text,/模组/);
  close();
  $('#recognize').click();
  const input=dialog().querySelector('input');
  dialog().querySelector('.lang-flip').click();
  assert.ok(dialog().querySelector('input')===input);
  assert.match(dialog().text,/Choose Armory Screenshots/);
  close();
  $('#views').querySelector('[data-view="grid"]').click();
  search('foregrip');
  flush();
  assert.ok($('#results').matches('.grid'));
  assert.doesNotMatch($('#results').text,/\p{Script=Han}/u);
  assert.equal($('#results').querySelector('.subgroup-title').title,'Weapon Foregrip Mods');
});
function switchAvailability({$,click,dialog,close,flush}) {
  $('#settings').click();
  click(dialog(),availabilitySetting);
  close();
  flush();
}
async function startFull(t,wide,live) {
  const ui = await start(t,wide,live);
  switchAvailability(ui);
  return ui;
}

for(const wide of [true,false]) test('方案状态 · '+(wide?'桌面预览':'手机详情')+'、临时显示、持久筛选与零进度',async t=>{
  const ui=await start(t,wide,true);
  const {$,search,flush,click,close,details,dialog,saved,reload}=ui;
  const chip=value=>$('#filters').querySelector('[data-value="'+value+'"]');
  const bars=()=>$('#machine').querySelectorAll('rect').map(b=>[b.x,b.width]);
  const before=bars();
  assert.equal($('#count').text,'0/449');
  assert.equal($('.paper-total').text,'/ 449');
  assert.equal(chip('none'),null);
  search('明目张胆');
  assert.equal($('#results').querySelector('li'),null);
  assert.equal($('.reveal-unavailable').text,'另有 3 个无方案 / 暂不可获取物品匹配 · 显示');
  $('.reveal-unavailable').click();flush();
  assert.equal($('#results').querySelectorAll('.availability').length,3);
  assert.equal($('#results .availability').text,'无方案');
  search('V75 SCAR');
  assert.equal($('#results').querySelector('li'),null);
  switchAvailability(ui);
  assert.ok(saved().settings.showUnavailable);
  assert.equal($('.quick .availability').text,'暂不可获取');
  assert.equal($('#results li .availability').text,'暂不可获取');
  if(!wide) $('.quick .open').click();
  assert.equal(details().querySelector('.availability').text,'暂不可获取');
  assert.match(details().text,/方案已被游戏屏蔽.*依据：游戏数据 build 27320986/);
  click(details(),'标记为已拥有');flush();
  assert.match(details().text,/该物品当前无方案，拥有记录已保留，不计入进度/);
  if(!wide) close();
  assert.ok(saved().owned['weapon-v75-scar']);
  assert.equal($('#count').text,'0/449');
  assert.equal($('.paper-total').text,'/ 0');
  assert.equal($('#results .band-count').text,'已拥有 0/24');
  assert.deepEqual(bars(),before);
  assert.equal($('#machine [data-cat="weapon"]').title,'武器 · 已拥有 0/24');
  $('#stats').click();
  assert.match(dialog().text,/武器0\/24/);
  close();
  search('');
  chip('blocked').click();flush();
  assert.equal($('#results').querySelectorAll('li').length,2);
  assert.equal($('#results').querySelectorAll('.availability').length,2);
  chip('none').click();flush();
  assert.equal($('#results').querySelectorAll('li').length,442);
  await reload();
  assert.equal(chip('blocked')['aria-pressed'],'true');
  assert.equal(chip('none')['aria-pressed'],'true');
  switchAvailability(ui);
  assert.equal(chip('none'),null);
  assert.equal($('#results').querySelectorAll('li').length,456);
  assert.deepEqual(JSON.parse(sessionStorage.getItem('schema-index:filters')).sch,[]);
  assert.ok(saved().owned['weapon-v75-scar']);
});

for (const wide of [false,true]) test('手动校对 · '+(wide?'桌面':'手机')+'详情、依据、恢复建议、进度和撤销',async t=>{
  const ui=await start(t,wide,true);
  const {$,search,click,dialog,details,saved,flush,close}=ui;
  search('sch-440');
  assert.equal($('.reveal-gone').text,'另有 1 个游戏中不存在的物品匹配 · 显示');
  $('.reveal-unavailable').click();
  assert.ok(!$('.quick'));
  $('.reveal-gone').click();flush();
  assert.equal($('.quick .gone').text,'不存在');
  if(!wide) $('.quick .open').click();
  await settle();
  const section=()=>details().querySelector('.review-section');
  assert.match(section().text,/有证据不存在/);
  assert.match(section().text,/游戏中不存在/);
  assert.match(section().text,/用户实机确认.*文中链接/);
  const link=section().querySelector('a');
  assert.equal(link.target,'_blank');
  assert.equal(link.rel,'noopener noreferrer');
  assert.match(link.href,/^https:\/\//);
  section().querySelector('details').open=true;
  const panel=wide?details():details().querySelector('.sheet-body');
  panel.scrollTop=160;
  click(section(),'取消标记');
  assert.equal(saved().gone['implant-head-checkmate-enhanced'],false);
  assert.equal(section().querySelector('details').open,true);
  assert.equal(panel.scrollTop,160);
  assert.match(section().text,/手动/);
  click(section(),'恢复建议');
  assert.deepEqual(saved().gone,{});
  if(!wide) close();
  search('m77');
  if(!wide) $('.quick .open').click();
  click(section(),'标记为方案目前拿不到');flush();
  assert.equal($('#count').text,'0/448');
  assert.equal(details().querySelector('.availability').text,'暂不可获取');
  assert.match(section().text,/手动/);
  $('.toast button').click();flush();
  assert.equal($('#count').text,'0/449');
  assert.deepEqual(saved().unobtainable,{});
  if(!wide) close();
  search('sch-440');
  switchAvailability(ui);
  assert.ok(!$('.quick'));
  $('#settings').click();click(dialog(),'显示游戏中不存在的物品');close();flush();
  assert.equal(saved().settings.showGone,true);
  assert.equal($('.quick .gone').text,'不存在');
  search('sch-22');
  if(!wide) $('.quick .open').click();
  const source=section().querySelector('a');
  assert.match(source.text,/查看来源/);
  assert.equal(source.target,'_blank');
  assert.equal(source.rel,'noopener noreferrer');
});

test('校对清单 · 入口、范围、检索、快捷标记、嵌套详情与滚动保持',async t=>{
  const {$,click,dialog,close,saved}=await start(t,true,true);
  $('#settings').click();
  click(dialog(),'校对清单');
  await settle();
  const list=dialog().querySelector('.review-list');
  const rows=()=>list.querySelectorAll('.review-row');
  assert.equal(rows().length,463);
  assert.equal(list.querySelector('[data-group="unknown"]').text,'待确认 217');
  click(list,'建议不存在 20');
  assert.equal(rows().length,20);
  list.scrollTop=240;
  rows()[0].querySelector('.review-toggle').click();
  assert.equal(list.scrollTop,240);
  assert.equal(rows().length,19);
  assert.equal(list.querySelector('[data-group="manual"]').text,'已手动标记 1');
  $('.toast button').click();
  assert.equal(rows().length,20);
  click(list,'有方案');
  assert.equal(rows().length,449);
  const input=list.querySelector('input');
  input.value='m77';input.oninput();
  assert.equal(rows().length,1);
  rows()[0].querySelector('.review-open').click();
  assert.ok(dialog().querySelector('.review-section'));
  click(dialog(),'标记为方案目前拿不到');
  assert.equal(saved().unobtainable['weapon-m77-assault-rifle'],true);
  close();
  assert.equal(list.querySelector('[data-group="manual"]').text,'已手动标记 1');
  assert.equal(rows()[0].querySelector('.review-toggle').text,'取消标记');
  rows()[0].querySelector('.review-toggle').click();
  assert.equal($('#count').text,'0/449');
});

for(const wide of [true,false]) test('手动有方案 · '+(wide?'桌面':'手机')+'明目张胆计入进度、强化将杀互斥与整次撤销',async t=>{
  const {$,search,flush,click,details,close,saved,reload,row}=await start(t,wide,true);
  const plain=data.items.find(i=>i.id==='implant-head-in-plain-sight-deluxe');
  const missing=data.items.find(i=>i.no===440);
  const change=label=>{click(details().querySelector('.review-section'),label);flush();};
  const undo=()=>{
    assert.equal(document.querySelectorAll('.toast').length,1);
    $('.toast button').click();flush();
  };
  search('明目张胆');
  $('.reveal-unavailable').click();flush();
  row(plain).querySelector('.open').click();
  change('有方案');
  assert.equal($('#count').text,'0/450');
  assert.equal($('.paper-total').text,'/ 1');
  assert.equal(row(plain).querySelector('.availability').text,'有方案');
  assert.equal(row(plain).querySelector('.manual').text,'手动');
  assert.equal(details().querySelector('.schema-reason').text,plain.sch_reason);
  assert.match(details().text,/已手动改为有方案/);
  assert.deepEqual(saved().hasSchema,{[plain.id]:true});
  undo();
  assert.equal($('#count').text,'0/449');
  assert.deepEqual(saved().hasSchema,{});
  change('有方案');
  if(!wide) close();
  await reload();
  search('明目张胆');
  assert.equal($('#results').querySelectorAll('li').length,1);
  assert.equal($('.quick .availability').text,'有方案');
  assert.equal(saved().settings.showUnavailable,false);
  if(!wide) $('.quick .open').click();
  click(details(),'标记为已拥有');flush();
  assert.equal($('#count').text,'1/450');
  assert.doesNotMatch(details().text,/该物品当前无方案，拥有记录已保留/);
  change('标记为方案目前拿不到');
  assert.equal($('#count').text,'0/449');
  assert.equal(saved().unobtainable[plain.id],true);
  change('游戏中不存在');
  assert.deepEqual(saved().hasSchema,{});
  assert.deepEqual(saved().unobtainable,{});
  assert.deepEqual(saved().gone,{[plain.id]:true});
  undo();
  assert.equal(saved().unobtainable[plain.id],true);
  assert.equal(saved().hasSchema[plain.id],true);
  assert.deepEqual(saved().gone,{});
  change('恢复建议');
  assert.deepEqual(saved().hasSchema,{});
  assert.ok(saved().owned[plain.id]);
  if(!wide) close();
  search('sch-440');
  $('.reveal-unavailable').click();$('.reveal-gone').click();flush();
  if(!wide) $('.quick .open').click();
  change('有方案');
  assert.equal(saved().gone[missing.id],false);
  assert.equal($('#count').text,'0/450');
  assert.ok(!details().querySelector('.gone'));
  undo();
  assert.deepEqual(saved().gone,{});
  assert.deepEqual(saved().hasSchema,{});
  assert.equal(details().querySelector('.gone').text,'不存在');
  change('有方案');
  change('游戏中不存在');
  assert.deepEqual(saved().gone,{});
  assert.deepEqual(saved().hasSchema,{});
  undo();
  assert.equal(saved().gone[missing.id],false);
  assert.equal(saved().hasSchema[missing.id],true);
  change('恢复建议');
  assert.equal($('#count').text,'0/449');
  assert.deepEqual(saved().gone,{});
});

test('手动有方案 · 校对清单快速切换、跨范围移动、取消与恢复建议',async t=>{
  const {$,click,dialog,saved}=await start(t,false,true);
  $('#settings').click();click(dialog(),'校对清单');await settle();
  const list=dialog().querySelector('.review-list');
  const input=list.querySelector('input');
  input.value='sch-22';input.oninput();
  const row=()=>list.querySelector('.review-row');
  const scope=k=>list.querySelector('[data-scope="'+k+'"]').click();
  click(row(),'有方案');
  assert.ok(!row());
  assert.equal($('#count').text,'0/450');
  scope('schema');
  assert.equal(list.querySelector('[data-group="manual"]').text,'已手动标记 1');
  click(row(),'取消有方案');
  assert.ok(!row());
  assert.deepEqual(saved().hasSchema,{});
  scope('all');
  click(row(),'有方案');
  click(row(),'方案目前拿不到');
  assert.equal($('#count').text,'0/449');
  click(row(),'恢复建议');
  assert.deepEqual(saved().unobtainable,{});
  assert.deepEqual(saved().hasSchema,{});
  scope('item');
  assert.equal(list.querySelector('[data-group="present"]').text,'有证据存在 1');
});

test('补录物品 · 列表、网格、类别搜索及校对清单中的卸盾散热都位于低调行事与标记！之间',async t=>{
  const {$,click,dialog,search,saved}=await start(t,true,true);
  const numbers=new Map(data.items.map(i=>[i.id,i.no]));
  function check(rows) {
    const ids=rows.map(row=>numbers.get(row.dataset.id));
    const at=ids.indexOf(910);
    assert.deepEqual(ids.slice(at-1,at+2),[751,910,756]);
  }
  check($('#results').querySelectorAll('li'));
  $('#views [data-view="grid"]').click();
  assert.equal(saved().settings.view,'grid');
  assert.ok($('#results').matches('.grid'));
  search('暴徒');
  check($('#results').querySelectorAll('li'));
  search('');
  check($('#results').querySelectorAll('li'));
  $('#settings').click();
  click(dialog(),'校对清单');
  await settle();
  dialog().querySelector('[data-scope="schema"]').click();
  check(dialog().querySelectorAll('.review-row'));
});

test('绿纸统计 · 分类计数筛选、条码、稀有度占比、同名全亮及撤销保持一致',async t=>{
  const {$,row,flush,dialog,click,saved}=await start(t,true,true);
  const items=data.items.filter(i=>i.en==='Covert Recovery');
  const bars=()=>$('#machine').querySelectorAll('rect').map(b=>[b.x,b.width]);
  const previous=bars();
  assert.ok(previous.length>8);
  assert.equal($('#machine svg')['shape-rendering'],'crispEdges');
  assert.equal($('#machine svg')['aria-hidden'],'true');
  assert.equal($('.record-state').text,'LOCAL');
  const category=$('#machine [data-cat="implant"]');
  category.click(); flush();
  assert.equal(category['aria-pressed'],'true');
  assert.equal($('#results .band-name').text,'植入物');
  assert.equal($('#results .band-no').text,'03');
  assert.equal($('#results').querySelectorAll('.group-title').length,1);
  assert.deepEqual(bars(),previous);
  assert.equal($('.paper-total').text,'/ '+$('#results .band-count').text.split('/')[1]);
  const squares=()=>$('#machine').querySelectorAll('.rar-square');
  const track=i=>row(i).querySelector('.rar-track');
  assert.equal(squares().length,Object.keys(rarities).length);
  assert.equal(track(items[0]).children.length,items.length);
  for(const item of items) {
    assert.ok(!row(item).matches('.owned'));
    row(item).querySelector('.owned-toggle').click();
    flush();
    assert.ok(row(item).matches('.owned'));
    assert.ok(saved().owned[item.id]);
    const box=squares()[Object.keys(rarities).indexOf(item.rar)];
    assert.equal(box.style['--share'],1/Number(box.title.split('/')[1])*100+'%');
  }
  assert.notDeepEqual(bars(),previous);
  assert.equal(Number($('.paper-number').text),items.length);
  for(const item of items) assert.equal(track(item).querySelectorAll('.lit').length,items.length);
  $('.toast button').click();flush();
  assert.ok(!row(items.at(-1)).matches('.owned'));
  assert.equal(track(items[0]).querySelectorAll('.lit').length,items.length-1);
  $('#summary').click();
  assert.match(dialog().text,/拥有统计/);
});

test('语言锚点 · 正常动效在换字前留住按下时的物品，160ms 对齐后再点击可立即反向切换',async t=>{
  t.mock.timers.enable({apis:['setTimeout']});
  const browser=new EventTarget();
  browser.useClock=true;
  const {$,flush,saved}=await start(t,true,true,null,browser);
  t.mock.method(performance,'now',()=>0);
  t.mock.method(globalThis,'matchMedia',()=>({matches:false}));
  $('#found').animate=()=>{};
  const page=document.scrollingElement;
  Object.assign(window,{innerHeight:900,innerWidth:1440});
  const id='weapon_mod-mega-belt-deluxe';
  const rows=()=>$('#results').querySelectorAll('.item');
  const order=new Map(rows().map((row,i)=>[row.dataset.id,i]));
  t.mock.method(Element.prototype,'getBoundingClientRect',function(){
    const row=this.closest('.item');
    if (!row) return {top:0,width:0,height:0};
    const top=6295+(order.get(row.dataset.id)-order.get(id))*75+(page.lang==='en'?470:0)-page.scrollTop;
    return {top,bottom:top+70,height:70,width:150,left:100,right:250};
  });
  const first=()=>rows().find(n=>n.getBoundingClientRect().top>=120);
  page.scrollTop=6118;
  const choices=$('#language').querySelectorAll('.lang-choice');
  choices[1].onpointerdown();
  page.scrollTop=5634;
  choices[1].onclick({detail:1});
  assert.equal(saved().settings.lang,'en');
  t.mock.timers.tick(159);
  assert.equal(page.lang,'zh-CN');
  assert.ok(document.querySelector('.lx'));
  t.mock.timers.tick(1);
  flush();
  assert.equal(page.lang,'en');
  assert.equal(first().dataset.id,id);
  assert.equal(first().getBoundingClientRect().top,177);
  assert.ok(first().querySelector('.name').matches('.lx'));
  choices[0].click();
  t.mock.timers.tick(160);
  flush();
  t.mock.timers.tick(240);
  assert.equal(page.lang,'zh-CN');
  assert.equal(first().dataset.id,id);
  assert.equal(page.scrollTop,6118);
  assert.equal(document.querySelector('.lx'),null);
});

test('语言锚点 · 先注册的翻译监听器改变滚动位置，顶栏、设置和系统语言各往返四次仍对齐',async t=>{
  const browser=new EventTarget();
  let shifts=0;
  // Register before main.js. Reproduce the observed 6118 -> 5634 jump
  // and disturb both the desktop preview and any open settings sheet.
  t.after(onLangChange(()=>{
    shifts++;
    document.scrollingElement.scrollTop-=484;
    document.querySelector('#preview').scrollTop=0;
    for(const pane of document.querySelectorAll('.sheet-body')) pane.scrollTop=0;
  }));
  const {$,flush,dialog,close,saved}=await start(t,true,true,null,browser);
  const page=document.scrollingElement;
  window.innerHeight=900;
  const rows=()=>$('#results').querySelectorAll('.item');
  const order=new Map(rows().map((node,i)=>[node.dataset.id,i]));
  const id='weapon_mod-mega-belt-deluxe';
  assert.ok(order.has(id));
  t.mock.method(Element.prototype,'getBoundingClientRect',function(){
    const pane=this.closest('.sheet-body') || this.closest('#preview');
    if (pane && this!==pane) return {top:180-pane.scrollTop};
    if (!this.matches('.item')) return {top:0};
    const en=page.lang==='en', height=en?93:67;
    const top=6295+(order.get(this.dataset.id)-order.get(id))*height+(en?470:0)-page.scrollTop;
    return {top,bottom:top+height,height};
  });
  page.scrollTop=6118;
  $('#preview').scrollTop=123;
  function check() {
    flush();
    const first=rows().find(row=>row.getBoundingClientRect().top>=120);
    assert.equal(first.dataset.id,id);
    assert.ok(Math.abs(first.getBoundingClientRect().top-177)<=1);
    assert.equal($('#preview').scrollTop,123);
    if(dialog()) assert.equal(dialog().querySelector('.sheet-body').scrollTop,91);
  }
  check();
  for(let i=0;i<8;i++) {
    const control=$('#language').querySelectorAll('.lang-choice')[1-i%2];
    if (i%2===0) control.click();
    else {
      control.onpointerdown();
      page.scrollTop-=200;
      control.onclick({detail:1});
    }
    check();
  }
  $('#settings').click();
  dialog().querySelector('.sheet-body').scrollTop=91;
  const select=dialog().querySelector('.language-select');
  for(let i=0;i<8;i++) {
    select.value=i%2?'auto':'en';
    select.onchange();
    check();
  }
  close();
  for(let i=0;i<8;i++) {
    browser.languages=[i%2?'zh-CN':'en-US'];
    browser.dispatchEvent(new Event('languagechange'));
    check();
  }
  assert.equal(shifts,24);
  assert.equal(saved().settings.lang,'auto');
  assert.equal(page.scrollTop,6118);
});

for (const [width,height,columns] of [[1440,900,1],[390,780,1],[1440,900,3]]) {
  test('语言锚点 · '+width+'×'+height+' '+columns+' 列 · 行高、色带和延迟布局变化后往返不漂移',async t=>{
    const wide=width>1200;
    const {$,flush,dialog,details,close}=await start(t,wide,true);
    const page=document.scrollingElement;
    window.innerHeight=height;
    page.clientWidth=width;
    if (columns>1) $('#views').querySelector('[data-view="grid"]').click();
    flush();
    const items=()=>$('#results').querySelectorAll('.item');
    const order=new Map(items().map((node,i)=>[node.dataset.id,i]));
    let lateShift=0;
    t.mock.method(Element.prototype,'getBoundingClientRect',function(){
      const pane=this.closest('.sheet-body') || this.closest('#preview');
      if (pane && this.matches('.detail-title')) return {top:50-pane.scrollTop};
      if (pane && this.dataset.action==='own') return {top:(page.lang==='en'?224:180)-pane.scrollTop};
      if (pane && this.dataset.action==='close') return {top:-pane.scrollTop};
      if (!this.matches('.item')) return {top:0};
      const line=Math.floor(order.get(this.dataset.id)/columns);
      const en=page.lang==='en';
      const h=columns===3?(en?198:236):(en?93:67);
      const top=(en?246:228)+line*h+lateShift-window.scrollY;
      return {top,bottom:top+h,height:h};
    });
    const first=()=>items().find(node=>!node.matches('.default-item') && node.getBoundingClientRect().top>=120);
    const toggle=()=>{
      const bar=dialog() || $('#language');
      if(wide) bar.querySelectorAll('.lang-choice').find(b=>b['aria-pressed']==='false').click();
      else bar.querySelector('.lang-flip').click();
    };
    for(const y of [1500,6000]) {
      page.scrollTop=y;
      const original=first();
      const id=original.dataset.id;
      const {top}=original.getBoundingClientRect();
      const number=original.querySelector('.number').text;
      const check=()=>{
        const current=first();
        assert.equal(current.dataset.id,id,number+' at scrollY='+y);
        assert.ok(Math.abs(current.getBoundingClientRect().top-top)<=1);
      };
      for(let pass=0;pass<4;pass++) {
        toggle();
        // The first frame still sees estimated sizes, then real rows replace them.
        lateShift=pass%2?240:-310;
        requestAnimationFrame(()=>{lateShift=0;});
        flush();
        check();
        if (pass%2) assert.equal(page.scrollTop,y);
        else assert.notEqual(page.scrollTop,y);
      }
      first().querySelector('.open').click();
      const pane=wide?details():dialog().querySelector('.sheet-body');
      pane.scrollTop=123;
      const ownTop=()=>pane.querySelector('[data-action="own"]').getBoundingClientRect().top;
      assert.equal(ownTop(),57);
      toggle();
      flush();
      check();
      assert.equal(ownTop(),57);
      assert.equal(pane.scrollTop,167);
      assert.equal(pane.querySelector('.visual').dataset.visual,id);
      close();
      check();
      assert.ok(document.activeElement===first().querySelector('.open'));
      toggle();
      flush();
      check();
    }
  });
}

test('语言锚点 · 前一行变短仍保留首件，用户滚动后停止自动补偿',async t=>{
  const {flush}=await start(t,true,true);
  const {languageScroll}=await import('../web/src/ui/scroll-anchor.js');
  const events=new EventTarget();
  window.addEventListener=events.addEventListener.bind(events);
  const root=new Element('ul'),page=document.scrollingElement;
  document.body.append(root);
  page.scrollTop=1000;
  page.style.overflowAnchor='auto';
  const preserve=languageScroll(root,new Element('aside'));
  function draw(start,height) {
    root.replaceChildren(...['a','b','c'].map((id,index)=>{
      const row=new Element('li');
      row.className='item';
      row.dataset.id=id;
      row.getBoundingClientRect=()=>{
        const top=start+height*index-page.scrollTop;
        return {top,bottom:top+height,height};
      };
      return row;
    }));
  }
  draw(1112,100);
  preserve(()=>draw(1300,60));
  flush();
  assert.ok(root.children[0].getBoundingClientRect().top<120);
  assert.ok(root.children[1].getBoundingClientRect().top>=120);
  preserve(()=>draw(1112,100));
  assert.equal(page.scrollTop,1000);
  assert.equal(page.style.overflowAnchor,'none');
  events.dispatchEvent(new Event('wheel'));
  page.scrollTop=500;
  flush();
  assert.equal(page.scrollTop,500);
  assert.equal(page.style.overflowAnchor,'auto');
});

test('更新后搜索枪管，等列表分批渲染及布局稳定后恢复 700px，桌面默认预览和主动关闭均保留',async t=>{
  const {$,search,reload,details,close}=await startFull(t,true,true);
  search('枪管');
  const first=$('#results li');
  assert.equal(first.querySelector('.name').text,'精瞄枪管');
  assert.equal(details().querySelector('.detail-title').text,'精瞄枪管无方案');
  const count=$('#results').querySelectorAll('li').length;
  assert.ok(count>24);
  const snapshot=selected=>sessionStorage.setItem('schema-index:update-view',
    JSON.stringify({query:'枪管',scroll:700,preview:32,selected}));
  const page=document.scrollingElement;
  page.clientHeight=800;
  window.history={scrollRestoration:'auto'};
  let layouts=0;
  Object.defineProperty(page,'scrollHeight',{get(){
    assert.equal($('#results').querySelectorAll('li').length,count);
    assert.equal(window.history.scrollRestoration,'manual');
    return ++layouts<3?1016:2400;
  }});
  page.scrollTop=216;
  let shifts=0;
  window.scrollTo=(_,y)=>{page.scrollTop=shifts++===0?216:y;};
  snapshot(first.dataset.id);
  await reload();
  assert.equal($('#query').value,'枪管');
  assert.equal(window.scrollY,700);
  assert.equal(window.history.scrollRestoration,'auto');
  assert.equal(details().scrollTop,32);
  assert.equal(details().querySelector('.detail-title').text,'精瞄枪管无方案');
  close();
  assert.equal(details().querySelector('.detail-title'),null);
  snapshot(null);
  await reload();
  assert.equal(details().querySelector('.detail-title'),null);
  assert.equal(window.scrollY,700);
});

test('更新后列表变短时恢复到可达位置，用户主动滚动后停止重试',t=>{
  const flush=installDOM(t);
  const events=new EventTarget();
  window.history={scrollRestoration:'auto'};
  window.addEventListener=events.addEventListener.bind(events);
  const page=document.scrollingElement;
  page.clientHeight=800;
  page.scrollHeight=1016;
  window.scrollTo=(_,y)=>{page.scrollTop=Math.min(y,page.scrollHeight-page.clientHeight);};
  scrollRestorer({scroll:700},{})();
  flush();
  assert.equal(page.scrollTop,216);
  assert.equal(window.history.scrollRestoration,'auto');
  const complete=scrollRestorer({scroll:700},{});
  complete();
  events.dispatchEvent(new Event('wheel'));
  page.scrollHeight=2000;
  page.scrollTop=125;
  complete();
  flush();
  assert.equal(page.scrollTop,125);
  assert.equal(window.history.scrollRestoration,'auto');
});

function legScreenshot(t,shot=png('ref/QQ_2026-12-25_15-16-50.png')) {
  const valid=new Set(data.items.filter(i=>i.sub==='Leg').map(i=>i.icon));
  globalThis.createImageBitmap=async()=>({...shot,close(){}});
  globalThis.ImageData=class {};
  globalThis.Image=class {
    async decode(){
      if (!valid.has(this.src)) throw Error('not cached');
      Object.assign(this,png(this.src));
    }
  };
  t.after(()=>{delete globalThis.createImageBitmap;delete globalThis.ImageData;delete globalThis.Image;});
  const original=document.createElement;
  document.createElement=tag=>{
    const node=original(tag);
    if (tag==='canvas') node.getContext=()=>({
      drawImage(source){this.source=source;},getImageData(){return this.source;},putImageData(){}
    });
    return node;
  };
}

test('手机零新增 · 模板误报改为已拥有，保存并上传、撤销删除两端样本，清单及时间戳不变',async t=>{
  const {fixture}=await import('../server/test/helpers.mjs');
  const {base,call,ml}=await fixture(t,{mode:'local'});
  const requests=[];
  const find=en=>data.items.find(i=>i.en===en && i.rar==='Enhanced');
  const wrong=find('Parting Gift'),actual=find('Duck and Cover');
  await call('/collection/ops',{baseRev:0,ops:[actual,wrong].map(item=>({path:'owned',key:item.id,value:321,at:321}))});
  const before=await call('/collection');
  const shot=png('ref/QQ_2026-12-25_15-16-50.png');
  const bytes=quantize(feature(crop(shot,sections(shot)[0].cells[1])));
  const db=recognitionDB(t,{id:wrong.id,bytes,observed:'Enhanced'});
  const {$,dialog,click,saved}=await start(t,false,true,{base,requests});
  legScreenshot(t,shot);
  async function until(check) {
    for(let i=0;i<100;i++) {
      if(await check()) return;
      await delay(10);
    }
    assert.fail('同步超时');
  }
  await until(()=>saved()?.owned[actual.id]===321);
  $('#recognize').click();
  assert.match(dialog().text,/截图只在本机处理；确认后的格子小图只用于本机模型训练/);
  const input=dialog().querySelector('input');
  input.files=[{type:'image/png'}];
  await input.onchange();
  const toggle=dialog().querySelector('.scan-visibility button');
  assert.equal(toggle['aria-checked'],'false');
  toggle.click();
  assert.equal(saved().settings.showOwnedCells,true);
  const original=localStorage.getItem(key);
  const line=dialog().querySelectorAll('.scan-result').find(row=>row.text.includes('本机模板'));
  assert.ok(line);
  assert.equal(line.querySelector('input'),null);
  assert.match(line.text,/已拥有/);
  click(line,'报告错误');
  const manual=dialog().querySelector('.scan-pending input');
  manual.value=actual.en;
  manual.oninput();
  assert.match(dialog().querySelector('.pending-option').text,/已拥有/);
  dialog().querySelector('.pending-option').click();
  assert.match(dialog().text,/已拥有 · 已校正/);
  for(const box of dialog().querySelectorAll('.scan-main input')) if(box.checked) {
    box.checked=false;
    box.onchange();
  }
  click(dialog(),'提交校正（1 条样本）');
  assert.equal(dialog(),undefined);
  assert.equal($('.toast').title,'已提交 1 条校正样本，未新增方案');
  await until(async()=>(await ml.stats()).samples.accepted===1);
  assert.equal(db.samples.values.size,1);
  const [sample]=db.samples.values.values();
  assert.equal(sample.id,actual.id);
  assert.equal(sample.source,'manual');
  assert.equal(sample.corrected,true);
  assert.equal(sample.gray.length,4096);
  const batch=JSON.parse(requests.find(r=>r.url==='/api/v1/samples').body);
  assert.equal(batch.samples.length,1);
  assert.equal(batch.samples[0].id,actual.id);
  assert.ok(!Object.hasOwn(batch.samples[0],'corrected'));
  assert.equal(localStorage.getItem(key),original);
  $('.toast button').click();
  await until(async()=>(await ml.stats()).samples.accepted===0);
  assert.equal(db.samples.values.size,0);
  assert.equal(localStorage.getItem(key),original);
  assert.deepEqual(await call('/collection'),before);
  assert.ok(!requests.some(r=>r.url==='/api/v1/collection/ops'));
});

test('截图入口、多图去重、离线手选、批量保存及撤销均保留搜索和滚动',async t=>{
  const db=recognitionDB(t);
  const { $,dialog,flush,saved,search }=await start(t,true,true);
  search('植入物');
  document.scrollingElement.scrollTop=720;
  $('#recognize').click();
  assert.match(dialog().text,/截图只在本机处理，不会上传/);
  legScreenshot(t);
  const requests=[];
  fetch.mock.mockImplementation(async url=>{ requests.push(url);throw Error('offline'); });
  setTimeout.mock.mockImplementation((fn,ms)=>{ if (!ms) queueMicrotask(fn);return 0; });
  const input=dialog().querySelector('input');
  input.files=[{type:'image/png'},{type:'image/png'}];
  await input.onchange();
  assert.ok(requests.length && requests.every(url=>url.startsWith('https://cdn.jsdelivr.net/')));
  assert.ok(dialog().text.includes('共识别 50 格'));
  assert.equal(dialog().querySelectorAll('.scan-result').length,25);
  for (let index=0;index<2;index++) {
    const picker=dialog().querySelectorAll('.scan-section-head select')[index];
    picker.value='implant/Leg';
    await picker.onchange();
  }
  dialog().querySelector('.scan-choices button').click();
  dialog().querySelectorAll('.scan-correct button')[1].click();
  const manual=dialog().querySelector('.scan-pending input');
  manual.value='M77';
  manual.oninput();
  assert.equal(dialog().querySelectorAll('.pending-option').length,0);
  dialog().querySelector('.pending-scope button').click();
  dialog().querySelector('.pending-option').click();
  if (dialog().querySelector('.pending-option')) dialog().querySelector('.pending-option').click();
  assert.match(dialog().text,/手动/);
  const scopePicker=dialog().querySelector('.scan-section-head select');
  scopePicker.value='implant';
  await scopePicker.onchange();
  assert.match(dialog().text,/手动/);
  const restoreScope=dialog().querySelector('.scan-section-head select');
  restoreScope.value='implant/Leg';
  await restoreScope.onchange();
  dialog().querySelector('.scan-choices button').click();
  const count=dialog().querySelectorAll('.scan-main input').filter(n=>n.checked).length;
  assert.ok(count>10 && count<25);
  assert.equal(saved(),null);
  dialog().querySelector('.primary').click();
  flush();
  assert.equal(Object.keys(saved().owned).length,count);
  assert.equal(document.scrollTop,720);
  assert.equal($('#query').value,'植入物');
  await settle();
  assert.equal(db.samples.values.size,count);
  assert.equal(db.templates.values.size,count);
  assert.deepEqual(new Set([...db.samples.values.values()].map(s=>s.source)),new Set(['auto','candidate','manual']));
  const selected=[...db.samples.values.values()].find(s=>s.source==='manual');
  assert.equal(selected.id,'weapon-m77-assault-rifle');
  assert.equal(selected.scope,'implant/Leg');
  assert.equal(selected.shape,'wide');
  assert.ok(selected.gray instanceof Uint8Array && selected.gray.length===4096);
  assert.equal(selected.timestamp,saved().owned[selected.id]);
  assert.ok([...db.templates.values.values()].some(t=>t.id===selected.id));
  $('.toast button').click();
  flush();
  await settle();
  assert.equal(db.samples.values.size,0);
  assert.equal(db.templates.values.size,count);
  assert.deepEqual(saved().owned,{});
  assert.equal(document.scrollTop,720);
});

test('设置显示两种存储条数，清除模板与训练样本互不影响',async t=>{
  const db=recognitionDB(t,{id:'old',bytes:new Uint8Array([1])});
  const { $,dialog }=await start(t,true,true);
  $('#settings').click();
  await settle();
  const control=label=>dialog().querySelectorAll('button').find(b=>b.text.startsWith('清除'+label));
  assert.equal(control('识别模板').text,'清除识别模板1 条');
  assert.equal(control('训练样本').text,'清除训练样本0 条');
  db.samples.add({id:'sample'});
  control('识别模板').click();
  await settle();
  assert.equal(control('识别模板').text,'清除识别模板0 条');
  assert.equal(db.samples.values.size,1);
  db.templates.add({id:'new'});
  control('训练样本').click();
  await settle();
  assert.equal(db.samples.values.size,0);
  assert.equal(db.templates.values.size,1);
});

test('模拟 DOM：19 个子标题、详情中文名、拥有和旧物品引起的子类进度变化',async t=>{
  const { $,details,click,dialog,flush,close,search } = await start(t,true,true);
  const headings = ()=>$('#results').querySelectorAll('.subgroup-title');
  const labels = ['武器芯片','武器瞄准镜','武器发电机','武器弹匣','武器枪口','武器前握把','专用武器模组',
    '头部','躯干','腿部','护盾','刺客','毕肖','毁灭者','侦察','哨兵','盗贼','救援','暴徒'];
  assert.deepEqual(headings().map(h=>h.text.split(' · ')[0]),labels);
  for (const h of headings()) {
    const rows = h.closest('.subgroup').querySelectorAll('li');
    assert.ok(h.text.endsWith('已拥有 0/'+rows.length));
  }
  const chip = $('#filters').querySelector('[data-value="implant"]');
  chip.click();
  flush();
  assert.equal(details().querySelector('.type-category').text,'植入物 · 头部');
  const total = $('#results').querySelector('.subgroup').querySelectorAll('li').length;
  click(details(),'标记为已拥有');
  assert.equal(headings()[0].text,'头部 · 已拥有 1/'+total);
  $('#stats').click();
  const progress = dialog().querySelectorAll('.sub-stat');
  assert.deepEqual(progress.map(p=>p.querySelector('.stat-label').text),labels);
  assert.equal(progress[labels.indexOf('头部')].querySelector('.mono').text,'1/'+total);
  close();
  click(details(),'标记为旧物品');
  flush();
  assert.equal(headings()[0].text,'头部 · 已拥有 0/'+(total-1));
  assert.equal($('#filters').querySelector('[data-value="Head"]').text,'头部['+(total-1)+']');
  $('#clear').click();
  search('刺客');
  $('#results').querySelector('[data-sub="Assassin"]').closest('.subgroup').querySelector('.open').click();
  assert.equal(details().querySelector('.type-category').text,'核心 · 刺客外壳');
});

test('模拟 DOM：模组详情显示类型全称，专用模组拥有进度同步到子标题和统计',async t=>{
  const { $,details,click,dialog,flush,search } = await start(t,true,true);
  $('#filters').querySelector('[data-value="weapon_mod"]').click();
  flush();
  assert.equal($('#results').querySelectorAll('.subgroup-title').length,7);
  assert.equal(details().querySelector('.type-category').text,'模组 · 武器芯片');
  search('专用');
  const special = $('#results').querySelector('[data-sub="special"]');
  special.closest('.subgroup').querySelector('.open').click();
  assert.equal(details().querySelector('.type-category').text,'模组 · 专用武器模组');
  const total = data.items.filter(i=>i.cat==='weapon_mod' && i.sub==='special' && !i.legacy && i.sch==='schema').length;
  click(details(),'标记为已拥有');
  assert.equal(special.text,'专用武器模组 · 已拥有 1/'+total);
  $('#stats').click();
  const progress = dialog().querySelectorAll('.sub-stat').find(p=>p.querySelector('.stat-label').text==='专用武器模组');
  assert.equal(progress.querySelector('.mono').text,'1/'+total);
});

test('模拟 DOM：类别筛选、分组、护盾详情和加载失败回退均使用像素图标',async t=>{
  const { $, row, details, flush } = await start(t,true);
  const checkIcon = (node,cat) => {
    const icon = node.querySelector('.category-icon');
    assert.ok(icon.style.getPropertyValue('--pixel-icon').endsWith('/category-pixel/'+categoryIcons[cat]+'.svg")'));
  };
  const chips = $('#filters').querySelectorAll('[data-field="cat"]');
  assert.deepEqual(chips.map(b=>b.dataset.value),Object.keys(categories));
  assert.ok(!$('#filters').text.includes('护盾'));
  checkIcon($('#filters').querySelector('[data-value="all"]'),'all');
  for (const chip of chips) {
    const cat = chip.dataset.value;
    assert.ok(chip.text.includes(categories[cat]));
    checkIcon(chip,cat);
  }
  $('#filters').querySelector('[data-value="implant"]').click();
  flush();
  const heading = $('#results').querySelector('.group-title');
  checkIcon(heading,'implant');
  const shield = baseItems.find(i=>i.no===401);
  const first = row(shield);
  assert.equal($('#results').querySelector('[data-sub="Shield"]').closest('.subgroup').querySelector('li').dataset.id,shield.id);
  first.querySelector('img').onerror();
  checkIcon(first.querySelector('.art'),'implant');
  first.querySelector('.open').click();
  assert.ok(details().querySelector('.type').text.includes('植入物 · 护盾'));
  checkIcon(details().querySelector('.type'),'implant');
  details().querySelector('img').onerror();
  checkIcon(details().querySelector('.visual'),'implant');
  details().querySelector('[data-action="own"]').click();
  checkIcon($('#results').querySelector('.group-title'),'implant');
});

test('真实数据：同名组中每个成员的详情都列出整组，单件物品不显示稀有度切换行',async t=>{
  installDOM(t);
  const { detail } = await import('../web/src/ui/catalog.js');
  const groups = buildNameGroups(data.items);
  const members = item=>groups.get(item.id) ?? [item];
  const root = document.createElement('div');
  const state = defaults();
  const order = Object.keys(rarities);
  for (const item of data.items) {
    detail(root,item,state,{members});
    const links = root.querySelectorAll('.variant');
    const hasTitle = root.querySelectorAll('.subhead').some(h=>h.text==='同名各稀有度');
    if (!groups.has(item.id)) {
      assert.equal(hasTitle,false,item.id);
      assert.equal(root.querySelector('.variants'),null,item.id);
      assert.equal(links.length,0,item.id);
      continue;
    }
    assert.ok(hasTitle,item.id);
    const sorted = [...members(item)].sort((a,b)=>order.indexOf(a.rar)-order.indexOf(b.rar));
    assert.deepEqual(links.map(b=>b.text),sorted.map(m=>rarities[m.rar]+'未拥有'),item.id);
    assert.equal(links.filter(b=>b['aria-current']==='true').length,1,item.id);
    const current = links[sorted.indexOf(item)];
    assert.equal(current['aria-current'],'true',item.id);
    assert.ok(!current.disabled,item.id);
    current.click(); // 未传入 switchDetail，当前项不应尝试触发切换。
  }
});

test('属性弹窗：新增与删除、重复选项禁用、六行上限、数值校验和取消',async t=>{
  const {$,search,row,details,dialog,click,saved} = await start(t,true,true);
  const missing = data.items.find(i=>i.cat==='implant' && !i.stats_src && !i.legacy);
  search('SCH-'+missing.no);
  $('.reveal-unavailable').click();
  row(missing).querySelector('.open').click();
  click(details(),'添加属性');
  const editor = dialog();
  assert.equal(editor.querySelector('textarea').value,missing.eff_zh);
  assert.doesNotMatch(editor.text,/恢复默认/);
  const add = editor.querySelectorAll('button').find(b=>b.text==='添加一行');
  for (let i=0;i<6;i++) add.click();
  assert.equal(add.disabled,true);
  const selects = editor.querySelectorAll('select');
  assert.equal(selects.length,6);
  assert.equal(new Set(selects.map(s=>s.value)).size,6);
  assert.equal(selects[0].children.length,13);
  const option = (s,key)=>s.children.find(o=>o.value===key);
  assert.equal(option(selects[1],selects[0].value).disabled,true);
  selects[0].value = 'hardware';
  selects[0].onchange();
  assert.equal(option(selects[1],'heat_capacity').disabled,false);
  assert.equal(option(selects[1],'hardware').disabled,true);
  click(editor,'删除');
  assert.equal(add.disabled,false);
  assert.equal(option(selects[1],'hardware').disabled,false);
  for (let i=0;i<4;i++) click(editor,'删除');
  const input = editor.querySelector('input');
  for (const value of ['','-101','101','1.2']) {
    input.value = value;
    click(editor,'保存');
    assert.ok(dialog()===editor);
    assert.match(editor.querySelector('.caution').text,/整数/);
    assert.equal(saved(),null);
  }
  input.value = '-100';
  click(editor,'取消');
  assert.equal(saved(),null);
  click(details(),'添加属性');
  click(dialog(),'添加一行');
  dialog().querySelector('input').value = '-100';
  click(dialog(),'保存');
  assert.deepEqual(saved().implants[missing.id],{stats:[['heat_capacity',-100]]});
  assert.equal(details().querySelector('.implant-fill').style.width,'100%');
  assert.equal(details().querySelector('.implant-edit').text,'编辑属性');
});

for (const wide of [false,true]) {
  test('模拟 DOM '+(wide?'桌面':'手机')+'：属性保存保留两处滚动位置，刷新和恢复默认后提示正确',async t=>{
    const {row,details,dialog,click,saved,reload,close} = await startFull(t,wide,true);
    const item = data.items.find(i=>i.id==='implant-torso-dr-killjoy-superior');
    const open = ()=>row(item).querySelector('.open').click();
    open();
    const panel = wide ? details() : details().querySelector('.sheet-body');
    const page = document.scrollingElement;
    page.scrollTop = 31000;
    panel.scrollTop = 290;
    const before = row(item);
    assert.ok(details().querySelector('.implant-verify'));
    click(details(),'编辑属性');
    const editor = dialog();
    assert.equal(editor.querySelector('select').value,'prime_recovery');
    assert.equal(editor.querySelector('input').value,'15');
    editor.querySelector('input').value = '17';
    click(editor,'添加一行');
    [...editor.querySelectorAll('input')].at(-1).value = '-20';
    const effect = '敏捷提升\n持续 10 秒';
    editor.querySelector('textarea').value = effect;
    click(editor,'保存');
    assert.equal(page.scrollTop,31000);
    assert.equal(panel.scrollTop,290);
    assert.ok(row(item)===before);
    assert.ok(document.activeElement===details().querySelector('.implant-edit'));
    assert.deepEqual(saved().implants,{[item.id]:{
      stats:[['heat_capacity',-20],['prime_recovery',17],['finisher_siphon',40],['firewall',20]],eff_zh:effect
    }});
    assert.ok(!details().querySelector('.implant-verify'));
    assert.equal(details().querySelector('.implant-custom').text,'自定义');
    close();
    await reload();
    open();
    assert.deepEqual(details().querySelectorAll('.implant-line').map(n=>n.text),['耐热性-20','主要技能恢复+17','终结虹吸+40','防火墙+20']);
    assert.equal(details().querySelector('.implant-effect').text,effect);
    click(details(),'编辑属性');
    click(dialog(),'恢复默认');
    assert.deepEqual(saved().implants,{});
    assert.ok(details().querySelector('.implant-verify'));
    assert.ok(!details().querySelector('.implant-custom'));
    assert.equal(details().querySelector('.implant-delta').text,'+15');
    close();
  });

  test('模拟 DOM '+(wide?'桌面预览':'手机详情')+'：尊享按钮超出可视区 16px，首次切换不滚动',async t=>{
    const {row,details,close} = await startFull(t,wide,true);
    const initial = [667,667,719,719,771];
    let root;
    const buttons = ()=>root.querySelectorAll('.variant');
    const positions = ()=>buttons().map(b=>b.getBoundingClientRect().top);
    const focus = Element.prototype.focus;
    t.mock.method(Element.prototype,'getBoundingClientRect',function() {
      if (!this.matches('.variant')) return {top:0};
      const top = initial[buttons().indexOf(this)] - root.scrollTop;
      return {top,bottom:top+44};
    });
    // 390×800 抽屉下边框占 1px。模拟按下时默认聚焦，以及聚焦后仍被滚动的情况。
    let ignorePreventScroll = false;
    t.mock.method(Element.prototype,'focus',function(options) {
      focus.call(this,options);
      if (this.matches('.variant') && (!options?.preventScroll || ignorePreventScroll)) {
        root.scrollTop += Math.max(0,this.getBoundingClientRect().bottom-799);
      }
    });
    for (const en of ['Crouching Tiger','Escape Vector']) {
      const item = data.items.find(i=>i.en===en && i.rar==='Standard');
      row(item).querySelector('.open').click();
      root = wide ? details() : details().querySelector('.sheet-body');
      ignorePreventScroll = en==='Escape Vector';
      assert.equal(root.scrollTop,0);
      assert.deepEqual(positions(),initial);
      buttons()[4].click();
      const current = buttons()[4];
      assert.ok(document.activeElement===current);
      assert.equal(current['aria-current'],'true');
      assert.equal(current.focusOptions.preventScroll,true);
      assert.equal(root.scrollTop,0,en);
      assert.deepEqual(positions(),initial);
      close();
    }
  });

  test('模拟 DOM '+(wide?'桌面预览':'手机详情')+'：切换稀有度保持按钮顺序、焦点与位置，当前项点击无操作',async t=>{
    const {row,details,close} = await start(t,wide,true);
    const trigger = row(group[2]).querySelector('.open');
    const page = document.scrollingElement;
    page.scrollTop = 16500;
    trigger.click();
    const root = wide ? details() : details().querySelector('.sheet-body');
    root.scrollTop = 230;
    const links = ()=>root.querySelectorAll('.variant');
    const expected = ['标准未拥有','强化未拥有','豪华未拥有','卓越未拥有','尊享未拥有'];
    assert.deepEqual(links().map(b=>b.text),expected);
    assert.equal(links()[2]['aria-current'],'true');
    for (const index of [4,0,3,1,2]) {
      links()[index].click();
      const buttons = links();
      const current = buttons[index];
      assert.deepEqual(buttons.map(b=>b.text),expected);
      assert.equal(current['aria-current'],'true');
      assert.ok(document.activeElement===current);
      assert.equal(current.focusOptions.preventScroll,true);
      assert.equal(root.scrollTop,230);
      assert.equal(page.scrollTop,16500);
      const panel = root.querySelector('.detail');
      current.click();
      assert.ok(root.querySelector('.detail')===panel);
      assert.ok(document.activeElement===current);
      assert.equal(root.scrollTop,230);
    }
    // 模拟切换后详情标题多占一行，按钮相对视口向下移了 24px。
    links()[0].getBoundingClientRect = ()=>({top:-24});
    links()[0].click();
    assert.equal(root.scrollTop,254);
    assert.ok(document.activeElement===links()[0]);
    close();
    assert.ok(document.activeElement===trigger);
    assert.equal(page.scrollTop,16500);
  });

  test('模拟 DOM '+(wide?'桌面缩进':'移动横滑')+'：类型、部位和外壳独立多选，跨刷新保留，取消和清除生效',async t=>{
    const { $,flush,reload } = await start(t,wide,true);
    const chip = key=>$('#filters').querySelector('[data-value="' + key + '"]');
    const select = key=>{chip(key).click();flush();};
    const count = ()=>$('#results').querySelectorAll('li').length;
    const visible = (cat,sub)=>data.items.filter(i=>!i.legacy && (!i.sch || i.sch==='schema') && i.cat===cat && (!sub || i.sub===sub)).length;
    const head = visible('implant','Head'), weapons = visible('weapon'), assassin = visible('core','Assassin');
    const mods = visible('weapon_mod','optic') + visible('weapon_mod','special');
    const session = ()=>JSON.parse(sessionStorage.getItem('schema-index:filters'));
    assert.ok(!chip('optic') && !chip('Head') && !chip('Assassin'));
    select('implant');
    assert.equal(chip('Head').text,'头部['+head+']');
    assert.equal($('#subfilters-implant').querySelector('.filter-title').text,'部位');
    assert.ok(!chip('Assassin'));
    select('Head');
    assert.equal(count(),head);
    select('weapon');
    assert.equal(count(),head+weapons);
    select('core');
    assert.equal($('#subfilters-core').querySelector('.filter-title').text,'外壳');
    select('weapon_mod');
    assert.equal($('#subfilters-weapon_mod').querySelector('.filter-title').text,'类型');
    assert.equal(chip('optic').text,'武器瞄准镜['+visible('weapon_mod','optic')+']');
    assert.equal($('#subfilters-weapon_mod').querySelectorAll('.chip').length,7);
    select('optic');
    select('special');
    if (wide) {
      for (const key of ['weapon_mod','implant','core']) {
        const siblings = chip(key).parent.children;
        assert.ok(siblings[siblings.indexOf(chip(key))+1] === $('#subfilters-'+key));
      }
    } else {
      assert.equal(document.documentElement.style.getPropertyValue('--sub-rows'),'3');
      assert.ok($('#subfilters-weapon_mod').parent === $('#filters'));
      assert.ok($('#subfilters-core').parent === $('#filters'));
    }
    select('Assassin');
    assert.equal(count(),mods+head+weapons+assassin);
    assert.deepEqual(session().sub,{weapon_mod:['optic','special'],implant:['Head'],core:['Assassin']});
    await reload();
    assert.equal(count(),mods+head+weapons+assassin);
    assert.equal(chip('optic')['aria-pressed'],'true');
    assert.equal(chip('special')['aria-pressed'],'true');
    assert.equal(chip('Head')['aria-pressed'],'true');
    assert.equal(chip('Assassin')['aria-pressed'],'true');
    select('weapon_mod');
    assert.ok(!chip('optic') && !chip('special'));
    assert.equal(count(),head+weapons+assassin);
    assert.deepEqual(session().sub,{weapon_mod:[],implant:['Head'],core:['Assassin']});
    select('implant');
    assert.ok(!chip('Head'));
    assert.equal(count(),weapons+assassin);
    assert.deepEqual(session().sub,{weapon_mod:[],implant:[],core:['Assassin']});
    select('implant');
    assert.equal(count(),visible('implant')+weapons+assassin);
    select('weapon_mod');
    select('chip');
    $('#clear').click();
    flush();
    assert.deepEqual(session().sub,{weapon_mod:[],implant:[],core:[]});
    assert.ok(!chip('chip') && !chip('Head') && !chip('Assassin') && $('#clear').hidden);
    assert.equal(count(),data.items.filter(i=>!i.legacy && (!i.sch || i.sch==='schema')).length);
  });

  test('模拟 DOM '+(wide?'桌面侧栏':'移动抽屉')+'：中部改名、跳转、恢复、切换拥有与旧标记保持位置和焦点',async t=>{
    const { $, row, click, dialog, search, details, close, flush, saved } = await startFull(t,wide);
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
    assert.equal(links.length,5);
    assert.equal(links[2]['aria-current'],'true');
    assert.equal(links[0].text,'标准未拥有');
    links[0].click();
    assert.ok(details().text.includes('SCH-0406'));
    click(details(),'标记为已拥有');
    assert.deepEqual(Object.keys(saved().owned),[group[0].id]);
    assert.equal(details().querySelector('[aria-current="true"]').text,'标准✓ 已拥有');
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

test('模拟 DOM：编辑框回车只保存一次，焦点返回编辑按钮而不重开弹窗',async t=>{
  const {row,click,dialog,saved} = await startFull(t,false);
  row(group[0]).querySelector('.open').click();
  const detail = dialog();
  click(detail,'编辑中文名');
  const editor = dialog();
  const input = editor.querySelector('input');
  input.value = '回车测试名';
  input.onkeydown({key:'Enter',isComposing:true});
  assert.ok(dialog() === editor);
  const event = {
    key:'Enter',defaultPrevented:false,
    preventDefault(){this.defaultPrevented=true;},
    stopPropagation(){}
  };
  input.onkeydown(event);
  // 重现浏览器在 keydown 返回后激活当前焦点按钮的默认行为。
  if (!event.defaultPrevented && document.activeElement.tag === 'button') document.activeElement.click();
  assert.equal(document.querySelectorAll('dialog[open]').length,1);
  assert.ok(dialog() === detail);
  assert.equal(document.activeElement.text,'编辑中文名');
  assert.equal(saved().names[group[0].id],'回车测试名');
  assert.ok(detail.querySelector('.detail-title').text.includes('回车测试名'));
});

test('模拟 DOM：合并和替换导入都写回规范化状态，刷新后不显示冗余标签',async t=>{
  const { $,click,dialog,search,close,reload,saved } = await start(t,true);
  const input = defaults();
  input.names[corrected.id] = '人工名称';
  input.legacy[corrected.id] = false;
  input.legacy[group[0].id] = false;
  for (const mode of ['合并','替换']) {
    $('#settings').click();
    const file = dialog().querySelector('input');
    file.files = [{name:'记录.json',text:async()=>JSON.stringify(input)}];
    await file.onchange();
    click(dialog(),mode);
    close();
    assert.deepEqual(saved().names,{});
    assert.deepEqual(saved().legacy,{[corrected.id]:false});
    await reload();
    search('人工名称');
    assert.equal($('#results').querySelectorAll('li').length,1);
    assert.doesNotMatch($('#results').text,/自定义|旧物品匹配/);
  }
});

test('模拟 DOM：校订名无标签、默认旧物品可取消、重新标记删除本地键',async t=>{
  const { $,click,dialog,details,search,close,reload,saved } = await start(t,true);
  assert.equal($('#count').text,'0/448');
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
  assert.equal($('#count').text,'0/449');
  assert.ok(!list.querySelector('.badge'));
  $('#settings').click();
  click(dialog(),'显示旧物品');
  close();
  await reload();
  search('人工名称');
  assert.equal(saved().legacy[corrected.id],false);
  assert.equal($('#count').text,'0/449');
  assert.equal(list.querySelectorAll('li').length,1);
  assert.doesNotMatch(list.text,/无译名|自定义|旧物品匹配/);
  click(details(),'标记为旧物品');
  assert.deepEqual(saved().legacy,{});
});
