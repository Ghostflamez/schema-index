import {quantize,unpack} from './match.js';

export const maxTemplates=2000;
const storeName='samples';
function transaction(mode,run) {
  return new Promise((resolve,reject)=>{
    const request=indexedDB.open('schema-index-recognition',1);
    request.onupgradeneeded=()=>{
      const store=request.result.createObjectStore(storeName,{autoIncrement:true});
      store.createIndex('item','id');
    };
    request.onerror=()=>reject(request.error);
    request.onsuccess=()=>{
      const db=request.result;
      const tx=db.transaction(storeName,mode);
      tx.oncomplete=()=>{db.close();resolve(result?.result);};
      tx.onabort=()=>{db.close();reject(tx.error);};
      const result=run(tx.objectStore(storeName));
    };
  });
}
export async function loadTemplates() {
  const rows=await transaction('readonly',s=>s.getAll());
  return rows.map(({id,observed,bytes})=>({id,observed,vector:unpack(bytes)}));
}
export function learn(rows) {
  return transaction('readwrite',store=>{
    for (const {item,cell} of rows) store.add({id:item.id,observed:cell.rar,bytes:quantize(cell.vector)});
    const request=store.getAllKeys();
    request.onsuccess=()=>{
      const keys=request.result;
      for (let i=0;i<keys.length-maxTemplates;i++) store.delete(keys[i]);
    };
  });
}
export const clearTemplates=()=>transaction('readwrite',s=>s.clear());
