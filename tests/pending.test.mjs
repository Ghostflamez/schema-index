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

async function panel(t,rar='Enhanced') {
  installDOM(t);
  globalThis.Option=class extends Element {constructor(){super('option');}};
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
  showResults(root,blocks,state,()=>false,()=>{},find);
  return {root,rows,$,click,type,press,state,summary:()=>summarize(blocks,state.owned)};
}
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
