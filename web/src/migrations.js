import {t} from './i18n.js';
import {recognitionName,recognitionVersion,upgradeRecognition} from './recognize/templates.js';
import {defaults,key,validate} from './store.js';

export const storageVersion={local:1,idb:recognitionVersion};
const stamp='schema-index:storage';
const stores=['templates','samples'];
const equal=(a,b)=>a.local===b.local && a.idb===b.idb;
export function localSnapshot(storage=localStorage) {
  const values={};
  for(let i=0;i<storage.length;i++) {
    const k=storage.key(i);
    if(k?.startsWith('schema-index:')) values[k]=storage.getItem(k);
  }
  return values;
}
function setLocal(storage,values) {
  const before=localSnapshot(storage);
  for(const k of Object.keys(before)) if(!(k in values)) storage.removeItem(k);
  for(const [k,v] of Object.entries(values)) if(before[k]!==v) storage.setItem(k,v);
}
function open(name,version,upgrade) {
  return new Promise((resolve,reject)=>{
    const request=indexedDB.open(name,version);
    let empty=false;
    request.onupgradeneeded=e=>{
      if(!upgrade) {empty=true;request.transaction.abort();}
      else upgrade(request,e.oldVersion);
    };
    request.onerror=()=>empty?resolve(null):reject(request.error);
    request.onsuccess=()=>resolve(request.result);
  });
}
function transaction(db,names,mode,fn) {
  return new Promise((resolve,reject)=>{
    const tx=db.transaction(names,mode);
    let result;
    tx.oncomplete=()=>resolve(result?.());
    tx.onabort=()=>reject(tx.error||Error(t('migration.abort')));
    try {result=fn(tx);} catch(error) {tx.abort();reject(error);}
  }).finally(()=>db.close());
}

// Read before requesting a version upgrade. A missing database stays absent on export.
export async function readRecognition() {
  const db=await open(recognitionName);
  if(!db) return {templates:[],samples:[],version:0};
  const names=db.version===1?['samples']:stores;
  return transaction(db,names,'readonly',tx=>{
    const requests=names.map(name=>{
      const s=tx.objectStore(name);
      return [s.getAllKeys(),s.getAll()];
    });
    return ()=>{
      const [templates,samples=[]]=requests.map(([keys,rows])=>
        rows.result.map((row,i)=>({key:keys.result[i],row})));
      return {templates,samples,version:db.version};
    };
  });
}
async function writeRecognition(data,replace) {
  const db=await open(recognitionName,recognitionVersion,upgradeRecognition);
  await transaction(db,stores,'readwrite',tx=>{
    for(const name of stores) {
      const store=tx.objectStore(name);
      if(replace) store.clear();
      for(const {key,row} of data[name]) store.add(row,key);
    }
  });
}
export const appendRecognition=data=>writeRecognition(data,false);
export async function backup(snapshot) {
  const db=await open('schema-index-backups',1,r=>r.result.createObjectStore('backups',{autoIncrement:true}));
  await transaction(db,'backups','readwrite',tx=>{
    const s=tx.objectStore('backups');
    s.add(snapshot);
    const keys=s.getAllKeys();
    keys.onsuccess=()=>{for(const id of keys.result.slice(0,-3)) s.delete(id);};
  });
}

export function baseline(state) {
  const initial=defaults();
  return validate({...initial,...state,settings:{...initial.settings,...state.settings}});
}
export const registry=[{
  from:{local:0,idb:0},to:storageVersion,targets:['localStorage','schema-index-recognition'],
  apply(snapshot) {
    const local={...snapshot.local};
    if(local[key]!=null) local[key]=JSON.stringify(baseline(JSON.parse(local[key])));
    return {...snapshot,local};
  }
}];

export async function migrate({storage=localStorage,steps=registry,target=storageVersion,
  read=readRecognition,saveBackup=backup,write=writeRecognition}={}) {
  let version=JSON.parse(storage.getItem(stamp)||'null')??{local:0,idb:0};
  if(equal(version,target)) return;
  const original={time:Date.now(),local:localSnapshot(storage),recognition:await read()};
  let writing=false;
  try {
    await saveBackup(original);
    let next=structuredClone(original);
    for(const step of steps) {
      if(!equal(version,step.from)) continue;
      next=step.apply(next);
      version=step.to;
      if(equal(version,target)) break;
    }
    if(!equal(version,target)) throw Error(t('migration.version'));
    next.local[stamp]=JSON.stringify(version);
    writing=true;
    // The IDB write is a single atomic transaction. Commit the marker last.
    const { [stamp]:marker,...values }=next.local;
    setLocal(storage,values);
    await write(next.recognition,true);
    storage.setItem(stamp,marker);
  } catch(error) {
    if(writing) {
      try {
        setLocal(storage,original.local);
        await write(original.recognition,true);
      } catch(restore) {error.message+=t('migration.restore')+restore.message;}
    }
    throw Object.assign(error,{snapshot:original});
  }
}

export function migrationError(error,root) {
  const message=document.createElement('p');
  message.textContent=t('migration.failed')+error.message;
  const retry=document.createElement('button');
  retry.textContent=t('common.retry');
  retry.onclick=()=>location.reload();
  const download=document.createElement('button');
  download.textContent=t('migration.export');
  download.onclick=()=>{
    const data=JSON.stringify(error.snapshot??localSnapshot(),(_,v)=>ArrayBuffer.isView(v)?Array.from(v):v);
    const a=document.createElement('a');
    a.href=URL.createObjectURL(new Blob([data],{type:'application/json'}));
    a.download='schema-index-backup.json';
    a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),1000);
  };
  root.replaceChildren(message,download,retry);
}
export const exclusive=fn=>globalThis.navigator?.locks?.request
  ? navigator.locks.request('schema-index:migration',fn):fn();
