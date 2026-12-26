import {t} from './i18n.js';
import {key,defaults,validate,collectionFields as fields} from './store.js';
import {localSnapshot,readRecognition,appendRecognition,baseline,exclusive} from './migrations.js';

const syncKey='schema-index:sync:local:local';
const marker='schema-index:migrated';
const encode=bytes=>btoa(String.fromCharCode(...bytes));
const decode=text=>Uint8Array.from(atob(text),c=>c.charCodeAt(0));
const types={templates:'bytes',samples:'gray'};

export async function pack(storage=localStorage,read=readRecognition) {
  const local=localSnapshot(storage);
  // A cloud login is a bearer credential, never send it to another origin.
  for(const name of Object.keys(local)) if(/^schema-index:session(:|$)/.test(name)) delete local[name];
  const result={local};
  const db=await read();
  for(const [name,field] of Object.entries(types))
    result[name]=db[name].map(({row})=>({...row,[field]:encode(row[field])}));
  return result;
}

export async function transition({from,to,origins},{
  page=location,storage=localStorage,request=fetch,collect=pack,sw=navigator.serviceWorker,
  show=text=>{
    document.querySelector('#status').textContent=text;
    document.querySelector('a').hidden=false;
  }
}={}) {
  const target=origins.find(x=>x.from===page.origin)?.to;
  const go=url=>page.replace(url);
  try {
    const registration=await sw?.getRegistration(from);
    if(registration?.scope===page.origin+from) await registration.unregister();
  } catch {}
  if(!target) return go(to);
  await exclusive(async()=>{
    try {
      if(storage.getItem(marker)!==target) {
        const body=JSON.stringify(await collect(storage));
        const res=await request(target+'/api/v1/migration',{method:'POST',headers:{'Content-Type':'application/json'},
          body,credentials:'omit',redirect:'error',signal:AbortSignal.timeout(60000)});
        if(res.status===413) throw Error(t('migration.limit'));
        if(res.status===409) throw Error(t('migration.pending'));
        if(!res.ok || !(await res.json()).ok) throw Error(t('migration.rejected'));
        storage.setItem(marker,target);
      }
      go(target+'/');
    } catch(error) {
      show(t('migration.offline')+error.message);
    }
  });
}

function records(local) {
  const data=local[key]?baseline(JSON.parse(local[key])):defaults();
  const edits=JSON.parse(local['schema-index:edits']||'{}');
  const pending=JSON.parse(local[syncKey]||'{}').ops||[];
  const rows=new Map();
  for(const path of fields) {
    for(const id of new Set([...Object.keys(data[path]),...Object.keys(edits[path]||{})])) {
      const value=data[path][id]??null;
      const at=edits[path]?.[id]??(path==='owned'?value:0)??0;
      rows.set(path+':'+id,{path,key:id,value,at});
    }
  }
  for(const op of pending) if(fields.includes(op.path)) rows.set(op.path+':'+op.key,op);
  return {data,rows};
}
export function mergeLocal(current,incoming,remote={}) {
  const {data,rows}=records(current);
  const source=records(incoming);
  if(!current[key]) data.settings=source.data.settings;
  for(const path of fields) for(const [id,r] of Object.entries(remote[path]||{})) {
    const k=path+':'+id;
    if(!rows.has(k)||rows.get(k).at<r.at) rows.set(k,{path,key:id,...r});
  }
  const added=new Set();
  for(const [k,row] of source.rows) {
    if(rows.has(k) && rows.get(k).at>=row.at) continue;
    rows.set(k,row);
    if(row.path==='owned' && row.value!==null) added.add(row.key);
  }
  const edits={};
  for(const {path,key:id,value,at} of rows.values()) {
    if(Object.hasOwn(Object.prototype,id)||!Number.isSafeInteger(at)||at<0) throw Error(t('migration.invalid'));
    if(value===null) delete data[path][id];
    else data[path][id]=value;
    (edits[path]??={})[id]=at;
  }
  return {data:validate(data),edits,count:added.size};
}

async function digest(row,field) {
  const hash=await crypto.subtle.digest('SHA-256',row[field]);
  return row.id+':'+encode(new Uint8Array(hash));
}
export async function mergeImages(current,packet) {
  const additions={templates:[],samples:[]};
  for(const [name,field] of Object.entries(types)) {
    const seen=new Set(await Promise.all(current[name].map(({row})=>digest(row,field))));
    const rows=packet[name].map(row=>({...row,[field]:decode(row[field])}));
    const hashes=await Promise.all(rows.map(row=>digest(row,field)));
    rows.forEach((row,i)=>{
      if(!row.id || !row[field].length || (field==='gray' && row.gray.length!==4096)) throw Error(t('migration.image'));
      if(seen.has(hashes[i])) return;
      seen.add(hashes[i]);
      additions[name].push({row});
    });
  }
  return additions;
}

export async function receive(api,{storage=localStorage,read=readRecognition,append=appendRecognition}={}) {
  const packet=await api.call('/migration');
  if(!packet?.id) return;
  const current=localSnapshot(storage);
  const {state}=await api.call('/collection');
  const {data,edits,count}=mergeLocal(current,packet.local,state);
  const images=await mergeImages(await read(),packet);
  await append(images);
  for(const [k,v] of Object.entries(packet.local)) {
    if(!k.startsWith('schema-index:') || /^schema-index:(session|owner|sync|storage|edits|migrated|local-host)(:|$)/.test(k)) continue;
    if(k!==key && !(k in current)) storage.setItem(k,v);
  }
  storage.setItem(key,JSON.stringify(data));
  storage.setItem('schema-index:edits',JSON.stringify(edits));
  await api.call('/migration','DELETE',{id:packet.id});
  return t('migration.result',{from:packet.from,size:count,templates:images.templates.length,samples:images.samples.length});
}
