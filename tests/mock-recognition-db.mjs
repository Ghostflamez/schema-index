// Minimal in-memory IndexedDB subset used by the recognition stores.
import assert from 'node:assert/strict';
export const settle=()=>new Promise(resolve=>setImmediate(resolve));

export function recognitionDB(t,oldTemplate) {
  const stores={};
  const records=new Map();
  let version=oldTemplate?1:0;
  function createObjectStore(name) {
    assert.ok(!stores[name]);
    const values=new Map();
    let sequence=0;
    const indexes=new Set();
    const store={
      values,
      set name(next){delete stores[name];stores[next]=store;name=next;},
      createIndex(key){indexes.add(key);},
      index(key){
        assert.ok(indexes.has(key));
        return {getAllKeys(value,count){
          const keys=[...values].filter(([,v])=>v[key]===value).map(([k])=>k);
          return asyncResult(keys.slice(0,count));
        }};
      },
      add(row){values.set(++sequence,structuredClone(row));return {result:sequence};},
      getAll(){return {result:[...values.values()]};},
      count(){return {result:values.size};},
      getAllKeys(){return asyncResult([...values.keys()]);},
      delete(key){values.delete(key);},
      clear(){values.clear();}
    };
    return stores[name]=store;
  }
  function asyncResult(result) {
    const request={result};
    queueMicrotask(()=>request.onsuccess?.());
    return request;
  }
  if (oldTemplate) createObjectStore('samples').add(oldTemplate);
  const db={
    close(){},createObjectStore,
    transaction(name){
      const tx={objectStore:()=>stores[name]};
      // Complete after all nested index request callbacks.
      queueMicrotask(()=>queueMicrotask(()=>queueMicrotask(()=>tx.oncomplete())));
      return tx;
    }
  };
  globalThis.indexedDB={open(name,next){
    if (name==='schema-index-api') {
      const request={result:{close(){},transaction(){
        const store={
          get:key=>({result:records.get(key)}),
          put:(value,key)=>{records.set(key,structuredClone(value));return {result:key};}
        };
        const tx=store.transaction={objectStore:()=>store};
        queueMicrotask(()=>tx.oncomplete());
        return tx;
      }}};
      queueMicrotask(()=>request.onsuccess());
      return request;
    }
    assert.equal(name,'schema-index-recognition');
    assert.equal(next,2);
    const request={result:db,transaction:{objectStore:key=>stores[key]}};
    queueMicrotask(()=>{
      if (version<next) request.onupgradeneeded({oldVersion:version});
      version=next;
      request.onsuccess();
    });
    return request;
  }};
  t.after(()=>delete globalThis.indexedDB);
  return stores;
}
