import {t} from '../i18n.js';
import {isDefault} from '../config.js';
import {inScope,match} from './match.js';
import {search} from '../search.js';

export const available=(item,owned)=>item && !isDefault(item) && owned[item.id]===undefined;
// Some weapons have a single ungraded entry, regardless of the detected badge.
export function candidateFor(variants,rar) {
  return variants.find(i=>i.rar===rar || (!i.rar && variants.length===1));
}
export function ownershipLabel(variants,exact,owned) {
  const has=item=>owned[item.id]!==undefined;
  if (exact ? isDefault(exact) : variants.every(isDefault)) return t('common.defaultUnlock');
  if (exact) return has(exact)?t('common.owned'):'';
  if (variants.every(has)) return t('common.owned');
  return variants.some(has)?t('scan.partial'):'';
}
export function reviewCell(cell,library,scope,templates) {
  const result=match(cell,library,scope,templates);
  return {...result,cell,scope,source:result.high?'auto':'candidate',checked:result.high,choice:0,rar:cell.rar};
}

export function choose(row,index,rar,owned) {
  const group=row.choices[index];
  row.choice=index;
  row.rar=rar;
  row.item=group && candidateFor(group.variants,rar);
  row.chosen=!!row.item;
  row.checked=!!available(row.item,owned);
  row.edited=true;
  row.source='candidate';
}

export function searchGroups(index,members,state,text,scope) {
  if (!text.trim()) return [];
  const groups=new Map();
  for (const item of search(index,text,state,undefined,true).items) {
    if (!inScope(item,scope)) continue;
    const group=members(item);
    // Use the full group even when the search only matched one local name.
    groups.set(group[0].id,group);
    if (groups.size===8) break;
  }
  return [...groups.values()];
}

export function defer(row) {
  row.beforePending=row.checked;
  row.pending=true;
  row.checked=false;
  row.query='';
  row.variants=null;
}

export function retract(row) {
  row.pending=false;
  row.checked=row.beforePending;
  delete row.beforePending;
  row.variants=null;
}

export function assign(row,item,owned) {
  delete row.beforePending;
  row.item=item;
  row.rar=item.rar;
  row.source='manual';
  row.pending=false;
  row.checked=available(item,owned);
  row.variants=null;
}

export function summarize(blocks,owned,showOwned=false) {
  const rows=blocks.flatMap(b=>b.rows);
  const unique=new Map(), existing=new Set(), unlocked=new Set(), hidden=new Map();
  const pending=[], ignored=[], corrections=[], notes=new Map();
  let other=0;
  for (const row of rows) {
    const {item,choices}=row;
    if (row.ignored) { ignored.push(row);continue; }
    if (row.pending) { pending.push(row);continue; }
    if (row.source==='manual' || row.chosen) { corrections.push(row);continue; }
    if (item && !available(item,owned)) {
      (isDefault(item)?unlocked:existing).add(item.id);
      // Keep one crop per id, preferring a doubtful hit that needs review.
      const prev=hidden.get(item.id);
      if (!prev || (prev.high && !row.high)) hidden.set(item.id,row);
      continue;
    }
    if (!item && !choices.some(g=>g.variants.some(i=>!isDefault(i)))) { other++; continue; }
    const key=item?.id ?? row;
    const prev=unique.get(key);
    if (!prev || !prev.edited && (row.edited || !prev.high && row.high)) unique.set(key,row);
  }
  // A candidate choice supersedes duplicate suggestions, never confirmed crops.
  for (const row of corrections) {
    hidden.delete(row.item.id);
    if (row.chosen && available(row.item,owned) && !unique.get(row.item.id)?.checked) unique.set(row.item.id,row);
  }
  // Keep explicit corrections visible in their original slots, even on conflicts.
  const visible=new Set([...unique.values(),...corrections]);
  let lowCount=0;
  for (const row of hidden.values()) {
    if (!row.high) lowCount++;
    if (showOwned) {
      visible.add(row);
      notes.set(row,isDefault(row.item)?t('common.defaultUnlock'):t('common.owned'));
    }
  }
  const list=rows.filter(row=>visible.delete(row));
  for (const row of corrections) {
    const {item}=row;
    const otherRow=unique.get(item.id);
    if (isDefault(item)) {
      notes.set(row,t('scan.correctDefault'));
      unlocked.add(item.id);
    } else if (!available(item,owned)) {
      notes.set(row,t('scan.correctOwned'));
      existing.add(item.id);
    } else if (!otherRow) unique.set(item.id,row);
    else if (otherRow!==row) notes.set(row,t('scan.duplicate',list.indexOf(otherRow)+1));
  }
  // Mark an id at most once, but keep each confirmed crop as its own sample.
  const checked=new Map(), samples=[];
  let correctedCount=0;
  for (const row of list) {
    if (!row.item) continue;
    const correcting=row.source==='manual' || row.chosen;
    if (available(row.item,owned)) {
      if (!row.checked) continue;
      if (!checked.has(row.item.id) || correcting) checked.set(row.item.id,row);
    } else if (!correcting) continue;
    samples.push(row);
    if (correcting) correctedCount++;
  }
  other+=unlocked.size;
  return {total:rows.length,existing:existing.size,other,list,selected:[...checked.values()],samples,correctedCount,
    hiddenCount:hidden.size,lowCount,
    pending,ignored,notes,added:unique.size,
    duplicates:rows.length-existing.size-other-unique.size-pending.length-ignored.length};
}

// A single persistence operation per batch. Undo only touches that batch.
export function batchOwned(state,items,timestamp) {
  const owned={...state.owned};
  for (const item of items) {
    if (isDefault(item)) continue;
    if (timestamp===undefined) delete owned[item.id];
    else if (available(item,owned)) owned[item.id]=timestamp;
  }
  return {...state,owned};
}
