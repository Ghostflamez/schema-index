import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import en from '../web/src/i18n/en.js';
import zh from '../web/src/i18n/zh.js';
import translations from '../web/src/i18n/review.js';
import {resolveLang,setLang,getLang,onLangChange,t,dateText,percentText} from '../web/src/i18n.js';
import {categories,subcategories,tiers,rarities,implantStats,shortCategory,groupTitle} from '../web/src/config.js';
import {schemaLabels,indexItems,search} from '../web/src/search.js';
import {applyImport,defaults,parseState,makeExport} from '../web/src/store.js';
import {adapter} from '../web/src/api/index.js';
import {collectionQueue} from '../web/src/api/sync.js';
import {translateReview} from '../tools/schema-status.mjs';
import {liveData} from './catalog-fixture.mjs';

const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
const han=/\p{Script=Han}/u;

test('i18n · identical dictionary keys, English content, complete markup and source references',()=>{
  assert.deepEqual(Object.keys(en).sort(),Object.keys(zh).sort());
  const bilingual=['lang.label','lang.short','lang.zh','lang.switch','lang.chinese','lang.original'];
  for (const [key,text] of Object.entries(en)) {
    assert.equal(typeof text,typeof zh[key],key);
    if(!bilingual.includes(key)) assert.doesNotMatch(String(text),han,key);
  }
  for(const [,key] of read('web/index.html').matchAll(/data-(?:i18n|aria)="([^"]+)"/g)) assert.ok(en[key],key);
  const root=fileURLToPath(new URL('../web/src/',import.meta.url));
  const aliasLines={
    'config.js':/^\s*(?:chip|optic|generator|magazine|muzzle|grip|special): \[|^export const categoryAliases = /,
    'search.js':/terms\.push\(zh \+ '外壳'\)/,
    'recognize/titles.js':/^\s*(?:aliases\.push\(|if \(!name\.endsWith|title\+=|const clean=)/
  };
  for(const file of readdirSync(root,{recursive:true})) {
    const name=file.replaceAll('\\','/');
    if(name.startsWith('i18n/') || !name.endsWith('.js')) continue;
    const source=readFileSync(join(root,file),'utf8');
    for (const line of source.split('\n')) {
      if(!han.test(line) || line.trim().startsWith('//')) continue;
      assert.ok(aliasLines[name]?.test(line),name+' '+line);
    }
    for (const [,key] of source.matchAll(/\b(?:msg|t)\('([^']+)'(?=[,)])/g)) assert.ok(en[key],file+' '+key);
  }
});

test('i18n · browser preference, changes, numbers, dates and plural forms',()=>{
  for(const [code,want] of Object.entries({'zh-CN':'zh','zh-TW':'zh','en-US':'en',ja:'en'}))
    assert.equal(resolveLang('auto',[code]),want);
  assert.equal(resolveLang('auto',['ja','zh-HK']),'zh');
  assert.equal(resolveLang('zh',['en-GB']),'zh');
  const seen=[],stop=onLangChange(lang=>seen.push(lang));
  try {
    setLang('en'); setLang('en');
    assert.equal(getLang(),'en');
    assert.equal(t('app.found',{size:1}),'1 schema found');
    assert.equal(t('app.found',{size:1234,items:true}),'1,234 items found');
    assert.equal(t('scan.template',1),'Local templates for 1 cell');
    assert.equal(percentText(.976,1),'97.6%');
    assert.equal(dateText(1000,true),new Date(1000).toLocaleString('en-US'));
  } finally {stop();setLang('zh');}
  assert.deepEqual(seen,['en']);
});

test('i18n · English terminology, chip labels and section headings',()=>{
  setLang('en');
  try {
    assert.deepEqual(Object.values(categories),['Weapons','Weapon Mods','Implants','Cores','Backpacks','Consumables','Equipment','Keys']);
    assert.deepEqual(Object.keys(categories).map(k=>shortCategory(k)),['Weapons','Mods','Implants','Cores','Packs','Consumables','Equipment','Keys']);
    assert.deepEqual(Object.values(rarities),['Standard','Enhanced','Deluxe','Superior','Prestige','Unknown']);
    assert.deepEqual(Object.values(tiers),['Confirmed','In Current Data','Unverified','Default Unlock']);
    assert.deepEqual(Object.values(schemaLabels),['Has Schema','No Schema','Unavailable']);
    assert.deepEqual(Object.values(subcategories.weapon_mod),['Chip','Optic','Generator','Magazine','Muzzle','Foregrip','Specialized']);
    assert.deepEqual(Object.values(subcategories.implant),['Head','Torso','Legs','Shield']);
    const shells=['Assassin','BISHOP','Destroyer','Recon','Sentinel','Thief','Triage','Vandal'];
    assert.deepEqual(Object.values(subcategories.core),shells);
    const titles=cat=>Object.keys(subcategories[cat]).map(sub=>groupTitle(cat,sub));
    assert.deepEqual(titles('core'),shells.map(s=>s+' Cores'));
    assert.deepEqual(titles('implant'),['Head Implants','Torso Implants','Leg Implants','Shield Implants']);
    assert.deepEqual(titles('weapon_mod'),['Weapon Chip Mods','Weapon Optic Mods','Weapon Generator Mods','Weapon Magazine Mods','Weapon Muzzle Mods','Weapon Foregrip Mods','Specialized Weapon Mods']);
    assert.deepEqual(Object.values(implantStats),['Heat Capacity','Agility','Loot Speed','Melee Damage','Prime Recovery','Tactical Recovery','Self-Repair Speed','Finisher Siphon','Revive Speed','Hardware','Firewall','Fall Resistance','Ping Duration']);
    const index=indexItems(liveData.items);
    for (const term of ['m77','foregrip','sch-4','implants','Weapon Mods','BISHOP Cores','独行侠','duxingxia','dxX','Pistols','Dire Marsh'])
      assert.ok(search(index,term,defaults()).items.length,term);
  } finally {setLang('zh');}
});

test('i18n · export, replace and merge, language never syncs in either direction',async()=>{
  const local=defaults(),incoming=defaults();
  assert.equal(local.settings.lang,'auto');
  incoming.settings.lang='en';
  incoming.settings.reduceMotion='always';
  const lookup=new Map();
  const parsed=parseState(makeExport(incoming,'test').json);
  assert.equal(parsed.settings.reduceMotion,'always');
  assert.equal(applyImport(local,parsed,'merge',lookup).next.settings.reduceMotion,'system');
  assert.equal(applyImport(local,parsed,'replace',lookup).next.settings.reduceMotion,'always');
  assert.equal(parsed.settings.lang,'en');
  assert.equal(applyImport(local,parsed,'merge',lookup).next.settings.lang,'auto');
  assert.equal(applyImport(local,parsed,'replace',lookup).next.settings.lang,'en');
  assert.throws(()=>parseState(JSON.stringify({ ...incoming,settings:{lang:'fr'} })));
  let next=incoming;
  const storage={getItem:()=>null,setItem(){}};
  const queue=collectionQueue({async call(path){
    assert.equal(path,'/collection');
    return {rev:1,state:{settings:{lang:{value:'zh',at:10},reduceMotion:{value:'system',at:11},showGone:{value:true,at:20}}}};
  }},'test',()=>next,state=>next=state,storage);
  queue.initialize(true);
  assert.equal(queue.pending(),0);
  await queue.flush();
  assert.equal(next.settings.lang,'en');
  assert.equal(next.settings.reduceMotion,'always');
  assert.equal(next.settings.showGone,true);
});

test('i18n · build translates all reasons and evidence and rejects missing mappings',()=>{
  const data=JSON.parse(read('tools/data-pipeline/unpack/i18n-en.json'));
  const review=JSON.parse(read('web/data/review.json'));
  const items=liveData.items.filter(i=>i.sch);
  assert.equal(items.filter(i=>i.sch_reason_en).length,463);
  for (const item of items) {
    assert.equal(item.sch_reason_en,data.reason[item.sch_reason]);
    for(const line of review.items[item.id].basis) {
      assert.ok(translations.lines[line]);
      assert.doesNotMatch(translations.lines[line],han);
    }
  }
  assert.deepEqual(translateReview(structuredClone(items),review,data),translations);
  for (const group of ['reason','basis','routes','evidence_verdict']) {
    assert.throws(()=>translateReview(structuredClone(items),review,{...data,[group]:{}}),/缺少英文对照/);
  }
});

test('i18n · server errors use codes and preserve messages without codes',async()=>{
  setLang('en');
  try {
    const api=adapter('cloud',async path=>({ok:false,json:async()=>({error:{message:'登录失败',code:path.endsWith('login')?'unauthorized':undefined}})}));
    await assert.rejects(api.call('/login'),/Incorrect ID or PIN/);
    await assert.rejects(api.call('/unknown'),/登录失败/);
  } finally {setLang('zh');}
});

test('i18n · title stack reuses unscaled Archivo and narrow CSS keeps counts visible',()=>{
  const tokens=read('web/src/styles/tokens.css'),css=read('web/src/styles/app.css');
  const face=tokens.match(/@font-face \{ font-family:"Archivo Title";[^}]+\}/)[0];
  assert.match(face,/archivo\/archivo\.woff2/);
  assert.doesNotMatch(face,/size-adjust/);
  assert.match(tokens,/--font-title: "Noto Sans SC", "Archivo Title"/);
  assert.match(tokens,/:root:lang\(en\).*--font-title:"Archivo Title"/);
  assert.match(css,/\.lang-choice,\.lang-flip \{ width:44px; height:44px/);
  assert.match(css,/max-width:539\.98px[^]*?\.lang-choice \{ display:none/);
  assert.match(css,/\.band-name,\.subgroup-name .*text-overflow:ellipsis/);
  assert.match(css,/\.band-count,\.band-no \{ flex:none/);
  assert.match(css,/\.pair>\*.*white-space:normal/);
});
