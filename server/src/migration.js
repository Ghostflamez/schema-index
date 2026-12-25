import {randomUUID} from 'node:crypto';
import {join,dirname} from 'node:path';
import {existsSync,mkdirSync,readFileSync,writeFileSync,renameSync,rmSync} from 'node:fs';
import {check,fail,missing,object} from './http.js';

export const maxMigration=64*1024*1024;
export function migrationAccess(req,res,origins) {
  const origin=req.headers.origin;
  if(req.socket.remoteAddress!=='127.0.0.1') fail(403);
  if(req.method==='POST'||req.method==='OPTIONS') {
    if(!origins.some(entry=>entry.from===origin)) fail(403,'forbidden','来源不在迁移名单中');
    res.setHeader('Access-Control-Allow-Origin',origin);
    res.setHeader('Vary','Origin');
    res.setHeader('Access-Control-Allow-Methods','POST');
    res.setHeader('Access-Control-Allow-Headers','Content-Type');
    if(req.headers['access-control-request-private-network']==='true')
      res.setHeader('Access-Control-Allow-Private-Network','true');
  } else if(origin && origin!=='http://'+req.headers.host) fail(403);
}

export function mailbox({file,clock=Date.now}) {
  const path=file===':memory:'?null:join(dirname(file),'migration','pending.json');
  let packet=path&&existsSync(path)?JSON.parse(readFileSync(path,'utf8')):null;
  let timer;
  function clear() {
    if(path) rmSync(path,{force:true});
    clearTimeout(timer);
    packet=null;
  }
  function expire() {
    if(!packet) return;
    const remaining=packet.expires-clock();
    if(remaining<=0) clear();
    else {
      clearTimeout(timer);
      timer=setTimeout(expire,remaining).unref();
    }
  }
  expire();
  return {close:()=>clearTimeout(timer),route({req,method,body}) {
    expire();
    if(method==='OPTIONS') return {ok:true};
    if(method==='GET') return packet||{};
    if(method==='DELETE') {
      if(packet && body.id && packet.id!==body.id) fail(409);
      clear();
      return {ok:true};
    }
    if(method!=='POST') missing();
    const {local,templates,samples}=body;
    check(object(local) && Object.entries(local).every(([k,v])=>k.startsWith('schema-index:') &&
      k!=='schema-index:session' && typeof v==='string'));
    for(const [rows,field] of [[templates,'bytes'],[samples,'gray']]) {
      check(Array.isArray(rows)&&rows.every(r=>object(r)&&typeof r.id==='string'&&r.id &&
        typeof r[field]==='string' && r[field].length>0 && r[field].length<=65536 &&
        Buffer.from(r[field],'base64').toString('base64')===r[field] &&
        (field!=='gray'||Buffer.from(r.gray,'base64').length===4096)));
    }
    if(packet) {
      if(packet.from===req.headers.origin && JSON.stringify({local,templates,samples})===
        JSON.stringify({local:packet.local,templates:packet.templates,samples:packet.samples})) return {ok:true};
      fail(409,'pending','已有待导入的迁移包');
    }
    const next={id:randomUUID(),from:req.headers.origin,expires:clock()+86400000,local,templates,samples};
    if(path) {
      mkdirSync(dirname(path),{recursive:true});
      try {
        writeFileSync(path+'.tmp',JSON.stringify(next),{mode:0o600});
        renameSync(path+'.tmp',path);
      } finally {rmSync(path+'.tmp',{force:true});}
    }
    packet=next;
    expire();
    return {ok:true};
  }};
}
