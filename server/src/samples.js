import {randomUUID} from 'node:crypto';
import {check,fail,segment,string,object} from './http.js';
import {hmac,sha} from './auth.js';

export const grayOK=v=>typeof v==='string' && v.length===5464 && Buffer.from(v,'base64').length===4096 && Buffer.from(v,'base64').toString('base64')===v;
export function sampleOK(s) {
  return object(s) && grayOK(s.gray) && string(s.id,256) && string(s.en,256) &&
    string(s.scope) && ['wide','square'].includes(s.shape) && ['manual','candidate','auto'].includes(s.source) &&
    (s.rarity==='' || string(s.rarity,32)) && typeof s.free==='boolean' && string(s.ts,32) &&
    /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(\.\d+)?Z$/.test(s.ts) && Number.isFinite(Date.parse(s.ts));
}
export function stats(db,where,...params) {
  const result={total:0,accepted:0,quarantined:0,rejected:0};
  for(const {status,n} of db.all('SELECT status,count(*) n FROM samples WHERE '+where+' GROUP BY status',...params)) {
    result.total+=n;
    if(status!=='queued') result[status]=n;
  }
  return result;
}
export function relay(db,ml,{secret,clock}) {
  const owner=id=>hmac(secret,id);
  const add=(kind,user,batch,payload)=>db.run('INSERT INTO jobs(kind,owner,batch,payload) VALUES(?,?,?,?)',kind,user,batch,JSON.stringify(payload));
  let running;
  // One ordered, durable outbox. A DELETE queued during an in-flight POST runs after it.
  async function drain() {
    for(;;) {
      const job=db.get('SELECT * FROM jobs ORDER BY seq LIMIT 1');
      if(!job) return;
      const {kind,seq,owner}=job, data=JSON.parse(job.payload);
      let results=[];
      if(kind==='upload') {
        results=(await ml.samples(data)).results;
        if(results.length!==data.length || !results.every((r,i)=>r.sampleId===data[i].sampleId &&
          ['accepted','quarantined','rejected'].includes(r.status))) throw Error('Invalid ML results');
      } else if(kind==='delete') await ml.remove(data);
      else if(kind==='ban') await ml.quarantine(owner);
      else await ml.deleteUser(owner);
      db.transaction(()=>{
        if(!db.run('DELETE FROM jobs WHERE seq=?',seq).changes) return;
        for(const r of results) db.run('UPDATE samples SET status=? WHERE sid=?',r.status,r.sampleId);
      });
    }
  }
  function flush() {
    return running??=drain().catch(()=>false).finally(()=>{running=null;});
  }
  function upload(id,{batchId,samples}) {
    check(segment(batchId) && Array.isArray(samples) && samples.length>0 && samples.length<=200);
    check(samples.every(s=>sampleOK(s) && segment(s.clientId) &&
      Object.keys(s).every(k=>['clientId','gray','id','en','scope','shape','source','rarity','free','ts'].includes(k))));
    check(new Set(samples.map(s=>s.clientId)).size===samples.length);
    const digest=sha(JSON.stringify(samples)), userHash=owner(id);
    const existing=db.get('SELECT digest FROM batches WHERE id=? AND batch=?',id,batchId);
    if(existing) {
      if(existing.digest!==digest) fail(409,'conflict','批次已使用或已撤销');
      return;
    }
    const day=new Date(clock()).toISOString().slice(0,10);
    const count=db.get('SELECT n FROM quota WHERE id=? AND day=?',id,day)?.n??0;
    if(count+samples.length>3000) fail(429,'rate_limited','已达到每日样本限额');
    db.transaction(()=>{
      db.run('INSERT OR REPLACE INTO quota VALUES(?,?,?)',id,day,count+samples.length);
      db.run('INSERT INTO batches VALUES(?,?,?)',id,batchId,digest);
      const data=samples.map(({id:item,en,scope,shape,gray,source,rarity,free,ts})=>{
        const sampleId='srv-'+randomUUID();
        db.run("INSERT INTO samples VALUES(?,?,?,?,'queued')",sampleId,id,batchId,day);
        return {sampleId,userHash,batchId,gray,label:{id:item,en,scope,shape},source,rarity,free,ts};
      });
      add('upload',userHash,batchId,data);
    });
  }
  function remove(id,batch) {
    check(segment(batch));
    return db.transaction(()=>{
      const user=owner(id);
      const sampleIds=db.all('SELECT sid FROM samples WHERE id=? AND batch=?',id,batch).map(r=>r.sid);
      db.run('DELETE FROM jobs WHERE owner=? AND batch=? AND kind=?',user,batch,'upload');
      db.run('INSERT OR REPLACE INTO batches VALUES(?,?,NULL)',id,batch);
      db.run('DELETE FROM samples WHERE id=? AND batch=?',id,batch);
      if(sampleIds.length) add('delete',user,batch,{sampleIds});
      return {deleted:sampleIds.length};
    });
  }
  function purge(id,ban=false) {
    db.transaction(()=>{
      const user=owner(id);
      if(ban) {
        db.run('UPDATE users SET banned=1 WHERE id=?',id);
        db.run('DELETE FROM tokens WHERE id=?',id);
        db.run("UPDATE samples SET status='quarantined' WHERE id=?",id);
        db.run("DELETE FROM jobs WHERE owner=? AND kind='upload'",user);
      } else {
        db.run('DELETE FROM jobs WHERE owner=?',user);
        db.run('DELETE FROM users WHERE id=?',id);
      }
      add(ban?'ban':'purge',user,null,null);
    });
    return flush().then(()=>({ok:true}));
  }
  return {flush,remove,purge,idle:async()=>running,upload:async(id,body)=>{
    upload(id,body);
    await flush();
    const {batchId}=body;
    const {accepted}=stats(db,'id=? AND batch=?',id,batchId);
    const {queued}=db.get("SELECT count(*) queued FROM samples WHERE id=? AND batch=? AND status='queued'",id,batchId);
    return {batchId,accepted,queued};
  }};
}
