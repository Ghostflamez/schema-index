import {model} from '../recognize/model.js';
import {isDefault,rarities,rarityColor} from '../config.js';
import {isLegacy} from '../store.js';
import {button,el,modal,span,topDialog} from './common.js';
import {art,nameOf} from './catalog.js';
import {titles} from '../recognize/titles.js';
import {readTitles} from '../recognize/ocr.js';
import {scanFile,libraryFor} from '../recognize/images.js';
import {loadTemplates} from '../recognize/templates.js';
import {available,candidateFor,choose,defer,ownershipLabel,reviewCell,summarize} from '../recognize/review.js';
import {pendingRow} from './pending.js';

function select(label,options,value,onChange) {
  const control=el('select');
  control.setAttribute('aria-label',label);
  for (const [key,text] of options) control.append(new Option(text,key));
  control.value=value;
  control.onchange=()=>onChange(control.value);
  return control;
}

function resultRow(row,state,redraw,number,note) {
  const line=el('article','scan-result');
  const group=row.choices[row.choice];
  const item=row.item || group.variants[0];
  const owned=i=>state.owned[i.id]!==undefined;
  const selectable=available(row.item,state.owned);
  const label=el(selectable?'label':'div','scan-main');
  label.style.setProperty('--rarity',rarityColor(row.item?.rar));
  if (selectable) {
    const check=el('input');
    check.type='checkbox';
    check.checked=row.checked;
    check.onchange=()=>{row.checked=check.checked;row.edited=true;redraw(false);};
    label.append(check);
  }
  const info=el('div');
  const level=span('scan-level',row.item?rarities[item.rar]:'待选稀有度');
  level.style.setProperty('--level',rarityColor(row.item?.rar));
  info.append(el('strong','',nameOf(item,state)),el('br'),level);
  if (row.cell.free) info.append(span('badge','免费'));
  if (isLegacy(state,item)) info.append(span('badge','旧物品'));
  const manual=row.source==='manual';
  if (manual) info.append(span('badge','手动'));
  const confidence=row.learned?'高置信度 · 本机模板':row.high?'高置信度':'低置信度 · 请核对';
  info.append(el('div',row.high?'mono signal':'mono muted','第 '+number+' 行'+(manual?'':' · '+confidence)));
  if (note) info.append(el('div',selectable?'caution':'signal',note));
  label.append(row.cell.thumb,art(item),info);
  line.append(label);
  const correct=()=>{defer(row);redraw(true,row);};
  if (manual || row.high) {
    line.classList.add('scan-quick');
    line.append(button(manual?'改选':'报告错误','ghost scan-reselect',correct));
  } else {
    const choices=el('div','scan-choices');
    row.choices.forEach((g,i)=>{
      const exact=candidateFor(g.variants,row.rar);
      const candidate=exact || g.variants[0];
      const b=button('','secondary',()=>{
        choose(row,i,row.rar,state.owned);
        redraw();
      });
      b.setAttribute('aria-pressed',String(i===row.choice && (row.checked || !selectable)));
      b.append(art(candidate),span('',nameOf(candidate,state)));
      const status=ownershipLabel(g.variants,exact,state.owned);
      if (status) b.append(el('small','signal',status));
      choices.append(b);
    });
    line.append(choices);
    const actions=el('div','scan-correct');
    const options=group.variants.map(i=>[
      i.rar,isDefault(i)?'默认解锁':(rarities[i.rar]||'未知')+(owned(i)?' · 已拥有':'')
    ]);
    if (!options.some(([key])=>!key)) options.unshift(['','选择稀有度']);
    actions.append(select('选择稀有度',options,row.item?.rar||'',rar=>{
      choose(row,row.choice,rar,state.owned);
      redraw();
    }),button('都不是','ghost',correct));
    if (!row.item && row.cell.rar) line.append(el('p','muted',
      '截图为'+rarities[row.cell.rar]+'，当前候选没有对应稀有度。请核对候选或稀有度。'));
    line.append(actions);
  }
  return line;
}

// Report what actually contributed to this scan, even if the provider has since updated.
export function recognitionMethod(blocks) {
  const rows=blocks.flatMap(b=>b.rows);
  const fused=rows.filter(r=>r.modelVersion);
  const templates=rows.filter(r=>r.learned).length;
  const methods=[];
  if(fused.length) {
    const versions=[...new Set(fused.map(r=>r.modelVersion))].join(' / ');
    methods.push('模型 '+versions+' · 融合打分 '+fused.length+' 格');
  }
  if(templates) methods.push('本机模板 '+templates+' 格');
  const incomplete=rows.filter(r=>r.missingGroups?.length);
  if(incomplete.length) {
    const count=new Set(incomplete.flatMap(r=>r.missingGroups)).size;
    methods.push('模型缺少 '+count+' 组参考，已使用图标比对 '+incomplete.length+' 格');
  }
  const reasons=new Map();
  for(const block of blocks) {
    const other=block.rows.filter(r=>!r.modelVersion && !r.learned && !r.missingGroups?.length).length;
    const reason=block.modelReason || '缺少匹配的参考向量';
    if(other) reasons.set(reason,(reasons.get(reason)??0)+other);
  }
  for(const [reason,count] of reasons) {
    methods.push('模型不可用（'+reason+'），已使用图标比对 '+count+' 格');
  }
  return methods.join(' · ');
}

export function showResults(root,blocks,state,apply,changeScope,find=()=>[],saveVisibility=()=>true) {
  const summary=el('p','scan-summary');
  summary.setAttribute('aria-live','polite');
  let showOwned=!!state.settings?.showOwnedCells;
  const controls=el('div','scan-visibility');
  const count=span(''),warning=span('caution');
  const toggle=button('','ghost',()=>{
    if (saveVisibility(!showOwned)===false) return;
    showOwned=!showOwned;
    redraw();
  });
  toggle.setAttribute('role','switch');
  toggle.append(span('switch'),count);
  controls.append(toggle,warning);
  const list=el('div');
  const footer=el('div','scan-footer');
  const confirm=button('','primary',()=>{
    const {selected,samples}=summarize(blocks,state.owned,showOwned);
    if (samples.length) apply(selected.map(row=>row.item),samples);
  });
  const caption=el('small','muted');
  footer.append(confirm,caption);
  root.append(summary,controls,list,footer);
  function redraw(rebuild=true,target) {
    const result=summarize(blocks,state.owned,showOwned);
    const {total,existing,other,duplicates,selected,pending,ignored,notes,correctedCount}=result;
    const {hiddenCount,lowCount}=result;
    toggle.setAttribute('aria-checked',String(showOwned));
    count.textContent='显示已拥有的格子（'+hiddenCount+'）';
    warning.textContent=lowCount?'其中 '+lowCount+' 格置信度低，建议核对':'';
    warning.hidden=!lowCount;
    const hidden=hiddenCount && !showOwned?'（不显示）':'';
    summary.textContent='共识别 '+total+' 格，其中已拥有 '+existing+' 件，默认解锁或其他 '+other+
      ' 件'+hidden+'，重复 '+duplicates+' 格；新增 '+result.added+' 件，待确认 '+pending.length+' 格'+
      (ignored.length?'，忽略 '+ignored.length+' 格':'');
    summary.append(el('span','scan-method',recognitionMethod(blocks)));
    confirm.textContent=!selected.length && correctedCount
      ? '提交校正（'+correctedCount+' 条样本）' : '标记为已拥有（'+selected.length+'）';
    confirm.disabled=!result.samples.length;
    caption.hidden=!selected.length || !correctedCount;
    caption.textContent=caption.hidden?'':'并提交 '+correctedCount+' 条校正样本';
    if (!rebuild) return;
    const y=root.scrollTop;
    const visible=new Map(result.list.map((row,i)=>[row,i+1]));
    let focus;
    list.replaceChildren();
    blocks.forEach((block,index)=>{
      const section=el('section','scan-section');
      const head=el('div','scan-section-head');
      const label='区块 '+(index+1)+' · '+block.cells.length+' 格';
      const picker=select(label,[['','自动 · 同形格子'],...titles.map(t=>[t.key,t.label])],block.scope,async scope=>{
        list.inert=toggle.disabled=confirm.disabled=true;
        try { await changeScope(block,scope); }
        finally { list.inert=toggle.disabled=false;redraw(); }
      });
      head.append(span('mono',label),picker);
      if (block.title) head.append(block.title);
      section.append(head);
      if (!block.scope) section.append(el('p','muted','标题未识别，请选择类别或子类以缩小范围。'));
      if (block.incomplete) section.append(el('p','caution','部分图标不可用，联网后重试可补全比对。'));
      for (const row of block.rows) if (visible.has(row)) {
        const line=resultRow(row,state,redraw,visible.get(row),notes.get(row));
        section.append(line);
        if (row===target) focus=line.querySelector('.scan-reselect') || line.querySelector('.scan-correct button');
      }
      list.append(section);
    });
    if (pending.length) {
      const section=el('section','scan-queue');
      section.append(el('h3','subhead','待确认（'+pending.length+'）'));
      pending.forEach((row,i)=>{
        const line=pendingRow(row,i+1,state,find,redraw);
        section.append(line);
        if (row===target) focus=line.querySelector('input');
      });
      list.append(section);
    }
    for (const row of ignored) {
      const line=el('div','scan-ignored');
      const undo=button('撤回','ghost',()=>{row.ignored=false;redraw(true,row);});
      line.append(row.cell.thumb,span('muted','已忽略'),undo);
      list.append(line);
      if (row===target) focus=undo;
    }
    root.scrollTop=y;
    if (focus) {
      focus.focus({preventScroll:true});
      focus.scrollIntoView?.({block:'center'});
    }
  }
  redraw();
}

export function setupRecognition(trigger,items,getState,commit,find,watchPrivacy,saveVisibility) {
  let receive,running=0;
  watchPrivacy(text=>{
    trigger.title=text;
    trigger.setAttribute('aria-label','截图识别，'+text);
  });
  async function track(work) {
    running++;
    try {return await work;} finally {running--;}
  }
  function open(files) {
    const {content,close}=modal('截图识别','SYS-06');
    content.classList.add('scan');
    const dialog=content.closest('dialog');
    const notice=el('p','signal');
    const stop=watchPrivacy(text=>{notice.textContent=text;});
    const session=new AbortController();
    const ocr=new AbortController();
    dialog.addEventListener('close',()=>{
      stop?.();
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
    content.append(notice,intro,status);
    function processFiles(incoming) {return track(scan(incoming));}
    async function scan(incoming) {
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
        block.modelReason=await model.prepare(block.cells,scope);
        const previous=block.rows;
        block.scope=scope;
        block.incomplete=library.some(entry=>!entry.vector);
        block.rows=[];
        for (const [i,cell] of block.cells.entries()) {
          if (!content.isConnected) return;
          if (i%8===0) {
            progress('比对图标 · '+(i+1)+' / '+block.cells.length);
            await new Promise(resolve=>setTimeout(resolve,0));
          }
          const prior=previous?.[i];
          if (prior?.pending || prior?.chosen || prior?.source==='manual') {
            prior.scope=scope;
            prior.variants=null;
            block.rows.push(prior);
          } else block.rows.push(reviewCell(cell,library,scope,templates));
        }
        progress(failed?failed+' 张图片未找到格子，已跳过。':'');
      }
      try {
        for (const b of blocks) await identify(b,b.scope);
        if (content.isConnected) showResults(content,blocks,getState(),(selected,rows)=>{
          if (!commit(selected,rows)) return false;
          close();
          return true;
        },(...args)=>track(identify(...args)),find,saveVisibility);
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
  return ()=>running>0;
}
