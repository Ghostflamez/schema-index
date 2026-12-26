import {DatabaseSync} from 'node:sqlite';
import {defaults,validate} from '../../web/src/store.js';
import {check,string,object} from './http.js';

export function database(file) {
  const db=new DatabaseSync(file);
  db.exec(`
    PRAGMA journal_mode=WAL;
    PRAGMA foreign_keys=ON;
    CREATE TABLE IF NOT EXISTS users(id TEXT PRIMARY KEY, salt TEXT, pin BLOB, createdAt TEXT, banned INTEGER DEFAULT 0, rev INTEGER DEFAULT 0, updatedAt TEXT);
    CREATE TABLE IF NOT EXISTS tokens(hash TEXT PRIMARY KEY, id TEXT REFERENCES users ON DELETE CASCADE, used INTEGER);
    CREATE TABLE IF NOT EXISTS signatures(id TEXT REFERENCES users ON DELETE CASCADE, version TEXT, signedAt TEXT, digest TEXT, ipHash TEXT, agent TEXT);
    CREATE TABLE IF NOT EXISTS attempts(subject TEXT, stamp INTEGER, failed INTEGER);
    CREATE INDEX IF NOT EXISTS attempts_by_subject ON attempts(subject,stamp);
    CREATE TABLE IF NOT EXISTS locks(subject TEXT PRIMARY KEY, until INTEGER, streak INTEGER);
    CREATE TABLE IF NOT EXISTS entries(id TEXT REFERENCES users ON DELETE CASCADE, path TEXT, key TEXT, value TEXT, at INTEGER, PRIMARY KEY(id,path,key));
    CREATE TABLE IF NOT EXISTS quota(id TEXT REFERENCES users ON DELETE CASCADE, day TEXT, n INTEGER, PRIMARY KEY(id,day));
    CREATE TABLE IF NOT EXISTS batches(id TEXT REFERENCES users ON DELETE CASCADE, batch TEXT, digest TEXT, PRIMARY KEY(id,batch));
    CREATE TABLE IF NOT EXISTS samples(sid TEXT PRIMARY KEY, id TEXT REFERENCES users ON DELETE CASCADE, batch TEXT, day TEXT, status TEXT);
    CREATE INDEX IF NOT EXISTS samples_by_owner ON samples(id,batch);
    CREATE TABLE IF NOT EXISTS jobs(seq INTEGER PRIMARY KEY AUTOINCREMENT, kind TEXT, owner TEXT, batch TEXT, payload TEXT);
    CREATE TABLE IF NOT EXISTS models(version TEXT PRIMARY KEY, files TEXT);
  `);
  return {
    run:(sql,...args)=>db.prepare(sql).run(...args),
    all:(sql,...args)=>db.prepare(sql).all(...args),
    get:(sql,...args)=>db.prepare(sql).get(...args),
    transaction(fn){
      db.exec('BEGIN IMMEDIATE');
      try { const result=fn(); db.exec('COMMIT'); return result; }
      catch(e){ db.exec('ROLLBACK'); throw e; }
    },
    close:()=>db.close()
  };
}

export function collection(db,id,body,now) {
  if(body) {
    const {baseRev,ops}=body;
    check(Number.isSafeInteger(baseRev) && baseRev>=0 && Array.isArray(ops) && ops.length<=5000);
    for(const op of ops) {
      check(object(op));
      const {key,path,value,at}=op;
      check(['owned','legacy','names','implants','gone','unobtainable','settings'].includes(path) && string(key,256) &&
        !Object.hasOwn(Object.prototype,key) && Number.isSafeInteger(at) && at>=0 &&
        (typeof value!=='string'||value.length<=1024) && (value?.eff_zh?.length??0)<=8192);
      if(path==='settings') check(['showUnavailable','showGone'].includes(key) && typeof value==='boolean');
      else if(value!==null) {
        try { validate({...defaults(),[path]:{[key]:value}}); } catch { check(false); }
      }
    }
    db.transaction(()=>{
      let changed=0;
      for(const {path,key,value,at} of ops) {
        changed+=db.run(`INSERT INTO entries VALUES(?,?,?,?,?)
          ON CONFLICT(id,path,key) DO UPDATE SET value=excluded.value,at=excluded.at
          WHERE excluded.at>entries.at`,id,path,key,JSON.stringify(value),at).changes;
      }
      if(changed) db.run('UPDATE users SET rev=rev+1,updatedAt=? WHERE id=?',now,id);
    });
  }
  const state={owned:{},legacy:{},names:{},implants:{}};
  for(const r of db.all('SELECT * FROM entries WHERE id=?',id)) {
    (state[r.path]??={})[r.key]={at:r.at,value:JSON.parse(r.value)};
  }
  const {rev,updatedAt}=db.get('SELECT rev,updatedAt FROM users WHERE id=?',id);
  return body?{rev,state}:{rev,state,updatedAt};
}
