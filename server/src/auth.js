import {randomBytes,randomInt,createHash,createHmac,scrypt,timingSafeEqual} from 'node:crypto';
import {promisify} from 'node:util';
import {readFileSync,statSync} from 'node:fs';
import {check,fail,segment,string} from './http.js';

const derive=promisify(scrypt);
export const sha=s=>createHash('sha256').update(s).digest('hex');
export const hmac=(secret,id)=>createHmac('sha256',secret).update(id).digest('hex');
const salt=()=>randomBytes(16).toString('hex');
const validPin=v=>typeof v==='string' && /^\d{4}$/.test(v);
const day=86400000;
const unauthorized=seconds=>fail(401,'unauthorized','账号或 PIN 错误，或账号暂时锁定',seconds);
export function loadLicense(version) {
  if(!segment(version)) throw Error('Invalid license version');
  const path=new URL('../license/USER_LICENSE.'+version+'.md',import.meta.url);
  const body=readFileSync(path,'utf8');
  return {version,title:body.split(/\r?\n/)[0].replace(/^#\s*/,''),body,updatedAt:statSync(path).mtime.toISOString()};
}

export function accounts(db,{secret,license,clock,trustProxy}) {
  const digest=license && sha(license.body);
  const ip=req=>hmac(secret,'ip:'+(trustProxy && req.headers['x-real-ip'] || req.socket.remoteAddress)).slice(0,24);
  const iso=()=>new Date(clock()).toISOString();
  function sign(id,req) {
    db.run('INSERT INTO signatures VALUES(?,?,?,?,?,?)',id,license.version,iso(),digest,ip(req),(req.headers['user-agent']||'').slice(0,512));
  }
  function info(id) {
    const row=db.get('SELECT * FROM signatures WHERE id=? ORDER BY rowid DESC LIMIT 1',id);
    return {signedVersion:row?.version,signedAt:row?.signedAt,current:license.version};
  }
  function issue(id) {
    const token=randomBytes(32).toString('base64url');
    db.run('INSERT INTO tokens VALUES(?,?,?)',sha(token),id,clock());
    db.run('DELETE FROM tokens WHERE hash IN (SELECT hash FROM tokens WHERE id=? ORDER BY used DESC,rowid DESC LIMIT -1 OFFSET 10)',id);
    return {id,token};
  }
  function session(token) {
    const hash=sha(token);
    const row=db.get('SELECT users.* FROM tokens JOIN users USING(id) WHERE hash=? AND banned=0',hash);
    if(!row) fail(401,'unauthorized','请重新登录');
    db.run('UPDATE tokens SET used=? WHERE hash=?',clock(),hash);
    return row;
  }
  function limit(req) {
    const key='ip:'+ip(req), time=clock();
    db.run('DELETE FROM attempts WHERE stamp<=?',time-day);
    db.run('DELETE FROM locks WHERE until>0 AND until<=?',time);
    const {n}=db.get('SELECT count(*) n FROM attempts WHERE subject=? AND stamp>?',key,time-60000);
    if(n>=10) fail(429,'rate_limited','请求过于频繁',60);
    db.run('INSERT INTO attempts VALUES(?,?,0)',key,time);
  }
  async function register({username,pin,accepted,licenseVersion},req) {
    check(string(username,128) && /^[\p{Script=Han}a-zA-Z0-9_]{2,16}$/u.test(username.trim()) && validPin(pin));
    if(accepted!==true || licenseVersion!==license.version) fail(403,'license_required','请先同意当前许可');
    limit(req);
    const pinSalt=salt(), hash=await derive(pin,pinSalt,32);
    return db.transaction(()=>{
      const prefix=username.trim()+'#';
      const used=new Set(db.all('SELECT id FROM users WHERE instr(id,?)=1',prefix).map(r=>+r.id.slice(-4)));
      if(used.size===9999) fail(409,'conflict','该用户名编号已用尽');
      let index=randomInt(9999-used.size),tag=1;
      while(tag<=9999) {
        if(!used.has(tag)) {
          if(index===0) break;
          index--;
        }
        tag++;
      }
      const id=prefix+String(tag).padStart(4,'0');
      db.run('INSERT INTO users(id,salt,pin,createdAt) VALUES(?,?,?,?)',id,pinSalt,hash,iso());
      sign(id,req);
      return issue(id);
    });
  }
  // Serialize verification per ID so simultaneous guesses cannot bypass the lock.
  const active=new Map();
  async function verify(id,pin,req,action) {
    check(string(id,64) && validPin(pin));
    limit(req);
    const previous=active.get(id);
    const task=(async()=>{
      await previous?.catch(()=>{});
      const key='id:'+hmac(secret,id);
      const lock=db.get('SELECT * FROM locks WHERE subject=?',key);
      if(lock?.until>clock()) unauthorized(Math.ceil((lock.until-clock())/1000));
      const user=db.get('SELECT * FROM users WHERE id=?',id);
      const hash=await derive(pin,user?.salt??salt(),32);
      const current=db.get('SELECT * FROM users WHERE id=?',id);
      if(!current || current.banned || !timingSafeEqual(current.pin,hash)) {
        const now=clock();
        db.run('INSERT INTO attempts VALUES(?,?,1)',key,now);
        const {n}=db.get('SELECT count(*) n FROM attempts WHERE subject=? AND stamp>?',key,now-day);
        const streak=(lock?.streak||0)+1;
        const seconds=n>=20?86400:streak>=5?900:0;
        db.run('INSERT OR REPLACE INTO locks VALUES(?,?,?)',key,seconds?now+seconds*1000:0,seconds?0:streak);
        unauthorized(seconds);
      }
      db.run('DELETE FROM locks WHERE subject=?',key);
      return action();
    })();
    active.set(id,task);
    try { return await task; } finally { if(active.get(id)===task) active.delete(id); }
  }
  return {register,session,sign,info,verify,issue,
    async changePin(id,{oldPin,newPin},req) {
      check(validPin(newPin));
      return verify(id,oldPin,req,async()=>{
        const s=salt(), hash=await derive(newPin,s,32);
        db.run('UPDATE users SET salt=?,pin=? WHERE id=?',s,hash,id);
        return {ok:true};
      });
    }
  };
}
