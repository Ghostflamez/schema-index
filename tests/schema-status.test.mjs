import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {applySchemaStatus} from '../tools/schema-status.mjs';
import {liveData} from './catalog-fixture.mjs';
import {defaults,applyImport,makeExport,parseState,validate} from '../web/src/store.js';
import {indexItems,readFilters,search,statistics} from '../web/src/search.js';
import {searchGroups} from '../web/src/recognize/review.js';

const {items}=liveData;
const index=indexItems(items);
const report=JSON.parse(readFileSync(new URL('../tools/data-pipeline/unpack/schema-status.json',import.meta.url)));
const scar=items.find(i=>i.id==='weapon-v75-scar');
const plain=items.find(i=>i.zh==='明目张胆');
const unavailable=items.filter(i=>i.sch && i.sch!=='schema');

test('方案构建 · 原文、四类数量和全部编号一致，默认武器无字段，缺项报错，多余项告警',()=>{
  const rows=items.filter(i=>i.tier!=='default').map(({id,no})=>({id,no}));
  const warnings=[];
  assert.deepEqual(applySchemaStatus(rows,report,msg=>warnings.push(msg)),{schema:449,none:461,blocked:1,legacy:1});
  assert.deepEqual(warnings,[]);
  assert.equal(String(liveData.schemaBuild),'27320986');
  const byId=new Map(items.map(i=>[i.id,i]));
  for(const {id,no,sch,sch_reason} of rows) {
    const item=byId.get(id);
    assert.equal(item.no,no);
    assert.equal(item.sch,sch);
    assert.equal(item.sch_reason,sch_reason);
    assert.equal('sch_reason' in item,sch!=='schema');
    if(sch!=='schema') assert.equal(sch_reason,report.items[id].reason);
    assert.ok(!('routes' in item));
  }
  for(const i of items.filter(i=>i.tier==='default')) assert.ok(!('sch' in i || 'sch_reason' in i));
  assert.throws(()=>applySchemaStatus([{id:'missing'}],{items:{}}),/缺少方案状态：missing/);
  applySchemaStatus([],{items:{extra:{}}},msg=>warnings.push(msg));
  assert.deepEqual(warnings,['方案状态包含未知 id：extra']);
});

test('方案检索 · 两类隐藏条件独立，单次显示不改变设置，识别手选仍能检索完整目录',()=>{
  const s=defaults();
  assert.equal(search(index,'',s).items.length,456);
  assert.equal(search(index,'明目张胆',s).hiddenUnavailable,3);
  s.legacy[scar.id]=true;
  const find=(old=false,show=false)=>search(index,'V75 SCAR',s,undefined,old,show);
  assert.deepEqual(find(),{items:[],hidden:1,hiddenUnavailable:1,hiddenGone:0});
  assert.deepEqual(find(true).items,[]);
  assert.deepEqual(find(false,true).items,[]);
  assert.deepEqual(find(true,true).items,[scar]);
  assert.deepEqual(searchGroups(index,i=>[i],s,'V75 SCAR','weapon'),[[scar]]);
  assert.equal(s.settings.showUnavailable,false);
  s.settings.showLegacy=true;
  assert.deepEqual(find().items,[]);
  s.settings.showLegacy=false;
  s.settings.showUnavailable=true;
  assert.deepEqual(find().items,[]);
  s.settings.showLegacy=true;
  const byStatus=(...sch)=>search(index,'',s,readFilters({sch})).items;
  assert.equal(byStatus('none').length,441);
  s.settings.showGone=true;
  assert.equal(byStatus('schema').length,449);
  assert.equal(byStatus('none').length,461);
  assert.deepEqual(byStatus('blocked').map(i=>i.sch),['blocked','legacy']);
  assert.equal(byStatus('none','blocked').length,463);
});

test('方案统计 · 已拥有所有不可获取项仍不改变任何统计，旧物品只扣可用方案',()=>{
  const s=defaults(), original=statistics(items,s);
  assert.deepEqual(original.all,{owned:0,total:449});
  for(const item of unavailable) s.owned[item.id]=1;
  for(const show of [true,false]) {
    s.settings.showUnavailable=s.settings.showLegacy=show;
    assert.deepEqual(statistics(items,s),original);
    assert.deepEqual(statistics(search(index,'',s).items,s),original);
    assert.deepEqual(statistics(unavailable,s),statistics([],s));
  }
  s.legacy[items.find(i=>i.sch==='schema').id]=true;
  assert.deepEqual(statistics(items,s).all,{owned:0,total:448});
});

test('状态导入 · 旧版默认关闭，替换还原开关，合并沿用本机设置，两种模式都保留隐藏项记录',()=>{
  const s=defaults();
  delete s.settings.showUnavailable;
  assert.equal(validate(s).settings.showUnavailable,false);
  s.settings.showUnavailable=1;
  assert.throws(()=>validate(s),/showUnavailable/);
  s.settings.showUnavailable=true;
  s.owned={[scar.id]:123,[plain.id]:234};
  s.names[plain.id]='自定义名称';
  s.legacy[plain.id]=true;
  const imported=parseState(makeExport(s,liveData.version).json);
  const lookup=new Map(items.map(i=>[i.id,i]));
  assert.deepEqual(applyImport(defaults(),imported,'replace',lookup).next,s);
  assert.deepEqual(applyImport(defaults(),imported,'merge',lookup).next,{...s,settings:defaults().settings});
});
