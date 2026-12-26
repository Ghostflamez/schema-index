import {t} from '../i18n.js';
import {record} from '../api/cache.js';
import {tfURL} from './vendor.js';
import {inScope,itemScope} from './match.js';

function requireTF() {
  if(typeof globalThis.tf?.loadLayersModel!=='function')
    throw Error(t('model.init'));
  return globalThis.tf;
}
export async function loadTF(mode) {
  if(globalThis.tf) return requireTF();
  await new Promise((resolve,reject)=>{
    const script=document.createElement('script');
    // A CORS response lets the service worker cache a successful CDN load.
    if(mode==='cloud') script.crossOrigin='anonymous';
    script.src=mode==='local'?'./vendor/tf.es2017.min.js':tfURL;
    const timer=setTimeout(()=>{ script.remove();reject(Error(t('model.timeout'))); },30000);
    script.onload=()=>{clearTimeout(timer);resolve();};
    script.onerror=()=>{clearTimeout(timer);reject(Error(t('model.load')+script.src));};
    document.head.append(script);
  });
  return requireTF();
}
function unit(vec) {
  const norm=Math.hypot(...vec);
  if(!Number.isFinite(norm)) throw Error('Invalid embedding');
  return Float32Array.from(vec,v=>v/(norm||1));
}
export async function download(m,api) {
  const [model,weights,galleryIndex,gallery]=await Promise.all(['model','weights','galleryIndex','gallery'].map(async k=>{
    const url=m.files[k];
    if(!url.startsWith('/api/v1/model/files/'+m.version+'/')) throw Error('Invalid file path');
    const r=await fetch((api.apiBase||'')+url,{credentials:'omit',redirect:'error',signal:AbortSignal.timeout(30000)});
    if(!r.ok) throw Error(t('model.download')+k+' HTTP '+r.status);
    return k==='model'||k==='galleryIndex'?r.json():r.arrayBuffer();
  }));
  return {m,model,weights,galleryIndex,gallery};
}
export async function buildModel(tf,{m,model,weights,galleryIndex,gallery}) {
  const d=m.embeddingDim, data=new Float32Array(gallery);
  if(!Number.isInteger(d)||d<1||d>4096||!galleryIndex.length||data.length!==galleryIndex.length*d)
    throw Error('Gallery dimensions');
  const rows=galleryIndex.map((row,i)=>({...row,vec:unit(data.subarray(i*d,(i+1)*d))}));
  const net=await tf.loadLayersModel(tf.io.fromMemory({modelTopology:model.modelTopology,
    weightSpecs:model.weightsManifest.flatMap(w=>w.weights),weightData:weights}));
  function embed(grays) {
    const results=[];
    for(let n=0;n<grays.length;n+=32) {
      const batch=grays.slice(n,n+32);
      const input=new Float32Array(batch.length*4096);
      batch.forEach((g,i)=>{
        if(g.length!==4096) throw Error('Expected a 64×64 image');
        input.set(g,i*4096);
      });
      const values=tf.tidy(()=>net.predict(tf.tensor4d(input,[batch.length,64,64,1]).div(255)).dataSync());
      if(values.length!==batch.length*d) throw Error('Model dimensions');
      batch.forEach((_,i)=>results.push(unit(values.subarray(i*d,(i+1)*d))));
    }
    return results;
  }
  try { embed([new Uint8Array(4096).fill(128)]); }
  catch(e) { net.dispose();throw e; }
  return {version:m.version,rows,embed,fusion:m.fusion||{},dispose:()=>net.dispose()};
}

export function provider({store=record,fetchBundle=download,runtime=loadTF,build=buildModel}={}) {
  let active,timer,updating,source,manifest,checkedAt;
  let catalog;
  function setCatalog(items) {
    const groups=new Map(),byId=new Map();
    for(const item of items) {
      const name=item.en.trim();
      if(!groups.has(name)) groups.set(name,[]);
      groups.get(name).push(item);
      if(item.id) byId.set(item.id,groups.get(name));
    }
    catalog={groups,byId};
  }
  // Resolve at lookup time so even an unchanged cached model follows a new catalog.
  async function gallery(scope) {
    if(!active) return [];
    if(!catalog) return active.rows.filter(r=>!scope || r.scope===scope || r.scope?.startsWith(scope+'/'));
    const {groups,byId}=catalog;
    const rows=[];
    for(const row of active.rows) {
      const key=row.key?.trim();
      const members=groups.get(row.en?.trim()) ?? groups.get(key) ?? byId.get(key);
      const item=members?.find(item=>inScope(item,scope));
      if(item) rows.push({...row,en:item.en.trim(),scope:itemScope(item)});
    }
    return rows;
  }
  let reason='';
  const listeners=new Set();
  const status=()=>({
    version:active?.version,createdAt:manifest?.createdAt,metrics:manifest?.metrics,
    checking:!!updating,checkedAt,reason,mode:source?.mode??'static'
  });
  const notify=()=>listeners.forEach(fn=>fn(status()));
  function failure(error) {
    reason=error?.message || t('model.fail');
    console.warn('[SCHEMA//INDEX] '+reason,error);
  }
  async function refresh(api) {
    const current='model:'+api.mode+':'+(api.apiBase?api.apiBase+':':'');
    const read=key=>store(current+key).catch(()=>null);
    let m;
    reason='';
    try {
      m=await api.call('/model/current');
      if(!m?.version) throw Error(t('model.missing'));
    } catch(error) { failure(error); }
    const fallback=await read('version');
    for(const version of new Set([m?.version,fallback])) {
      if(!version) continue;
      if(active?.version===version) return;
      try {
        let bundle=await read(version);
        if(!bundle && version===m?.version) bundle=await fetchBundle(m,api);
        if(!bundle) continue;
        const next=await build(await runtime(api.vendor==='local'?'local':api.mode),bundle);
        const old=active;
        active=next;
        manifest=bundle.m;
        old?.dispose();
        try {
          if(fallback!==version) await store(current+version,bundle);
          await store(current+'version',version);
          if(fallback && fallback!==version) {
            const previous=await read('previous');
            await store(current+'previous',fallback);
            if(previous && previous!==version && previous!==fallback) await store(current+previous,null);
          }
        } catch {}
        return;
      } catch(error) { failure(error); }
    }
  }
  function check(api=source) {
    if(!api || api.mode==='static' || api.features?.model===false) return Promise.resolve();
    if(updating) return updating;
    source=api;
    updating=refresh(api).catch(failure).finally(()=>{
      checkedAt=new Date().toISOString();
      updating=null;
      notify();
    });
    notify();
    return updating;
  }
  return {
    start(api) {
      source=api.features?.model===false?undefined:api;
      clearInterval(timer);
      if(!source || api.mode==='static') return;
      timer=setInterval(()=>check(),30*60*1000);
      return check();
    },
    check,status,
    subscribe(fn) {
      listeners.add(fn);
      fn(status());
      return ()=>listeners.delete(fn);
    },
    available:async()=>!!active,
    version:()=>active?.version??null,
    embed:async grays=>active?.embed(grays)??[],
    setCatalog,gallery,
    async prepare(cells,scope) {
      for(const cell of cells) delete cell.model;
      if(!active) return reason || (updating?t('common.loading'):source?.mode==='static'?t('common.static'):t('model.notLoaded'));
      try {
        const snapshot=active;
        const vectors=await this.embed(cells.map(c=>c.gray));
        const gallery=await this.gallery(scope);
        if(active!==snapshot) return t('model.switch');
        cells.forEach((cell,i)=>{
          if(vectors[i]?.some(Boolean)) cell.model={vec:vectors[i],gallery,fusion:snapshot.fusion,version:snapshot.version};
        });
      } catch(error) {
        failure(error);
        notify();
        return reason;
      }
    }
  };
}
export const model=provider();
