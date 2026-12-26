import { getLang, resolveLang, setLang, t } from '../i18n.js';
import { prefersReducedMotion } from '../motion.js';

const targets = [
  '.wordmark','#recognize span','.lang-choice','.lang-flip','.paper-label',
  '.filter-title','.chip-label','.band-name','.subgroup-name','.toolbar h2','#clear',
  '.quick .name','.quick .meta','.detail-name','.info>.english','.type-category',
  '.detail .subhead','.detail .effect:not([lang])','.schema-reason','.default-note',
  '.sheet-head h2','.sheet-body .subhead','.sheet-body .setting-label',
  '.sheet-body p:not([lang])','.sheet-body .stat-label','.review-open strong','.scan-main strong'
].join(',');

function visible(node) {
  const r=node.getBoundingClientRect();
  if (!r.width || !r.height || r.right<=0 || r.bottom<=0 ||
      r.left>=window.innerWidth || r.top>=window.innerHeight) return;
  const clip=node.closest('.filter-strip,.sidebar,.sheet-body,#preview,.review-list');
  if (clip) {
    const box=clip.getBoundingClientRect();
    if (r.left>=box.right || r.right<=box.left || r.top>=box.bottom || r.bottom<=box.top) return;
  }
  return r;
}

function collect() {
  const nodes=[...document.querySelectorAll(targets)];
  // Rows are ordered by vertical position, including cards sharing a grid line.
  // Never force layout of the text inside offscreen content-visibility subtrees.
  const rows=document.querySelectorAll('#results .item');
  let lo=0,hi=rows.length;
  while (lo<hi) {
    const mid=(lo+hi)>>1;
    if (rows[mid].getBoundingClientRect().bottom<=0) lo=mid+1;
    else hi=mid;
  }
  for (let i=lo;i<rows.length && rows[i].getBoundingClientRect().top<window.innerHeight;i++)
    nodes.push(...rows[i].querySelectorAll('.name,.meta'));
  if (rows.length) nodes.sort((a,b)=>a.compareDocumentPosition(b)&2 ? 1 : -1);
  const items=[];
  for (const node of nodes) {
    const rect=visible(node);
    if (!rect) continue;
    const text=node.textContent.trim();
    if (!/\p{L}/u.test(text)) continue;
    const row=node.closest('.item');
    const key=row ? row.dataset.id+':'+(node.matches('.meta')?'meta':'name')
      : node.matches('.detail-name') ? 'detail' : node;
    items.push({node,text,key,area:rect.width*rect.height});
    if (items.length===60) break;
  }
  return items;
}

const noise='01#%/<>[]+*?X_';
function decode(item,step) {
  if (!item.code) return;
  if (step>=8) {
    item.code.remove();
    item.node.classList.remove('lx-decoding');
    item.code=null;
    return;
  }
  const letters=Array.from(item.text);
  const count=Math.floor(letters.length*step/8);
  const tail=letters.slice(count).map(c=>/^[!-~]$/.test(c) ?
    noise[Math.floor(Math.random()*noise.length)] : ' ').join('');
  item.code.setAttribute('data-clear',letters.slice(0,count).join(''));
  item.code.setAttribute('data-noise',tail);
}

const props=['shift','top','lower','block-pos','width','strip','delay'];
function clear(item) {
  decode(item,8);
  item.node.classList.remove('lx');
  item.node.removeAttribute('data-lx');
  for (const prop of props) item.node.style.removeProperty('--lx-'+prop);
}

function decorate(items,elapsed,previous) {
  // Budget half the area for two tear strips, half for the 40%-high block.
  const area=items.reduce((sum,item)=>sum+item.area,0);
  const share=area ? Math.min(.32,.048*window.innerWidth*window.innerHeight/area) : 0;
  items.forEach((item,index)=>{
    const {node,text,key}=item;
    const old=previous?.get(key);
    item.delay=old?.delay ?? 80*(index+Math.random())/items.length;
    item.bands=old?.bands ?? [2+Math.floor(Math.random()*5)+'px',Math.random()*34+'%',
      52+Math.random()*34+'%',Math.random()*100+'%'];
    const values=[...item.bands,share*125+'%',share*25+'%',item.delay-elapsed+'ms'];
    props.forEach((prop,i)=>node.style.setProperty('--lx-'+prop,values[i]));
    if (elapsed<200 && (!previous || old)) node.setAttribute('data-lx',old?.text ?? text);
    node.classList.add('lx');
    if (node.matches('.wordmark,.detail-name') && elapsed<320) {
      item.code=document.createElement('span');
      item.code.className='lx-code';
      item.code.setAttribute('aria-hidden','true');
      node.append(item.code);
      node.classList.add('lx-decoding');
      decode(item,Math.max(0,Math.floor((elapsed-160)/20)));
    }
  });
}

let active;
export function finishLangSwitch() {
  active?.finish();
}

export function switchLang(next,{announce,commit=apply=>apply()}={}) {
  finishLangSwitch();
  const target=resolveLang(next);
  if (target===getLang()) return;
  let applied=false;
  function swap() {
    if (applied) return;
    applied=true;
    commit(()=>setLang(target));
    announce?.(t('lang.changed'));
  }
  if (prefersReducedMotion()) return swap();

  const timers=[];
  const later=(fn,ms)=>timers.push(setTimeout(fn,ms));
  let items=collect(),frame;
  function finish() {
    timers.forEach(clearTimeout);
    cancelAnimationFrame(frame);
    items.forEach(clear);
    active=null;
    swap();
  }
  active={finish};
  decorate(items,0);
  for (const ms of [40,80,120]) later(()=>items.forEach(item=>decode(item,0)),ms);
  later(()=>{
    const start=performance.now();
    const previous=new Map(items.map(item=>[item.key,item]));
    try { swap(); }
    catch (error) { finish(); throw error; }
    // Rebind replaced nodes at the current phase. Slow redraws get a full exit.
    const elapsed=performance.now()-start;
    const offset=elapsed>160 ? 0 : elapsed;
    const resumeAt=start+elapsed-offset;
    frame=requestAnimationFrame(()=>{
      const phase=160+performance.now()-resumeAt;
      items.forEach(clear);
      items=collect();
      decorate(items,phase,previous);
    });
    later(()=>items.forEach(({node})=>node.removeAttribute('data-lx')),40-offset);
    for (let step=1;step<=8;step++)
      later(()=>items.forEach(item=>decode(item,step)),step*20-offset);
    later(finish,240-offset);
  },160);
}
