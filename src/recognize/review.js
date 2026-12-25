import {isDefault} from '../config.js';
import {match} from './match.js';

export const available=(item,owned)=>item && !isDefault(item) && owned[item.id]===undefined;
export function reviewCell(cell,library,scope,templates) {
  const result=match(cell,library,scope,templates);
  return {...result,cell,checked:result.high,choice:0,rar:cell.rar};
}

export function choose(row,index,rar,owned) {
  const group=row.choices[index];
  row.choice=index;
  row.rar=rar;
  row.item=group?.variants.find(i=>i.rar===rar && available(i,owned));
  row.checked=!!row.item;
  row.manual=true;
}

export function summarize(blocks,owned) {
  const rows=blocks.flatMap(b=>b.rows);
  const unique=new Map(), existing=new Set();
  let other=0;
  for (const row of rows) {
    const {item,choices}=row;
    if (row.ignored || item && isDefault(item)) { other++; continue; }
    if (item && !available(item,owned)) { existing.add(item.id); continue; }
    if (!item && !choices.some(g=>g.variants.some(i=>available(i,owned)))) { other++; continue; }
    const key=item?.id ?? row;
    const prev=unique.get(key);
    if (!prev || row.manual && !prev.manual || !prev.manual && !prev.high && row.high) unique.set(key,row);
  }
  const list=[...unique.values()];
  const selected=list.filter(r=>r.checked && available(r.item,owned));
  return {total:rows.length,existing:existing.size,other,list,selected,
    duplicates:rows.length-existing.size-other-list.length};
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
