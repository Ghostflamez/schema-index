import { t, msg, english, localizeStatus } from '../i18n.js';
import { model } from '../recognize/model.js';
import { live, button, el, modal, span, topDialog } from './common.js';
import { categories, isDefault, rarities, rarityColor } from '../config.js';
import { isLegacy } from '../store.js';
import { art, nameOf } from './catalog.js';
import { titles } from '../recognize/titles.js';
import { readTitles } from '../recognize/ocr.js';
import { scanFile, libraryFor } from '../recognize/images.js';
import { loadTemplates } from '../recognize/templates.js';
import { available, candidateFor, choose, defer, ownershipLabel, reviewCell, summarize } from '../recognize/review.js';
import { pendingRow } from './pending.js';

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
  const level=span('scan-level',row.item?rarities[item.rar]:t('scan.rarity'));
  level.style.setProperty('--level',rarityColor(row.item?.rar));
  info.append(el('strong','',nameOf(item,state)),el('br'),level);
  if (english()) info.append(span('muted',' · '+categories[item.cat]));
  if (row.cell.free) info.append(span('badge',t('scan.free')));
  if (isLegacy(state,item)) info.append(span('badge',t('common.legacy')));
  const manual=row.source==='manual';
  if (manual) info.append(span('badge',t('common.manual')));
  const confidence=row.learned?t('scan.learned'):row.high?t('scan.high'):t('scan.low');
  info.append(el('div',row.high?'mono signal':'mono muted',t('scan.row',number)+(manual?'':' · '+confidence)));
  if (note) info.append(el('div',selectable?'caution':'signal',note));
  label.append(row.cell.thumb,art(item),info);
  line.append(label);
  const correct=()=>{defer(row);redraw(true,row);};
  if (manual || row.high) {
    line.classList.add('scan-quick');
    line.append(button(manual?t('scan.reselect'):t('scan.report'),'ghost scan-reselect',correct));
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
      i.rar,isDefault(i)?t('common.defaultUnlock'):(rarities[i.rar]||t('common.unknown'))+(owned(i)?t('scan.owned'):'')
    ]);
    if (!options.some(([key])=>!key)) options.unshift(['',t('scan.select')]);
    actions.append(select(t('scan.select'),options,row.item?.rar||'',rar=>{
      choose(row,row.choice,rar,state.owned);
      redraw();
    }),button(t('scan.none'),'ghost',correct));
    if (!row.item && row.cell.rar) line.append(el('p','muted',
      t('scan.mismatch',rarities[row.cell.rar])));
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
    methods.push(t('scan.fusion',{versions,size:fused.length}));
  }
  if(templates) methods.push(t('scan.template',templates));
  const incomplete=rows.filter(r=>r.missingGroups?.length);
  if(incomplete.length) {
    const count=new Set(incomplete.flatMap(r=>r.missingGroups)).size;
    methods.push(t('scan.missing',{groups:count,size:incomplete.length}));
  }
  const reasons=new Map();
  for(const block of blocks) {
    const other=block.rows.filter(r=>!r.modelVersion && !r.learned && !r.missingGroups?.length).length;
    const reason=block.modelReason || t('scan.noReference');
    if(other) reasons.set(reason,(reasons.get(reason)??0)+other);
  }
  for(const [reason,count] of reasons) {
    methods.push(t('scan.unavailable',{reason:localizeStatus(reason),size:count}));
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
    const {selected,pending,ignored,notes,correctedCount}=result;
    const {hiddenCount,lowCount}=result;
    toggle.setAttribute('aria-checked',String(showOwned));
    count.textContent=t('scan.show',hiddenCount);
    warning.textContent=lowCount?t('scan.check',lowCount):'';
    warning.hidden=!lowCount;
    summary.replaceChildren();
    summary.textContent=t('scan.summary',{...result,hidden:hiddenCount && !showOwned});
    summary.append(el('span','scan-method',recognitionMethod(blocks)));
    confirm.textContent=!selected.length && correctedCount
      ? t('scan.submit',correctedCount) : t('scan.mark',selected.length);
    confirm.disabled=!result.samples.length;
    caption.hidden=!selected.length || !correctedCount;
    caption.textContent=caption.hidden?'':t('scan.also',correctedCount);
    if (!rebuild) return;
    const y=root.scrollTop;
    const visible=new Map(result.list.map((row,i)=>[row,i+1]));
    let focus;
    list.replaceChildren();
    blocks.forEach((block,index)=>{
      const section=el('section','scan-section');
      const head=el('div','scan-section-head');
      const label=t('scan.block',{index:index+1,size:block.cells.length});
      const picker=select(label,[['',t('scan.auto')],...titles.map(t=>[t.key,t.label])],block.scope,async scope=>{
        list.inert=toggle.disabled=confirm.disabled=true;
        try { await changeScope(block,scope); }
        finally { list.inert=toggle.disabled=false;redraw(); }
      });
      head.append(span('mono',label),picker);
      if (block.title) head.append(block.title);
      section.append(head);
      if (!block.scope) section.append(el('p','muted',t('scan.unknown')));
      if (block.incomplete) section.append(el('p','caution',t('scan.incomplete')));
      for (const row of block.rows) if (visible.has(row)) {
        const line=resultRow(row,state,redraw,visible.get(row),notes.get(row));
        section.append(line);
        if (row===target) focus=line.querySelector('.scan-reselect') || line.querySelector('.scan-correct button');
      }
      list.append(section);
    });
    if (pending.length) {
      const section=el('section','scan-queue');
      section.append(el('h3','subhead',t('scan.pending',pending.length)));
      pending.forEach((row,i)=>{
        const line=pendingRow(row,i+1,state,find,redraw);
        section.append(line);
        if (row===target) focus=line.querySelector('input');
      });
      list.append(section);
    }
    for (const row of ignored) {
      const line=el('div','scan-ignored');
      const undo=button(t('scan.undo'),'ghost',()=>{row.ignored=false;redraw(true,row);});
      line.append(row.cell.thumb,span('muted',t('scan.ignored')),undo);
      list.append(line);
      if (row===target) focus=undo;
    }
    root.scrollTop=y;
    if (focus) {
      focus.focus({preventScroll:true});
      focus.scrollIntoView?.({block:'center'});
    }
  }
  live(list,()=>{
    const active=document.activeElement;
    const index=list.contains(active)?[...list.querySelectorAll('button,input,select')].indexOf(active):-1;
    redraw();
    if(index>=0) list.querySelectorAll('button,input,select')[index]?.focus({preventScroll:true});
  });
}

export function setupRecognition(trigger,items,getState,commit,find,watchPrivacy,saveVisibility) {
  let receive,running=0;
  watchPrivacy(text=>{
    trigger.title=text;
    trigger.setAttribute('aria-label',t('scan.trigger')+text);
  });
  async function track(work) {
    running++;
    try {return await work;} finally {running--;}
  }
  function open(files) {
    const {content,close}=modal(msg('app.scan'),'SYS-06');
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
    intro.append(button(msg('scan.choose'),'secondary',()=>input.click()),
      el('p','muted',msg('scan.intro')),input);
    const status=el('p','muted');
    status.setAttribute('role','status');
    let skipped=0;
    live(status,()=>status.textContent=skipped?t('scan.skipped',skipped):localizeStatus(status.textContent));
    content.append(notice,intro,status);
    function processFiles(incoming) {return track(scan(incoming));}
    async function scan(incoming) {
      if (!content.isConnected || session.signal.aborted) return;
      const images=[...incoming].filter(f=>f.type.startsWith('image/'));
      if (!images.length) { status.textContent=t('scan.image');return; }
      receive=null;
      intro.remove();
      const blocks=[];
      let failed=0;
      const progress=text=>{skipped=0;status.textContent=text;};
      for (const [i,file] of images.entries()) {
        if (!content.isConnected) return;
        progress(t('scan.split')+(i+1)+' / '+images.length);
        try {
          const found=await scanFile(file);
          if (!found.length) failed++;
          blocks.push(...found);
        } catch { failed++; }
      }
      if (!content.isConnected) return;
      if (!blocks.length) {
        progress(t('scan.empty'));
        content.append(button(msg('scan.again'),'secondary',()=>{close();open();}));
        return;
      }
      const skip=button(msg('scan.skip'),'ghost',()=>ocr.abort());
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
            progress(t('scan.match')+(i+1)+' / '+block.cells.length);
            await new Promise(resolve=>setTimeout(resolve,0));
          }
          const prior=previous?.[i];
          if (prior?.pending || prior?.chosen || prior?.source==='manual') {
            prior.scope=scope;
            prior.variants=null;
            block.rows.push(prior);
          } else block.rows.push(reviewCell(cell,library,scope,templates));
        }
        progress(failed?t('scan.skipped',failed):'');
        skipped=failed;
      }
      try {
        for (const b of blocks) await identify(b,b.scope);
        if (content.isConnected) showResults(content,blocks,getState(),(selected,rows)=>{
          if (!commit(selected,rows)) return false;
          close();
          return true;
        },(...args)=>track(identify(...args)),find,saveVisibility);
      } catch { if (content.isConnected) progress(t('scan.failed')); }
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
