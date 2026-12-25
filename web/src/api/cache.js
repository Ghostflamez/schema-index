// Keep outbox and models outside the v1 recognition DB so upgrades preserve templates.
export function record(key,value) {
  return new Promise((resolve,reject)=>{
    const open=indexedDB.open('schema-index-api',1);
    open.onupgradeneeded=()=>open.result.createObjectStore('records');
    open.onerror=()=>reject(open.error);
    open.onsuccess=()=>{
      const db=open.result;
      const store=db.transaction('records',value===undefined?'readonly':'readwrite').objectStore('records');
      const req=value===undefined?store.get(key):value===null?store.delete(key):store.put(value,key);
      store.transaction.oncomplete=()=>{db.close();resolve(req.result);};
      store.transaction.onabort=()=>{db.close();reject(req.error);};
    };
  });
}
