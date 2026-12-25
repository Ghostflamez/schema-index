import {rarities,rarityColor} from '../config.js';
import {isLegacy} from '../store.js';
import {button,el,modal,span,topDialog} from './common.js';
import {art,nameOf} from './catalog.js';
import {titles} from '../recognize/titles.js';
import {readTitles} from '../recognize/ocr.js';
import {scanFile,libraryFor} from '../recognize/images.js';
import {learn,loadTemplates} from '../recognize/templates.js';
import {available,choose,reviewCell,summarize} from '../recognize/review.js';

const privacy='图片只在本机处理，不会上传';

function select(label,options,value,onChange) {
  const control=el('select');
  control.setAttribute('aria-label',label);
  for (const [key,text] of options) control.append(new Option(text,key));
  control.value=value;
  control.onchange=()=>onChange(control.value);
  return control;
}

function resultRow(row,state,redraw) {
  const line=el('article','scan-result');
  const group=row.choices[row.choice];
  const item=row.item || group.variants.find(i=>available(i,state.owned)) || group.variants[0];
  const label=el('label','scan-main');
  label.style.setProperty('--rarity',rarityColor(row.item?.rar));
  const check=el('input');
  check.type='checkbox';
  check.checked=row.checked;
  check.disabled=!row.item;
  check.onchange=()=>{row.checked=check.checked;row.manual=true;redraw(false);};
  const info=el('div');
  const level=span('scan-level',row.item?rarities[item.rar]:'待选稀有度');
  level.style.setProperty('--level',rarityColor(row.item?.rar));
  info.append(el('strong','',nameOf(item,state)),el('br'),level);
  if (row.cell.free) info.append(span('badge','免费'));
  if (isLegacy(state,item)) info.append(span('badge','旧物品'));
  info.append(el('div',row.high?'mono signal':'mono muted',
    row.learned?'高置信度 · 本机模板':row.high?'高置信度':'低置信度 · 请核对'));
  label.append(check,row.cell.thumb,art(item),info);
  line.append(label);
  if (!row.high || !row.item) {
    const choices=el('div','scan-choices');
    row.choices.forEach((g,i)=>{
      const candidate=g.variants.find(v=>v.rar===row.rar && available(v,state.owned))
        || g.variants.find(v=>available(v,state.owned));
      const b=button('','secondary',()=>{
        choose(row,i,row.rar,state.owned);
        redraw();
      });
      b.disabled=!candidate;
      b.setAttribute('aria-pressed',String(i===row.choice && (row.checked || !row.item)));
      if (candidate) b.append(art(candidate),span('',nameOf(candidate,state)));
      else b.textContent='无新增';
      choices.append(b);
    });
    line.append(choices);
    const actions=el('div','scan-correct');
    const levels=group.variants.filter(i=>available(i,state.owned)).map(i=>[i.rar,rarities[i.rar]]);
    const options=[['','选择稀有度'],...levels.filter(([key])=>key)];
    if (levels.some(([key])=>!key)) options[0][1]='未知';
    actions.append(select('选择稀有度',options,row.item?.rar||'',rar=>{
      choose(row,row.choice,rar,state.owned);
      redraw();
    }),button('都不是','ghost',()=>{row.ignored=true;redraw();}));
    if (!row.item && row.cell.rar) line.append(el('p','muted',
      '截图为'+rarities[row.cell.rar]+'，当前候选没有可新增的对应方案。请核对候选或稀有度。'));
    line.append(actions);
  }
  return line;
}

export function showResults(root,blocks,state,apply,changeScope) {
  const summary=el('p','scan-summary');
  summary.setAttribute('aria-live','polite');
  const list=el('div');
  const footer=el('div','scan-footer');
  const confirm=button('','primary',async()=>{
    const {selected}=summarize(blocks,state.owned);
    if (!selected.length || !apply(selected.map(row=>row.item))) return;
    try { await learn(selected); }
    catch { /* Owning records and undo must work without IndexedDB. */ }
  });
  footer.append(confirm);
  root.append(summary,list,footer);
  function redraw(rebuild=true) {
    const result=summarize(blocks,state.owned);
    const {total,existing,other,duplicates,selected}=result;
    summary.textContent='共识别 '+total+' 格，其中已拥有 '+existing+' 件（不显示），默认解锁或其他 '+other+
      ' 件，重复 '+duplicates+' 格；新增 '+result.list.length+' 件';
    confirm.textContent='标记为已拥有（'+selected.length+'）';
    confirm.disabled=!selected.length;
    if (!rebuild) return;
    const y=root.scrollTop;
    const visible=new Set(result.list);
    list.replaceChildren();
    blocks.forEach((block,index)=>{
      const section=el('section','scan-section');
      const head=el('div','scan-section-head');
      const label='区块 '+(index+1)+' · '+block.cells.length+' 格';
      const picker=select(label,[['','自动 · 同形格子'],...titles.map(t=>[t.key,t.label])],block.scope,async scope=>{
        list.inert=confirm.disabled=true;
        try { await changeScope(block,scope); }
        finally { list.inert=false;redraw(); }
      });
      head.append(span('mono',label),picker);
      if (block.title) head.append(block.title);
      section.append(head);
      if (!block.scope) section.append(el('p','muted','标题未识别，请选择类别或子类以缩小范围。'));
      if (block.incomplete) section.append(el('p','caution','部分图标不可用，联网后重试可补全比对。'));
      for (const row of block.rows) if (visible.has(row)) section.append(resultRow(row,state,redraw));
      list.append(section);
    });
    root.scrollTop=y;
  }
  redraw();
}

export function setupRecognition(trigger,items,getState,commit) {
  let receive;
  function open(files) {
    const {content,close}=modal('截图识别','SYS-06');
    content.classList.add('scan');
    const dialog=content.closest('dialog');
    const session=new AbortController();
    const ocr=new AbortController();
    dialog.addEventListener('close',()=>{
      session.abort();
      ocr.abort();
      if (receive===processFiles) receive=null;
    },{once:true});
    const input=el('input');
    input.type='file';
    input.accept='image/*';
    input.multiple=true;
    input.hidden=true;
    input.onchange=()=>receive?.(input.files);
    const intro=el('div','scan-intro');
    intro.append(button('选择军械库截图','secondary',()=>input.click()),
      el('p','muted','可多选，也可拖放或按 Ctrl+V 粘贴。首次使用将下载中英文 OCR，离线可手选区块。'),input);
    const status=el('p','muted');
    status.setAttribute('role','status');
    content.append(el('p','signal',privacy),intro,status);
    async function processFiles(incoming) {
      if (!content.isConnected || session.signal.aborted) return;
      const images=[...incoming].filter(f=>f.type.startsWith('image/'));
      if (!images.length) { status.textContent='请选择图片文件';return; }
      receive=null;
      intro.remove();
      const blocks=[];
      let failed=0;
      const progress=text=>{status.textContent=text;};
      for (const [i,file] of images.entries()) {
        if (!content.isConnected) return;
        progress('切分截图 · '+(i+1)+' / '+images.length);
        try {
          const found=await scanFile(file);
          if (!found.length) failed++;
          blocks.push(...found);
        } catch { failed++; }
      }
      if (!content.isConnected) return;
      if (!blocks.length) {
        progress('未找到军械库格子，请使用包含标题和完整格子的截图。');
        content.append(button('重新选择','secondary',()=>{close();open();}));
        return;
      }
      const skip=button('跳过 OCR，手动选择区块','ghost',()=>ocr.abort());
      content.append(skip);
      const timer=setTimeout(()=>ocr.abort(),45000);
      await Promise.race([readTitles(blocks,progress,ocr.signal),
        new Promise(resolve=>ocr.signal.addEventListener('abort',resolve,{once:true}))]);
      clearTimeout(timer);
      skip.remove();
      if (!content.isConnected) return;
      const templates=await loadTemplates().catch(()=>[]);
      async function identify(block,scope) {
        const library=await libraryFor(items,scope,progress,session.signal);
        block.scope=scope;
        block.incomplete=library.some(entry=>!entry.vector);
        block.rows=[];
        for (const [i,cell] of block.cells.entries()) {
          if (!content.isConnected) return;
          if (i%8===0) {
            progress('比对图标 · '+(i+1)+' / '+block.cells.length);
            await new Promise(resolve=>setTimeout(resolve,0));
          }
          block.rows.push(reviewCell(cell,library,scope,templates));
        }
        progress(failed?failed+' 张图片未找到格子，已跳过。':'');
      }
      try {
        for (const b of blocks) await identify(b,b.scope);
        if (content.isConnected) showResults(content,blocks,getState(),selected=>{
          if (!commit(selected)) return false;
          close();
          return true;
        },identify);
      } catch { if (content.isConnected) progress('无法完成比对，请重新选择截图。'); }
    }
    receive=processFiles;
    if (files) receive(files);
  }
  trigger.onclick=()=>open();
  document.addEventListener('dragover',event=>{
    if (event.dataTransfer?.types.includes('Files')) event.preventDefault();
  });
  for (const type of ['drop','paste']) document.addEventListener(type,event=>{
    const files=(event.clipboardData||event.dataTransfer)?.files;
    if (!files?.length || ![...files].some(f=>f.type.startsWith('image/'))) return;
    event.preventDefault();
    if (!topDialog()) open(files);
    else if (topDialog().querySelector('.scan')) receive?.(files);
  });
}
