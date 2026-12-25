import {quantize,unpack} from './match.js';

export const maxTemplates=2000;
export const maxSamples=5000;
export const recognitionVersion=2;
export const recognitionName='schema-index-recognition';
export function upgradeRecognition(request,oldVersion) {
  const db=request.result;
  // v1.7 stored quantized templates in "samples". Preserve keys and indexes.
  if(oldVersion===1) request.transaction.objectStore('samples').name='templates';
  else db.createObjectStore('templates',{autoIncrement:true}).createIndex('item','id');
  db.createObjectStore('samples',{autoIncrement:true}).createIndex('source','source');
}
function transaction(name,mode,run) {
  return new Promise((resolve,reject)=>{
    const request=indexedDB.open(recognitionName,recognitionVersion);
    request.onupgradeneeded=event=>upgradeRecognition(request,event.oldVersion);
    request.onerror=()=>reject(request.error);
    request.onsuccess=()=>{
      const db=request.result;
      const tx=db.transaction(name,mode);
      tx.oncomplete=()=>{db.close();resolve(typeof result==='function'?result():result?.result);};
      tx.onabort=()=>{db.close();reject(tx.error);};
      const result=run(tx.objectStore(name));
    };
  });
}
export async function loadTemplates() {
  const rows=await transaction('templates','readonly',s=>s.getAll());
  return rows.map(({id,observed,bytes})=>({id,observed,vector:unpack(bytes)}));
}
export function learn(rows) {
  return transaction('templates','readwrite',store=>{
    for (const {item,cell} of rows) store.add({id:item.id,observed:cell.rar,bytes:quantize(cell.vector)});
    const request=store.getAllKeys();
    request.onsuccess=()=>{
      const keys=request.result;
      for (let i=0;i<keys.length-maxTemplates;i++) store.delete(keys[i]);
    };
  });
}
export const clearTemplates=()=>transaction('templates','readwrite',s=>s.clear());
export const clearSamples=()=>transaction('samples','readwrite',s=>s.clear());
export const countTemplates=()=>transaction('templates','readonly',s=>s.count());
export const countSamples=()=>transaction('samples','readonly',s=>s.count());

// v1.8 读取约定：schema-index-recognition v2，samples，自增主键按写入顺序排列。
// gray: Uint8Array(4096)，64×64 单通道，左上起逐行，0 黑 255 白，已遮挡并等比填充。
// id: 确认后的物品 id，en: 英文名（去除两端空白，同名组标签）。
// scope: 截图所在区块的 "cat/sub"、"cat" 或空串（未知），不随全库改选变化。
// shape: "wide" 或 "square"。source: "auto"、"candidate" 或 "manual"。
// timestamp: 确认时的 Unix 毫秒时间戳。无需保存原图、文件名或 OCR 文本。
export function saveSamples(rows,timestamp) {
  return transaction('samples','readwrite',store=>{
    const inserted=rows.map(({item,cell,scope,source,learned})=>store.add({
      gray:cell.gray,id:item.id,en:item.en.trim(),scope,shape:cell.wide?'wide':'square',source,timestamp,
      // Local template error statistics only. The upload schema stays unchanged.
      ...(learned && source==='manual'?{corrected:true}:{})
    }));
    const keys=store.getAllKeys();
    keys.onsuccess=()=>{
      const overflow=keys.result.length-maxSamples;
      if (overflow<=0) return;
      // Equal index keys are ordered by primary key. Read only keys, not 20 MB of crops.
      const auto=store.index('source').getAllKeys('auto',overflow);
      auto.onsuccess=()=>{
        const remove=new Set(auto.result);
        for (const key of keys.result) {
          if (remove.size>=overflow) break;
          remove.add(key);
        }
        for (const key of remove) store.delete(key);
      };
    };
    return ()=>inserted.map(request=>request.result);
  });
}
export function deleteSamples(keys) {
  return transaction('samples','readwrite',store=>{
    for (const key of keys) store.delete(key);
  });
}
