import test from 'node:test';
import assert from 'node:assert/strict';
import {recognizeFixtures} from './recognition-fixture.mjs';
import {sections,rarity} from '../web/src/recognize/grid.js';
import {match,quantize,unpack} from '../web/src/recognize/match.js';
import {readTitles} from '../web/src/recognize/ocr.js';
import {titleScope} from '../web/src/recognize/titles.js';
import {learn,loadTemplates,clearTemplates,maxTemplates} from '../web/src/recognize/templates.js';
import {batchOwned,choose,summarize} from '../web/src/recognize/review.js';
import {installDOM,Element} from './mock-dom.mjs';

const shots=recognizeFixtures();
const blocks=shots.flatMap(s=>s.blocks);
const leg=blocks.at(-1);
const first=blocks[0].rows[0];
const low=leg.rows[9];

test('原图网格含暗色图标与鼠标遮挡格，标题位于第一行上方',()=>{
  // The actual optic rows contain 8 + 6.
  assert.deepEqual(shots.map(s=>s.blocks.map(b=>b.cells.length)),[[14,6,19],[9,5,11],[25]]);
  assert.deepEqual(blocks[0].cells.slice(8).map(c=>[c.x,c.y]),
    [25,185,345,505,665,825].map(x=>[x,240]));
  for (const b of blocks) {
    assert.ok(b.rows.every(r=>r.cell.wide===(b===leg)));
    assert.deepEqual(b.rows.map(r=>r.choices.length),b.cells.map(()=>3));
  }
});
test('缩放到一半仍保留各区块和完整格子',()=>{
  for (const {image,blocks} of shots) {
    const width=image.width>>1,height=image.height>>1;
    const data=new Uint8ClampedArray(width*height*4);
    for (let y=0;y<height;y++) for (let x=0;x<width;x++) {
      const i=(y*image.width+x)*8;
      data.set(image.data.subarray(i,i+4),(y*width+x)*4);
    }
    const found=sections({width,height,data});
    assert.deepEqual(found.map(b=>b.cells.length),blocks.map(b=>b.cells.length));
    for (const b of found) assert.equal(b.title.y+b.title.height,b.cells[0].y);
  }
});
test('逐格验证色块与免费背景，含专用模组的豪华和腿部末格的强化',()=>{
  // e/d denote free, E/D/S/P paid, in screenshot reading order.
  assert.deepEqual(blocks.map(b=>b.rows.map(({cell:c})=>c.free?c.rar[0].toLowerCase():c.rar[0]).join('')),
    ['SeeSSDSEDSDeSD','eDSDeS','EDSESDeeSDSeeSDSDSS','ESeSDDEED','DSSDS','DESdSEDSSeS','dEDDSPEDSeSeDSDEdSdSEDSDe']);
  const data=new Uint8ClampedArray(100*100*4);
  for (let i=0;i<3000;i++) data.set([176,232,5,255],i*4);
  assert.deepEqual(rarity({width:100,height:100,data}),{free:true,rar:''});
});
test('腿部植入物第 1–22 格名称正确率 ≥90%，按稀有度定位且同名组不重复',()=>{
  const expected=[['Duck and Cover',2],['Overdrive',2],['The First Law',1],['Parting Gift',3],
    ['Explosive and Melee Resistance',2],['Second Wind',3],['Lucky Looter',1],['Balancing Act',3],
    ['Frenzy Matrix',1],['Divebomb',1],['Evasive Maneuvers',3]].flatMap(([en,n])=>Array(n).fill(en));
  const rows=leg.rows.slice(1,23);
  assert.ok(rows.filter((r,i)=>r.choices[0].variants[0].en===expected[i]).length/expected.length>=.9);
  for (const row of rows) {
    assert.equal(row.item.rar,row.cell.rar);
    assert.equal(new Set(row.choices.map(c=>c.variants[0].en)).size,3);
  }
});
test('置信度双阈值与缺失稀有度，量化模板优先且不会跨稀有度误认',()=>{
  for (const b of blocks) for (const row of b.rows) {
    assert.equal(row.high,!!row.item && row.score>=.85 && row.margin>=.25);
    assert.equal(row.checked,row.high);
  }
  assert.ok(!low.high && low.score>.85);
  const bytes=quantize(low.cell.vector);
  assert.equal(bytes.byteLength,48*48*2);
  const samples=[{id:low.item.id,vector:unpack(bytes)}];
  const learned=match(low.cell,leg.library,leg.scope,samples);
  assert.equal(learned.item.id,low.item.id);
  assert.ok(learned.high && learned.learned);
  assert.ok(!match(leg.rows[10].cell,leg.library,leg.scope,samples).learned);
  const missing=match({...first.cell,rar:'Prestige'},blocks[0].library,blocks[0].scope);
  assert.ok(!missing.item && !missing.high);
});
test('模板存取只保留量化向量和识别信息，超过 2000 条淘汰最旧记录，支持清除',async t=>{
  // Model the IndexedDB request order including getAllKeys before commit.
  const values=new Map();
  let id=0;
  const store={
    add(row){values.set(++id,row);},
    getAll(){return {result:[...values.values()]};},
    getAllKeys(){
      const request={result:[...values.keys()]};
      queueMicrotask(()=>request.onsuccess());
      return request;
    },
    delete(key){values.delete(key);},
    clear(){values.clear();}
  };
  globalThis.indexedDB={open(){
    const request={result:{close(){},transaction(){
      const tx={objectStore:()=>store};
      queueMicrotask(()=>queueMicrotask(()=>tx.oncomplete()));
      return tx;
    }}};
    queueMicrotask(()=>request.onsuccess());
    return request;
  }};
  t.after(()=>delete globalThis.indexedDB);
  assert.equal(maxTemplates,2000);
  for (let i=0;i<maxTemplates;i++) store.add({id:'old'+i,bytes:new Uint8Array([1])});
  await learn([low]);
  assert.equal(values.size,2000);
  assert.equal(values.has(1),false);
  assert.deepEqual(Object.keys(values.get(2001)).sort(),['bytes','id','observed']);
  const samples=await loadTemplates();
  assert.ok(match(low.cell,leg.library,leg.scope,samples).learned);
  await clearTemplates();
  assert.deepEqual(await loadTemplates(),[]);
});
test('中英文标题和 OCR 误差匹配，离线与未知标题回退',async()=>{
  const captions=['武器瞄准镜模组','武器发电机模组','武器弹匣模组','武器枪口模组','武器前握把模组','专用武器模组','腿部植入物'];
  const mock=captions.map(title=>({title,scope:''}));
  let terminated=false;
  await readTitles(mock,()=>{},new AbortController().signal,async()=>({
    setParameters:async()=>{},recognize:async text=>({data:{text}}),terminate(){terminated=true;}
  }));
  assert.ok(terminated);
  assert.deepEqual(mock.map(b=>b.scope),['optic','generator','magazine','muzzle','grip','special'].map(k=>'weapon_mod/'+k).concat('implant/Leg'));
  for (const [title,scope] of Object.entries({'Weapon Optlc Mods':'weapon_mod/optic','Weapon-Specific Mods':'weapon_mod/special',
    'Specialized Weapon Mods':'weapon_mod/special','Weapon Buttstock Mods':'weapon_mod/special','武器枪托模组':'weapon_mod/special',
    'BARREL MODS':'weapon_mod/muzzle','Muzzle':'weapon_mod/muzzle','leg implants':'implant/Leg','头部植入勿':'implant/Head',
    'Bishop Cores':'core/Bishop','Weapons':'weapon','Keys':'key','xyz':'','':''})) assert.equal(titleScope(title),scope,title);
  const offline=[{title:'??',scope:''}];
  await readTitles(offline,()=>{},new AbortController().signal,async()=>{throw Error('offline');});
  assert.equal(offline[0].scope,'');
});
test('只列新增，跨图去重，选择、批量标记、再次上传和撤销',()=>{
  const existing=leg.rows[3],starter={id:'def',tier:'default'};
  const state={owned:{[existing.item.id]:10}};
  const input=[{rows:[first,low,existing,{item:starter}]},{rows:[first]}];
  const summary=summarize(input,state.owned);
  assert.equal(summary.existing,1);
  assert.equal(summary.other,1);
  assert.equal(summary.duplicates,1);
  assert.deepEqual(summary.list,[first,low]);
  assert.deepEqual(summary.selected,[first]);
  const manual={...low};
  choose(manual,0,'',state.owned);
  assert.ok(!manual.checked);
  choose(manual,0,'Enhanced',state.owned);
  assert.ok(manual.checked);
  const batch=[first.item,manual.item,starter];
  const updated=batchOwned(state,batch,20);
  assert.equal(summarize(input,updated.owned).list.length,0);
  assert.equal(updated.owned.def,undefined);
  assert.deepEqual(batchOwned(updated,batch),state);
});
test('模拟结果面板的低置信度候选、旧物品、手选稀有度、忽略和确认',async t=>{
  installDOM(t);
  globalThis.Option=class extends Element { constructor(label,value){super('option');this.value=value;this.textContent=label;} };
  t.after(()=>delete globalThis.Option);
  const {showResults}=await import('../web/src/ui/recognition.js');
  const root=document.body;
  const rows=[first,low].map(r=>({...r,cell:{...r.cell,thumb:new Element('canvas')}}));
  const state={owned:{},names:{},legacy:{[first.item.id]:true}};
  let saved;
  showResults(root,[{rows,cells:rows,scope:''}],state,items=>{saved=items;return false;},()=>{});
  assert.ok(root.text.includes('旧物品') && root.text.includes('标题未识别'));
  assert.equal(root.querySelectorAll('.scan-choices button').length,3);
  assert.equal(root.querySelector('.primary').text,'标记为已拥有（1）');
  root.querySelector('.scan-choices button').click();
  assert.equal(root.querySelector('.primary').text,'标记为已拥有（2）');
  const selector=root.querySelector('.scan-correct select');
  selector.value='Superior';
  selector.onchange();
  root.querySelector('.primary').click();
  assert.deepEqual(saved.map(i=>i.id),[first.item.id,leg.rows[10].item.id]);
  root.querySelector('.scan-correct button').click();
  assert.equal(root.querySelectorAll('.scan-result').length,1);
});
