import { t, english } from '../i18n.js';
import { categories, rarities, rarityColor } from '../config.js';
import { assign, ownershipLabel, retract } from '../recognize/review.js';
import { art, nameOf } from './catalog.js';
import { button, el, span } from './common.js';
import { titles } from '../recognize/titles.js';

export function pendingRow(row,number,state,find,redraw) {
  const line=el('article','scan-pending');
  const left=el('div','pending-preview');
  const {rar,thumb,free}=row.cell;
  const level=span('scan-level',(free?t('scan.freePrefix'):'')+(rarities[rar]||t('common.unknown')));
  level.style.setProperty('--level',rarityColor(rar));
  left.append(thumb,level,button(t('scan.undo'),'ghost',()=>{
    retract(row);
    redraw(true,row);
  }),button(t('scan.ignore'),'ghost',()=>{
    row.ignored=true;
    redraw(true,row);
  }));
  const right=el('div','pending-search');
  const bar=el('div','pending-scope');
  const scope=titles.find(t=>t.key===row.scope)?.label || t('scan.scope');
  const toggle=button(t('scan.all'),'ghost',()=>{
    row.all=!row.all;
    toggle.setAttribute('aria-checked',String(row.all));
    row.variants=null;
    update();
    input.focus();
  });
  toggle.setAttribute('role','switch');
  toggle.setAttribute('aria-checked',String(!!row.all));
  toggle.append(span('switch'));
  bar.append(span('muted',scope),toggle);
  const input=el('input','field');
  input.type='search';
  input.placeholder=t('scan.placeholder');
  input.autocomplete='off';
  input.value=row.query;
  const results=el('div','pending-options');
  results.id='pending-list-'+number;
  results.setAttribute('role','listbox');
  input.setAttribute('role','combobox');
  input.setAttribute('aria-label',t('scan.search')+number);
  input.setAttribute('aria-controls',results.id);
  input.setAttribute('aria-autocomplete','list');
  let active=0;
  function confirm(item) {
    assign(row,item,state.owned);
    redraw(true,row);
  }
  function pick(group) {
    const exact=rar && group.find(item=>item.rar===rar);
    if (exact) return confirm(exact);
    row.variants=group;
    update();
    results.querySelector('button')?.focus();
  }
  function highlight() {
    const options=results.querySelectorAll('button');
    options.forEach((b,i)=>b.setAttribute('aria-selected',String(active===i)));
    const current=options[active];
    input.setAttribute('aria-activedescendant',current?.id||'');
  }
  function update() {
    active=0;
    results.replaceChildren();
    results.scrollTop=0;
    const groups=row.variants ? row.variants.map(i=>[i]) : find(input.value,row.all?'':row.scope);
    input.setAttribute('aria-expanded',String(!!groups.length));
    if (row.variants) results.append(el('p','muted',t('scan.specify')));
    for (const [i,group] of groups.entries()) {
      const item=group[0];
      const b=button('','pending-option',()=>row.variants?confirm(item):pick(group));
      b.id=results.id+'-'+i;
      b.setAttribute('role','option');
      b.tabIndex=-1;
      const copy=span('');
      copy.append(span('',nameOf(item,state)),el('small','muted',english()?rarities[item.rar]+' · '+categories[item.cat]:item.en));
      const exact=row.variants?item:rar && group.find(i=>i.rar===rar);
      const status=ownershipLabel(group,exact,state.owned);
      if (status) copy.append(el('small','signal',status));
      b.append(art(item),copy);
      if (row.variants) {
        b.style.setProperty('--level',rarityColor(item.rar));
        b.append(span('scan-level',rarities[item.rar]||t('common.unknown')));
      }
      results.append(b);
    }
    if (!groups.length && input.value.trim()) results.append(el('p','muted',t('scan.noItems')));
    if (groups.length) highlight();
    else input.setAttribute('aria-activedescendant','');
  }
  input.oninput=()=>{ row.query=input.value; row.variants=null; update(); };
  function navigate(event) {
    if (event.isComposing || event.keyCode===229) return;
    const options=results.querySelectorAll('button');
    if (!options.length || !['ArrowUp','ArrowDown','Enter'].includes(event.key)) return;
    event.preventDefault();
    if (event.key==='Enter') {
      if (!event.repeat) options[active].click();
      return;
    }
    active=(active+(event.key==='ArrowDown'?1:-1)+options.length)%options.length;
    highlight();
    options[active].scrollIntoView?.({block:'nearest'});
    if (row.variants) options[active].focus({preventScroll:true});
  }
  input.onkeydown=navigate;
  results.onkeydown=navigate;
  right.append(bar,input,results);
  line.append(left,right);
  update();
  return line;
}
