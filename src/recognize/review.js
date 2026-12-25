import {isDefault} from '../config.js';
import {inScope,match} from './match.js';
import {search} from '../search.js';

export const available=(item,owned)=>item && !isDefault(item) && owned[item.id]===undefined;
export function reviewCell(cell,library,scope,templates) {
  const result=match(cell,library,scope,templates);
  return {...result,cell,scope,source:result.high?'auto':'candidate',checked:result.high,choice:0,rar:cell.rar};
}

export function choose(row,index,rar,owned) {
  const group=row.choices[index];
  row.choice=index;
  row.rar=rar;
  row.item=group?.variants.find(i=>i.rar===rar && available(i,owned));
  row.checked=!!row.item;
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
  row.pending=true;
  row.checked=false;
  row.query='';
  row.variants=null;
}

export function assign(row,item,owned) {
  row.item=item;
  row.rar=item.rar;
  row.source='manual';
  row.pending=false;
  row.checked=available(item,owned);
  row.variants=null;
}

export function summarize(blocks,owned) {
  const rows=blocks.flatMap(b=>b.rows);
  const unique=new Map(), existing=new Set();
  const pending=[], ignored=[], manual=[], notes=new Map();
  let other=0;
  for (const row of rows) {
    const {item,choices}=row;
    if (row.ignored) { ignored.push(row);continue; }
    if (row.pending) { pending.push(row);continue; }
    if (row.source==='manual') { manual.push(row);continue; }
    if (item && isDefault(item)) { other++; continue; }
    if (item && !available(item,owned)) { existing.add(item.id); continue; }
    if (!item && !choices.some(g=>g.variants.some(i=>available(i,owned)))) { other++; continue; }
    const key=item?.id ?? row;
    const prev=unique.get(key);
    if (!prev || !prev.edited && (row.edited || !prev.high && row.high)) unique.set(key,row);
  }
  // Keep explicit corrections visible in their original slots, even on conflicts.
  const visible=new Set([...unique.values(),...manual]);
  const list=rows.filter(row=>visible.delete(row));
  for (const row of manual) {
    const {item}=row;
    const otherRow=unique.get(item.id);
    if (isDefault(item)) {
      notes.set(row,'默认解锁');
      other++;
    } else if (!available(item,owned)) {
      notes.set(row,'已拥有');
      existing.add(item.id);
    } else if (otherRow) notes.set(row,'与第 '+(list.indexOf(otherRow)+1)+' 行重复');
    else unique.set(item.id,row);
  }
  const checked=new Map();
  for (const row of list) {
    if (!row.checked || !available(row.item,owned)) continue;
    if (!checked.has(row.item.id) || row.source==='manual') checked.set(row.item.id,row);
  }
  return {total:rows.length,existing:existing.size,other,list,selected:[...checked.values()],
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
