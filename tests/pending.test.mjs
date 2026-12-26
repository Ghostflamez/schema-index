import test from 'node:test';
import assert from 'node:assert/strict';
import {liveData} from './catalog-fixture.mjs';
import {installDOM,Element} from './mock-dom.mjs';
import {recognitionDB} from './mock-recognition-db.mjs';
import {buildNameGroups} from '../web/src/data.js';
import {indexItems} from '../web/src/search.js';
import {defaults} from '../web/src/store.js';
import {trainingCrop} from '../web/src/recognize/match.js';
import {searchGroups,summarize} from '../web/src/recognize/review.js';
import {maxSamples,countSamples,saveSamples,deleteSamples,loadTemplates} from '../web/src/recognize/templates.js';

const {items}=liveData;
const index=indexItems(items);
const groups=buildNameGroups(items);
const members=item=>groups.get(item.id)??[item];
const scope='implant/Leg';
const duck=items.find(i=>i.en==='Duck and Cover' && i.rar==='Enhanced');
const gift=items.find(i=>i.en==='Parting Gift' && i.rar==='Enhanced');
const drive=items.find(i=>i.en==='Overdrive' && i.rar==='Deluxe');
const find=(text,range)=>searchGroups(index,members,defaults(),text,range);

test('待确认搜索按区块或全库检索，中文、英文、全拼、首字母、别名、本地名和最多八组',()=>{
  assert.deepEqual(find('暴徒','core/Vandal').slice(0,4).map(group=>group[0].no),[739,751,910,756]);
  for (const word of [duck.zh,duck.en,duck.py,duck.pyi]) {
    const result=find(word,scope);
    assert.ok(word && result[0].includes(duck));
    assert.equal(result[0].length,members(duck).length);
  }
  assert.equal(find('M77',scope).length,0);
  assert.equal(find('M77','')[0][0].id,'weapon-m77-assault-rifle');
  const hits=find('腿部',scope);
  assert.equal(hits.length,8);
  assert.equal(new Set(hits.map(g=>g[0].en)).size,8);
  assert.ok(hits.flat().every(item=>item.sub==='Leg'));
  const state=defaults();
  state.names[duck.id]='测试本地名';
  assert.deepEqual(searchGroups(index,members,state,'测试本地名',scope),[members(duck)]);
});

async function panel(t,rar='Enhanced',configure=()=>{}) {
  installDOM(t);
  globalThis.Option=class extends Element {constructor(text,value){super('option');this.textContent=text;this.value=value;}};
  t.after(()=>delete globalThis.Option);
  const {showResults}=await import('../web/src/ui/recognition.js');
  const root=document.body;
  const state=defaults();
  const rows=[duck,gift,drive].map((item,i)=>({
    cell:{thumb:new Element('canvas'),rar:i===1?rar:item.rar,free:i===1},
    high:i!==1,source:i===1?'candidate':'auto',scope,item,rar:item.rar,checked:true,
    choices:[{variants:members(item)}],choice:0
  }));
  const blocks=[{scope,rows,cells:rows}];
  configure(rows,state,blocks);
  const $=selector=>root.querySelector(selector);
  const click=label=>root.querySelectorAll('button').find(b=>b.text===label).click();
  const type=text=>{
    const input=$('.scan-pending input');
    input.value=text;
    input.oninput();
    return input;
  };
  const press=(node,key)=>{
    let prevented=false;
    node.onkeydown({key,preventDefault(){prevented=true;}});
    assert.ok(prevented);
  };
  const submissions=[];
  showResults(root,blocks,state,(items,samples)=>submissions.push({items,samples}),()=>{},find);
  return {root,rows,$,click,type,press,state,submissions,summary:()=>summarize(blocks,state.owned)};
}

test('已拥有开关按物品去重并优先提醒低置信度，展开后原区块原位展示，无新增勾选或自动样本',async t=>{
  const starter=items.find(i=>i.tier==='default');
  const {root,$,rows}=await panel(t,'Enhanced',(rows,state,blocks)=>{
    state.owned[gift.id]=3;
    const a={...rows[2],item:starter,choices:[{variants:[starter]}],rar:'',cell:{thumb:new Element('canvas')}};
    const duplicate={...rows[1],high:true,cell:{thumb:new Element('canvas')}};
    const second=[a,{...a,cell:{thumb:new Element('canvas')}},duplicate];
    blocks.push({scope:'weapon',rows:second,cells:second});
  });
  const toggle=$('.scan-visibility button');
  assert.equal(toggle['aria-checked'],'false');
  assert.equal(toggle.text,'显示已拥有的格子（2）');
  assert.equal($('.scan-visibility .caution').text,'其中 1 格置信度低，建议核对');
  assert.match($('.scan-summary').text,/已拥有 1 件，默认解锁或其他 1 件（不显示），重复 2 格/);
  assert.equal(root.querySelectorAll('.scan-result').length,2);
  toggle.click();
  assert.equal(toggle['aria-checked'],'true');
  assert.doesNotMatch($('.scan-summary').text,/不显示/);
  const [first,second]=root.querySelectorAll('.scan-section');
  assert.deepEqual(first.querySelectorAll('canvas'),rows.map(r=>r.cell.thumb));
  const low=first.querySelectorAll('.scan-result')[1];
  assert.match(low.text,/低置信度.*已拥有.*都不是/);
  assert.ok(low.querySelector('.scan-correct select'));
  assert.equal(low.querySelector('input'),null);
  assert.equal(second.querySelectorAll('.scan-result').length,1);
  assert.match(second.text,/默认解锁.*报告错误/);
  assert.equal(second.querySelector('input'),null);
  assert.equal($('.primary').text,'标记为已拥有（2）');
  assert.equal($('.scan-footer small').hidden,true);
  toggle.click();
  assert.equal(root.querySelectorAll('.scan-result').length,2);
});

test('沿用已保存的开关，已拥有行报告错误可撤回，手动确认后收起仍可单独提交校正',async t=>{
  const {rows,$,click,type,press,submissions}=await panel(t,'Enhanced',(rows,state)=>{
    state.settings.showOwnedCells=true;
    state.owned[duck.id]=state.owned[gift.id]=42;
    rows.splice(1);
  });
  assert.equal($('.scan-visibility button')['aria-checked'],'true');
  assert.equal($('.scan-visibility .caution').hidden,true);
  assert.equal($('.primary').disabled,true);
  click('报告错误');
  click('撤回');
  assert.match($('.scan-result').text,/已拥有.*报告错误/);
  click('报告错误');
  press(type(gift.en),'Enter');
  $('.scan-visibility button').click();
  assert.match($('.scan-result').text,/已拥有 · 已校正/);
  assert.equal($('.primary').text,'提交校正（1 条样本）');
  $('.primary').click();
  assert.deepEqual(submissions,[{items:[],samples:[rows[0]]}]);
});

test('低置信度已拥有行改选候选、稀有度可单独提交校正，改选到未拥有后可勾选新增',async t=>{
  const {root,rows,$,submissions}=await panel(t,'Enhanced',(rows,state)=>{
    rows.splice(2);rows.shift();
    rows[0].choices.push({variants:members(duck)});
    state.owned[gift.id]=state.owned[duck.id]=42;
    state.owned[members(duck).find(i=>i.rar==='Deluxe').id]=42;
  });
  $('.scan-visibility button').click();
  root.querySelectorAll('.scan-choices button')[1].click();
  assert.equal(rows[0].item,duck);
  assert.equal($('.primary').text,'提交校正（1 条样本）');
  assert.equal($('.scan-visibility .caution').hidden,true);
  const select=rar=>{
    const picker=$('.scan-correct select');
    picker.value=rar;
    picker.onchange();
  };
  select('Deluxe');
  assert.match($('.scan-main').text,/豪华.*已拥有 · 已校正/);
  $('.primary').click();
  assert.deepEqual(submissions[0],{items:[],samples:rows});
  select('Superior');
  assert.equal($('.primary').text,'标记为已拥有（1）');
  const box=$('.scan-main input');
  assert.ok(box.checked);
  box.checked=false;box.onchange();
  assert.equal($('.primary').disabled,true);
  box.checked=true;box.onchange();
  $('.primary').click();
  assert.deepEqual(submissions[1],{items:[rows[0].item],samples:rows});
});

test('默认解锁高置信度行报告错误并手动改为未拥有，收起开关后仍可新增',async t=>{
  const starter=items.find(i=>i.tier==='default');
  const {rows,$,click,type,press,submissions}=await panel(t,'Enhanced',(rows,state)=>{
    rows.splice(1);
    Object.assign(rows[0],{item:starter,rar:'',scope:'weapon',choices:[{variants:[starter]}]});
    state.settings.showOwnedCells=true;
  });
  click('报告错误');
  click('全库');
  press(type(duck.en),'Enter');
  $('.scan-visibility button').click();
  assert.equal(rows[0].item,duck);
  assert.ok($('.scan-main input').checked);
  assert.equal($('.scan-footer small').text,'并提交 1 条校正样本');
  $('.primary').click();
  assert.deepEqual(submissions,[{items:[duck],samples:rows}]);
});

test('默认解锁低置信度行也可改选默认武器，只提交校正样本',async t=>{
  const starters=items.filter(i=>i.tier==='default');
  const {root,rows,$,submissions}=await panel(t,'Enhanced',(rows,state)=>{
    rows.splice(2);rows.shift();
    Object.assign(rows[0],{item:starters[0],rar:'',choices:starters.slice(0,2).map(i=>({variants:[i]}))});
    state.settings.showOwnedCells=true;
  });
  assert.match($('.scan-main').text,/默认解锁/);
  assert.equal($('.primary').disabled,true);
  root.querySelectorAll('.scan-choices button')[1].click();
  assert.equal(rows[0].item,starters[1]);
  assert.match($('.scan-main').text,/默认解锁 · 已校正/);
  $('.primary').click();
  assert.deepEqual(submissions,[{items:[],samples:rows}]);
});

test('高置信度及本机模板可报告错误，直接撤回恢复勾选，忽略或待确认不提交',async t=>{
  const {root,rows,$,click,type,press,summary}=await panel(t,'Enhanced',rows=>{
    rows[0].learned=true;
    rows[1].checked=false;
    rows[2].checked=false;
  });
  assert.equal(root.querySelectorAll('.scan-reselect').length,2);
  assert.match($('.scan-result').text,/本机模板.*报告错误/);
  click('报告错误');
  assert.deepEqual(summary().pending,[rows[0]]);
  assert.equal($('.primary').disabled,true);
  assert.deepEqual(summary().samples,[]);
  click('撤回');
  assert.equal(rows[0].checked,true);
  assert.equal(rows[0].source,'auto');
  assert.equal(summary().correctedCount,0);
  root.querySelectorAll('.scan-reselect')[1].click();
  click('撤回');
  assert.equal(rows[2].checked,false);
  click('报告错误');
  click('忽略');
  assert.deepEqual(summary().samples,[]);
  click('撤回');
  press(type(gift.en),'Enter');
  assert.equal($('.scan-reselect').text,'改选');
  assert.equal(summary().correctedCount,1);
  assert.deepEqual(summary().samples,[rows[0]]);
  assert.equal($('.primary').text,'标记为已拥有（1）');
  assert.equal($('.scan-footer small').text,'并提交 1 条校正样本');
});

test('候选与稀有度可以校正到已拥有，混合提交分别统计，零新增时仅提交校正',async t=>{
  const {root,rows,$,summary,submissions}=await panel(t,'Enhanced',(rows,state)=>{
    rows[1].choices.push({variants:members(duck)});
    rows[1].checked=false;
    for(const item of members(duck)) state.owned[item.id]=11;
  });
  // The original owned high-confidence hit stays hidden.
  assert.equal(root.querySelectorAll('.scan-result').length,2);
  const candidate=root.querySelectorAll('.scan-choices button')[1];
  assert.ok(!candidate.disabled);
  assert.match(candidate.text,/已拥有/);
  candidate.click();
  assert.equal(rows[1].item,duck);
  assert.equal(rows[1].checked,false);
  assert.equal($('.scan-result').querySelector('input'),null);
  assert.match($('.scan-result').text,/已拥有 · 已校正/);
  assert.equal(summary().existing,1);
  assert.equal($('.primary').text,'标记为已拥有（1）');
  assert.equal($('.scan-footer small').text,'并提交 1 条校正样本');
  $('.primary').click();
  assert.deepEqual(submissions[0].items,[drive]);
  assert.deepEqual(submissions[0].samples,[rows[1],rows[2]]);
  const selector=$('.scan-correct select');
  assert.match(selector.text,/豪华 · 已拥有/);
  selector.value='Deluxe';
  selector.onchange();
  assert.equal(rows[1].item.rar,'Deluxe');
  assert.equal(rows[1].checked,false);
  const last=root.querySelectorAll('.scan-main input').at(-1);
  last.checked=false;
  last.onchange();
  assert.equal($('.primary').text,'提交校正（1 条样本）');
  assert.equal($('.primary').disabled,false);
  assert.equal($('.scan-footer small').hidden,true);
  $('.primary').click();
  assert.deepEqual(submissions[1],{items:[],samples:[rows[1]]});
});

test('待确认搜索和手选稀有度标注已拥有，同一物品的不同已确认格子分别写样本',async t=>{
  const {root,rows,$,type,click,press,summary,submissions}=await panel(t,'',(rows,state)=>{
    state.owned[gift.id]=12;
    rows[1].item=undefined;
    rows[1].checked=false;
    rows[2].checked=false;
  });
  click('报告错误');
  type(gift.en);
  assert.match($('.pending-option').text,/已拥有/);
  $('.pending-option').click();
  click('都不是');
  press(type(gift.en),'Enter');
  const variant=root.querySelectorAll('.pending-option').find(n=>n.text.includes('强化'));
  assert.match(variant.text,/已拥有/);
  variant.click();
  assert.equal(summary().existing,1);
  assert.equal(summary().correctedCount,2);
  assert.equal($('.primary').text,'提交校正（2 条样本）');
  $('.primary').click();
  assert.deepEqual(submissions[0],{items:[],samples:[rows[0],rows[1]]});
  click('改选');
  assert.equal(summary().correctedCount,1);
  click('撤回');
  assert.equal(summary().correctedCount,2);
});

test('低置信度未确认、仅取消勾选或撤回误报均不产生校正',async t=>{
  const {$,click,summary,submissions}=await panel(t,'Enhanced',rows=>{
    for(const row of rows) row.checked=false;
  });
  click('报告错误');
  click('撤回');
  assert.equal($('.primary').disabled,true);
  assert.equal(summary().correctedCount,0);
  $('.primary').click();
  assert.deepEqual(submissions,[]);
});

test('候选改到已确认的同一物品时标记去重，两格都提交，未分级武器仍能选中',async t=>{
  const weapon=items.find(item=>!item.rar && item.tier!=='default');
  const {root,rows,$,submissions}=await panel(t,'Enhanced',(rows,state)=>{
    rows[1].choices.push({variants:members(duck)},{variants:[weapon]});
    state.owned[weapon.id]=100;
    rows[2].checked=false;
  });
  root.querySelectorAll('.scan-choices button')[1].click();
  $('.primary').click();
  assert.deepEqual(submissions[0],{items:[duck],samples:[rows[0],rows[1]]});
  root.querySelectorAll('.scan-choices button')[2].click();
  assert.equal(rows[1].item,weapon);
  assert.equal(rows[1].checked,false);
  assert.match(root.text,/已拥有 · 已校正/);
});
test('都不是移到末尾并取消计数，忽略可撤回，键盘确认回原位并改选',async t=>{
  const {root,rows,$,click,type,press,summary}=await panel(t);
  assert.equal($('.scan-queue'),null);
  click('都不是');
  assert.equal(rows[1].checked,false);
  assert.equal($('.primary').text,'标记为已拥有（2）');
  assert.ok($('.scan-summary').text.includes('待确认 1 格'));
  assert.equal($('.scan-queue').parent.lastChild,$('.scan-queue'));
  assert.ok($('.scan-pending').text.includes('免费 · 强化'));
  assert.equal(document.activeElement,$('.scan-pending input'));
  click('忽略');
  assert.equal($('.scan-queue'),null);
  assert.equal(summary().selected.length,2);
  click('撤回');
  assert.ok($('.scan-queue'));
  type('M77');
  assert.equal($('.pending-option'),null);
  click('全库');
  assert.match($('.pending-option').text,/M77/);
  click('全库');
  assert.equal($('.pending-option'),null);
  const input=type('腿部');
  press(input,'ArrowDown');
  assert.equal(root.querySelectorAll('.pending-option')[1]['aria-selected'],'true');
  press(input,'ArrowUp');
  type(gift.en);
  press(input,'Enter');
  assert.equal($('.scan-queue'),null);
  const lines=root.querySelectorAll('.scan-result');
  assert.equal(lines.length,3);
  assert.ok(lines[1].text.includes('手动'));
  assert.equal(lines[1].querySelector('input').checked,true);
  assert.equal(summary().selected[1].item,gift);
  assert.equal($('.primary').text,'标记为已拥有（3）');
  click('改选');
  assert.equal(summary().pending.length,1);
});
test('手动指定与第一行重复或已有的物品会提示，标记按 id 去重',async t=>{
  const {root,rows,click,type,press,state,summary}=await panel(t);
  click('都不是');
  press(type(duck.en),'Enter');
  assert.match(root.text,/与第 1 行重复/);
  assert.equal(summary().selected.length,2);
  assert.equal(summary().added,2);
  assert.equal(summary().selected[0],rows[1]);
  click('改选');
  state.owned[gift.id]=99;
  press(type(gift.en),'Enter');
  assert.match(root.text,/已拥有/);
  assert.equal(summary().existing,1);
  assert.equal(summary().selected.length,2);
  assert.equal(rows[1].checked,false);
  assert.equal(summary().added,2);
});
for (const rar of ['','Enhanced']) test('识别稀有度'+(rar?'在组中缺失':'未知')+'时要求选择现有稀有度',async t=>{
  const {root,rows,$,click,type,press}=await panel(t,rar);
  click('都不是');
  if (!rar) assert.match($('.scan-pending').text,/未知/);
  press(type(drive.en),'Enter');
  assert.equal(root.querySelectorAll('.pending-option').length,members(drive).length);
  assert.equal(rows[1].checked,false);
  const options=$('.pending-options');
  press(options,'ArrowDown');
  press(options,'Enter');
  assert.equal(rows[1].item,members(drive)[1]);
  assert.ok(rows[1].checked);
});
test('训练裁剪保留完整格子，遮挡色块和 ×，宽格上下居中填充背景灰度',()=>{
  for (const width of [64,128]) {
    const data=new Uint8Array(width*64*4);
    for (let y=0;y<64;y++) for (let x=0;x<width;x++) {
      const v=(x<10 && (y<10 || y>54)) || (x>=width/2 && x<width/2+6 && y>=32 && y<38)?255:30;
      data.set([v,v,v,255],(y*width+x)*4);
    }
    const gray=trainingCrop({width,height:64,data});
    assert.ok(gray instanceof Uint8Array);
    assert.equal(gray.length,4096);
    assert.equal(gray.filter(v=>v!==30).length,width===64?36:9);
    assert.equal(gray[32*64+32],255);
    if (width===64) {
      data.fill(255,0,width*18*4);
      assert.deepEqual(trainingCrop({width,height:64,data},true),gray);
    }
  }
});

test('升级 v1.7 保留已有模板，训练样本优先淘汰最旧 auto，再按插入顺序淘汰',async t=>{
  const db=recognitionDB(t,{id:duck.id,bytes:new Uint8Array([255,0])});
  const templates=await loadTemplates();
  assert.equal(templates[0].id,duck.id);
  assert.equal(await countSamples(),0);
  assert.equal(maxSamples,5000);
  const store=db.samples;
  for (let i=1;i<=5000;i++) store.add({source:[2,4,6].includes(i)?'auto':'candidate'});
  const row={source:'manual',item:gift,cell:{gray:new Uint8Array(4096),wide:false},scope};
  const keys=await saveSamples([row,row],123);
  assert.deepEqual(keys,[5001,5002]);
  assert.equal(await countSamples(),5000);
  assert.deepEqual([...store.values.keys()].slice(0,4),[1,3,5,6]);
  const batch=await saveSamples([row,row],124);
  assert.deepEqual([...store.values.keys()].slice(0,4),[3,5,7,8]);
  const sample=store.values.get(5001);
  assert.equal(sample.en,gift.en);
  assert.equal(sample.shape,'square');
  await deleteSamples(batch);
  assert.equal(await countSamples(),4998);
  assert.ok(store.values.has(5001) && !store.values.has(5003));
});
