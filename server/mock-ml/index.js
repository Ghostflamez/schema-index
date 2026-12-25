import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {randomUUID} from 'node:crypto';
import {http,fail,check,missing,binary,mime,string,segment} from '../src/http.js';
import {sampleOK} from '../src/samples.js';
import {smallModel} from './model.js';
import {subcategoryKey} from '../../web/src/config.js';

const read=p=>JSON.parse(readFileSync(new URL('../../'+p,import.meta.url)));
const example=name=>read('contracts/examples/'+name+'.json');
const catalog=new Map(read('web/data/app-data.json').items.map(item=>[item.id,item]));
function reject(s) {
  const l=s.label;
  if(!segment(s.sampleId) || !segment(s.batchId) || !string(s.userHash) || !sampleOK({...s,...l})) return 'bad_format';
  const item=catalog.get(l.id);
  if(!item) return 'unknown_id';
  const scope=[item.cat,subcategoryKey(item)].filter(Boolean).join('/');
  if(!item.shape) {
    const png=readFileSync(new URL('../../web/'+item.icon,import.meta.url));
    item.shape=png.readUInt32BE(16)>1.5*png.readUInt32BE(20)?'wide':'square';
  }
  if(item.en.trim()!==l.en || scope!==l.scope || item.shape!==l.shape) return 'label_mismatch';
  let sum=0,squares=0;
  for(const v of Buffer.from(s.gray,'base64')) { sum+=v; squares+=v*v; }
  if(squares/4096-(sum/4096)**2<36) return 'blank_image';
}

export function mockML({key='local-development',mode='local'}={}) {
  const samples=new Map(), files=smallModel(), manifest=example('model.manifest');
  const {runs}=example('runs.response');
  function counts() {
    const c={accepted:0,quarantined:0,rejected:0}, users=new Map();
    for(const {result,sample} of samples.values()) {
      c[result.status]++;
      users.set(sample.userHash,1+(users.get(sample.userHash)||0));
    }
    return {...c,byUser:{top:[...users].sort((a,b)=>b[1]-a[1]).slice(0,10)}};
  }
  let training=false;
  return http(({req,path,method,body,query})=>{
    const op=method+' '+path;
    if(op==='GET /v1/health') {
      const {accepted,quarantined}=counts();
      return {status:'ok',mode,modelVersion:manifest.version,training,samples:{accepted,quarantined}};
    }
    if(req.headers['x-ml-key']!==key) fail(401,'unauthorized','invalid X-ML-Key');
    if(op==='GET /v1/stats') return {samples:counts(),models:{current:manifest.version,history:[manifest.version]}};
    if(op==='POST /v1/samples') {
      check(Array.isArray(body.samples) && body.samples.length>0 && body.samples.length<=500 && body.samples.every(s=>string(s?.sampleId)));
      return {results:body.samples.map(sample=>{
        const {sampleId}=sample;
        if(!samples.has(sampleId)) {
          const reason=reject(sample);
          samples.set(sampleId,{sample,result:{sampleId,status:reason?'rejected':'accepted',reasons:reason?[reason]:[]}});
        }
        return samples.get(sampleId).result;
      })};
    }
    const user=/^\/v1\/users\/([^/]+)(\/quarantine)?$/.exec(path);
    if(op==='DELETE /v1/samples'||(method==='DELETE' && user && !user[2])) {
      if(!user) check(segment(body.batchId)||Array.isArray(body.sampleIds)&&body.sampleIds.every(segment));
      let deleted=0;
      for(const [id,{sample}] of samples) {
        if(user?user[1]===sample.userHash:body.batchId?body.batchId===sample.batchId:body.sampleIds.includes(id)) {
          samples.delete(id);
          deleted++;
        }
      }
      return {deleted};
    }
    if(method==='POST' && user?.[2]) {
      let quarantined=0;
      for(const row of samples.values()) if(row.sample.userHash===user[1]) {
        row.result.status='quarantined';
        quarantined++;
      }
      return {quarantined};
    }
    if(op==='GET /v1/models/current') return manifest;
    const model=/^GET \/v1\/models\/([^/]+)\/([^/]+)$/.exec(op);
    if(model && model[1]===manifest.version && files.has(model[2])) return binary(files.get(model[2]),mime(model[2]));
    if(op==='POST /v1/train') {
      check(body.reason==='manual');
      if(training) fail(409,'busy','training');
      training=true;
      const runId='r-'+randomUUID(), now=new Date().toISOString();
      runs.unshift({...example('runs.response').runs[1],runId,startedAt:now,finishedAt:now,trigger:'manual',durationSec:0,reason:'mock'});
      setTimeout(()=>{training=false;},50).unref();
      return {runId};
    }
    if(op==='GET /v1/runs') {
      const n=Number(query.get('limit')??50);
      check(Number.isInteger(n)&&n>0);
      return {runs:runs.slice(0,n)};
    }
    if(op.startsWith('GET /v1/runs/')) return runs.find(r=>r.runId===path.slice(9))??missing();
    missing();
  },{mock:true});
}
if(process.argv[1] && pathToFileURL(process.argv[1]).href===import.meta.url)
  mockML({key:process.env.ML_KEY,mode:process.env.ML_MODE}).listen(Number(process.env.PORT||8731),'127.0.0.1');
