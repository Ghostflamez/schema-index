import {subcategoryKey} from '../config.js';
import {record} from './cache.js';

import {collectionFields} from '../store.js';
const preferences=['showUnavailable','showGone'];
const fields=[...collectionFields,'settings'];
// 默认关闭不产生初始写入，避免新设备第一次拉取时覆盖服务器的选择。
const maps=state=>({
  ...Object.fromEntries(collectionFields.map(path=>[path,state[path]||{}])),
  settings:Object.fromEntries(preferences.filter(k=>state.settings?.[k]).map(k=>[k,true]))
});
export const hasData=state=>collectionFields.some(p=>Object.keys(state[p]||{}).length) || preferences.some(k=>state.settings?.[k]);
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
function batches(ops) {
  const result=[];
  let batch=[],size=128;
  for(const op of ops) {
    const bytes=new TextEncoder().encode(JSON.stringify(op)).length+1;
    if(batch.length && (size+bytes>1024*1024 || batch.length>=200)) {
      result.push(batch);
      batch=[];
      size=128;
    }
    size+=bytes;
    batch.push(op);
  }
  if(batch.length) result.push(batch);
  return result;
}

export function collectionQueue(api,key,getState,apply,storage=localStorage) {
  const saved=JSON.parse(storage.getItem(key)||'{}');
  let {rev=0,last=0,shadow,ops=[]}=saved;
  function persist() {
    storage.setItem(key,JSON.stringify({rev,last,shadow,ops}));
  }
  function track(state) {
    const next=maps(state);
    for(const path of fields) {
      const before=shadow?.[path]||{};
      for(const key of new Set([...Object.keys(before),...Object.keys(next[path])])) {
        const value=next[path][key]??(path==='settings'?false:null);
        if(same(before[key]??null,value)) continue;
        last=Math.max(Date.now(),last+1);
        ops=ops.filter(op=>op.key!==key||op.path!==path);
        ops.push({path,key,value,at:last});
      }
    }
    shadow=next;
    persist();
  }
  async function flush() {
    const chunks=batches(ops);
    let response;
    if(!chunks.length) response=await api.call('/collection');
    for(const chunk of chunks) {
      response=await api.call('/collection/ops','POST',{baseRev:rev,ops:chunk});
      ops=ops.filter(op=>!chunk.includes(op));
      rev=response.rev;
    }
    rev=response.rev;
    const next=maps({});
    for(const path of fields) {
      for(const [key,{value,at}] of Object.entries(response.state[path]||{})) {
        if(value!==null) next[path][key]=value;
        last=Math.max(last,at);
      }
    }
    // Local writes made while awaiting a response must stay visible.
    for(const {path,key,value} of ops) {
      if(value===null) delete next[path][key];
      else next[path][key]=value;
    }
    const synced=maps(next), local=getState();
    if(!same(maps(local),synced)) apply({...local,...synced,
      settings:{...local.settings,...Object.fromEntries(preferences.map(k=>[k,!!synced.settings[k]]))}});
    shadow=synced;
    persist();
  }
  return {track,flush,initial:!shadow,pending:()=>ops.length,
    initialize(merge=true) {
      if(merge) track(getState());
      else { shadow=maps(getState()); ops=[]; persist(); }
    }};
}

export function uploadQueue(api,key,store=record) {
  let jobs=[];
  // Serialize writes so a late IDB callback cannot resurrect a cancelled batch.
  let writes=Promise.resolve();
  const save=()=>{
    const snapshot=structuredClone(jobs);
    return writes=writes.catch(()=>{}).then(()=>store(key,snapshot));
  };
  async function load() { jobs=await store(key)||[]; }
  async function enqueue(rows,stamp) {
    const samples=rows.map(({item,cell,source})=>({
      clientId:crypto.randomUUID(),gray:btoa(String.fromCharCode(...cell.gray)),
      id:item.id,en:item.en.trim(),scope:[item.cat,subcategoryKey(item)].filter(Boolean).join('/'),
      shape:cell.wide?'wide':'square',source,rarity:item.rar||cell.rar||'',free:!!cell.free,ts:new Date(stamp).toISOString()
    }));
    const parts=batches(samples).map(samples=>({batchId:crypto.randomUUID(),samples}));
    jobs.push(...parts);
    try { await save(); }
    catch(error) {
      jobs=jobs.filter(job=>!parts.includes(job));
      throw error;
    }
    return parts.map(p=>p.batchId);
  }
  async function undo(ids) {
    for(const batchId of ids) {
      const job=jobs.find(j=>j.batchId===batchId);
      jobs=jobs.filter(j=>j!==job);
      if(!job || job.sent) jobs.unshift({batchId,remove:true});
    }
    await save();
  }
  async function flush() {
    while(jobs.length) {
      const job=jobs[0],{batchId,samples}=job;
      if(job.remove) await api.call('/samples/batch/'+encodeURIComponent(batchId),'DELETE');
      else {
        job.sent=true;
        await save();
        if(!jobs.includes(job)) continue;
        await api.call('/samples','POST',{batchId,samples});
      }
      jobs=jobs.filter(j=>j!==job);
      await save();
    }
  }
  return {load,enqueue,undo,flush,pending:()=>jobs.length};
}
