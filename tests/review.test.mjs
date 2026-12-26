import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {applyReview} from '../tools/schema-status.mjs';
import {liveData} from './catalog-fixture.mjs';
import {defaults,isGone,isUnobtainable,manualReview,setReview,validate,applyImport,makeExport,parseState} from '../web/src/store.js';
import {indexItems,search,statistics,readFilters,reviewGroups} from '../web/src/search.js';
import {searchGroups} from '../web/src/recognize/review.js';

const {items}=liveData, lookup=new Map(items.map(i=>[i.id,i])), index=indexItems(items);
const source=readFileSync(new URL('../tools/data-pipeline/unpack/review.json',import.meta.url));
const review=JSON.parse(source);
const missing=lookup.get('implant-head-checkmate-enhanced'), gun=lookup.get('weapon-m77-assault-rifle');

test('校对构建 · 独立文件逐字节一致，912 条建议有效，仅 20 条写入默认值，缺项失败',()=>{
  assert.deepEqual(readFileSync(new URL('../web/data/review.json',import.meta.url)),source);
  const rows=items.filter(i=>i.sch).map(({id,sch,no})=>({id,sch,no}));
  assert.equal(rows.length,912);
  assert.equal(applyReview(rows,review),20);
  assert.equal(items.filter(i=>Object.hasOwn(i,'gone')).length,20);
  for(const row of rows) {
    const item=lookup.get(row.id), entry=review.items[row.id];
    assert.equal(row.no,item.no);
    assert.equal(item.gone,entry.suggest==='absent'?true:undefined);
    assert.ok(!('evidence' in item || 'basis' in item || 'suggest' in item));
    assert.ok(entry.basis.every(line=>typeof line==='string'));
    for(const link of entry.evidence || []) {
      assert.ok(link.note);
      if (!['','（任务说明：用户实机确认）'].includes(link.url)) assert.match(link.url,/^https?:\/\//);
    }
  }
  assert.throws(()=>applyReview(rows,{items:{}}),/缺少校对条目/);
});

test('校对存储 · 反向覆盖、建议恢复、未知编号与旧版本导入，合并和替换后仍可撤销',()=>{
  const old=defaults();
  delete old.gone;delete old.unobtainable;delete old.settings.showGone;
  assert.deepEqual(validate(old),defaults());
  for(const field of ['gone','unobtainable']) assert.throws(()=>validate({...old,[field]:{id:1}}),/布尔/);
  const s=setReview(setReview(defaults(),missing,false),gun,true);
  assert.equal(s.gone[missing.id],false);
  assert.equal(manualReview(s,missing),true);
  s.settings.showGone=true;
  s.unobtainable[missing.id]=true;
  assert.equal(isUnobtainable(s,missing),false);
  s.gone.unknown=false;s.unobtainable.unknown=true;
  const input=parseState(makeExport(s,liveData.version).json);
  assert.equal(input.settings.showGone,true);
  for(const mode of ['merge','replace']) {
    const {next}=applyImport(defaults(),input,mode,lookup);
    assert.deepEqual(next.gone,s.gone);
    assert.deepEqual(next.unobtainable,s.unobtainable);
    assert.equal(isGone(next,missing),false);
    assert.equal(isUnobtainable(next,gun),true);
    const cleared=setReview(setReview(next,missing,true),gun,false);
    assert.equal(manualReview(cleared,missing),false);
    assert.ok(!(missing.id in cleared.gone || gun.id in cleared.unobtainable));
    const reset=defaults();
    reset.gone[missing.id]=true;reset.unobtainable[gun.id]=false;
    const merged=applyImport(next,reset,mode,lookup).next;
    assert.ok(!(missing.id in merged.gone || gun.id in merged.unobtainable));
  }
});

test('校对检索 · 三种隐藏提示独立，临时显示不改设置，识别仍能搜到，手动不可获取移出进度',()=>{
  const s=defaults();
  s.legacy[missing.id]=true;
  const find=(...args)=>search(index,'sch-440',s,undefined,...args);
  assert.deepEqual(find(),{items:[],hidden:1,hiddenUnavailable:1,hiddenGone:1});
  for(const flags of [[true,true,false],[true,false,true],[false,true,true]]) assert.deepEqual(find(...flags).items,[]);
  assert.deepEqual(find(true,true,true).items,[missing]);
  assert.deepEqual(searchGroups(index,i=>[i],s,'sch-440','implant'),[[missing]]);
  assert.equal(s.settings.showGone,false);
  s.settings.showLegacy=s.settings.showUnavailable=true;
  assert.deepEqual(find().items,[]);
  s.settings.showGone=true;
  assert.deepEqual(find().items,[missing]);
  s.owned[gun.id]=1;
  const marked=setReview(s,gun,true);
  assert.deepEqual(statistics(items,marked).all,{owned:0,total:448});
  assert.deepEqual(statistics(items,setReview(marked,gun,false)).all,{owned:1,total:449});
  assert.deepEqual(search(index,'m77',marked,readFilters({sch:['blocked']})).items,[gun]);
  marked.settings.showUnavailable=false;
  assert.equal(search(index,'m77',marked).hiddenUnavailable,1);
  s.gone[gun.id]=true;
  assert.deepEqual(statistics(items,s).all,{owned:0,total:448});
});

test('校对清单 · 按范围和建议分组，手动记录单列，支持编号与拼音',()=>{
  const s=defaults();
  const counts=(scope,state=s,text='')=>Object.values(reviewGroups(index,review.items,state,scope,text)).map(g=>g.length);
  assert.deepEqual(counts('item'),[217,20,226,0]);
  assert.deepEqual(counts('schema'),[449,0,0,0]);
  assert.deepEqual(counts('all'),[666,20,226,0]);
  assert.deepEqual(counts('item',setReview(s,missing,false)),[217,19,226,1]);
  assert.deepEqual(counts('all',s,'sch-440'),[0,1,0,0]);
  assert.ok(reviewGroups(index,review.items,s,'all',gun.pyi).unknown.includes(gun));
});
