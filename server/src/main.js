import {resolve,dirname} from 'node:path';
import {pathToFileURL} from 'node:url';
import {mkdirSync,readFileSync} from 'node:fs';
import {mailbox,maxMigration,migrationAccess} from './migration.js';
import {transitionWorker} from './transition.js';
import {timingSafeEqual} from 'node:crypto';
import {http,asset,binary,mime,missing,check,fail,origin} from './http.js';
import {database,collection} from './store.js';
import {accounts,loadLicense,sha} from './auth.js';
import {relay,stats} from './samples.js';
import {mlClient} from './ml-client.js';

const web=resolve(import.meta.dirname,'../../web');
const admin=resolve(import.meta.dirname,'../admin');
export function config(env=process.env,args=process.argv.slice(2)) {
  const options={...env};
  for(let i=0;i<args.length;i+=2) {
    if(!args[i].startsWith('--') || !args[i+1]) throw Error('Expected --name value');
    options[args[i].slice(2).replaceAll('-','_').toUpperCase()]=args[i+1];
  }
  const mode=options.MODE||'local', local=mode==='local';
  if(!['local','cloud'].includes(mode)) throw Error('MODE must be local or cloud');
  const mlUrl=options.ML_URL||'http://127.0.0.1:8731';
  if(local && !/^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(mlUrl)) throw Error('Local ML must use loopback');
  return {mode,port:Number(options.PORT??8730),host:local?'127.0.0.1':options.HOST||'0.0.0.0',
    file:options.DB_PATH||resolve('userdata/server.db'),mlUrl,
    corsOrigins:local?[]:(options.CORS_ORIGINS||'').split(',').map(v=>v.trim()).filter(Boolean).map(origin),
    publicApiOrigin:!local && options.PUBLIC_API_ORIGIN ? origin(options.PUBLIC_API_ORIGIN) : undefined,
    apiOnly:!local && options.API_ONLY==='1',
    mlKey:options.ML_KEY||(local?'local-development':null),
    secret:options.USER_HASH_SECRET||(local?'local':null),adminToken:options.ADMIN_TOKEN,
    licenseVersion:options.LICENSE_VERSION||'2026-12-25-draft',trustProxy:options.TRUST_PROXY==='1'};
}

export function createApp(options=config()) {
  const {mode,file,mlUrl,mlKey,adminToken,secret,clock=Date.now}=options;
  const local=mode==='local';
  const {paths,origins}=options.migrations??JSON.parse(readFileSync(resolve(web,'../deploy/migrations.json')));
  const inbox=local?mailbox(options):null;
  if(!mlKey || !secret || (!local && !adminToken)) throw Error('Missing ML_KEY, USER_HASH_SECRET or ADMIN_TOKEN');
  const license=local?null:options.license??loadLicense(options.licenseVersion);
  const ml=mlClient(mlUrl,mlKey,options.timeout);
  if(file!==':memory:') mkdirSync(dirname(file),{recursive:true});
  const db=database(file);
  const auth=accounts(db,{...options,license,clock});
  const queue=relay(db,ml,{secret,clock});
  if(local) db.run("INSERT OR IGNORE INTO users(id) VALUES('local')");
  const timer=setInterval(queue.flush,options.retryMs??15000).unref();
  queue.flush();
  async function manifest() {
    const m=await ml.current();
    db.run('INSERT OR REPLACE INTO models VALUES(?,?)',m.version,JSON.stringify(Object.values(m.files)));
    const files=Object.fromEntries(Object.entries(m.files).map(([k,name])=>[k,'/api/v1/model/files/'+m.version+'/'+name]));
    return {...m,files};
  }
  const server=http(async({req,path,query,method,body})=>{
    if(!path.startsWith('/api/v1/')) {
      if(!['GET','HEAD'].includes(method)) missing();
      if(!local && ['/admin','/admin/','/admin/index.html','/admin/admin.js'].includes(path))
        return asset(admin,path.endsWith('.js')?'/admin.js':'/index.html');
      if(options.apiOnly) missing();
      for(const entry of paths) {
        if(path===entry.from+'sw.js') return binary(Buffer.from(transitionWorker(entry)),mime(path));
        if(path===entry.from || path===entry.from+'index.html' || path===entry.to.slice(0,-1))
          return {redirect:entry.to};
        if(path.startsWith(entry.to)) return asset(web,'/'+(path.slice(entry.to.length)||'index.html'));
      }
      return asset(web,path==='/'?'/index.html':path);
    }
    const route=path.slice(7), op=method+' '+route;
    const token=/^Bearer (\S+)$/.exec(req.headers.authorization)?.[1]||'';
    const now=new Date(clock()).toISOString();
    if(route==='/migration') return local?inbox.route({req,method,body}):missing();
    if(op==='GET /config') return {mode,version:JSON.parse(readFileSync(resolve(web,'version.json'))).version,
      license:license?{version:license.version}:null,
      features:{sync:true,upload:true,model:true,account:!local,train:local,migration:local}};
    if(op==='GET /model/current') return manifest();
    const fileMatch=/^GET \/model\/files\/([^/]+)\/([^/]+)$/.exec(op);
    if(fileMatch) {
      const [,version,name]=fileMatch;
      const allowed=()=>JSON.parse(db.get('SELECT files FROM models WHERE version=?',version)?.files||'[]').includes(name);
      if(!allowed()) { await manifest(); if(!allowed()) missing(); }
      return binary(await ml.file(version,name),mime(name),true);
    }
    if(local && op==='POST /train') return ml.train();
    if(!local) {
      if(op==='GET /license') return license;
      if(op==='POST /register') return auth.register(body,req);
      if(op==='POST /recover') return auth.verify(body.id,body.pin,req,()=>auth.issue(body.id));
      if(route.startsWith('/admin/')) {
        if(!timingSafeEqual(Buffer.from(sha(token)),Buffer.from(sha(adminToken)))) fail(401,'unauthorized','管理凭据无效');
        if(op==='GET /admin/stats') {
          const {users}=db.get("SELECT count(*) users FROM users WHERE id!='local'");
          const {total,...filtered}=stats(db,'day=?',now.slice(0,10));
          return {users,uploaded:total,...filtered};
        }
        if(op==='GET /admin/runs') {
          const limit=Number(query.get('limit')??50);
          check(Number.isInteger(limit)&&limit>0&&limit<=500);
          return ml.runs(limit);
        }
        if(op==='POST /admin/train') return ml.train();
        const ban=/^POST \/admin\/users\/([^/]+)\/ban$/.exec(op);
        if(ban && db.get('SELECT id FROM users WHERE id=?',ban[1])) return queue.purge(ban[1],true);
        missing();
      }
    }
    const {id,createdAt}=local?{id:'local'}:auth.session(token);
    if(!local) {
      if(op==='GET /me') return {id,createdAt,license:auth.info(id)};
      if(op==='POST /me/pin') return auth.changePin(id,body,req);
      if(op==='POST /me/logout' || op==='POST /me/logout-all') {
        if(op.endsWith('-all')) db.run('DELETE FROM tokens WHERE id=?',id);
        else db.run('DELETE FROM tokens WHERE hash=?',sha(token));
        return {ok:true};
      }
      if(op==='DELETE /me') return auth.verify(id,body.pin,req,()=>queue.purge(id));
      if(op==='POST /license/sign') {
        if(body.version!==license.version) fail(403,'license_required','许可已更新');
        auth.sign(id,req);
        return {ok:true};
      }
      if(['GET /collection','POST /collection/ops','POST /samples'].includes(op) && auth.info(id).signedVersion!==license.version)
        fail(403,'license_required','需要签署许可');
    }
    if(op==='GET /collection') return collection(db,id);
    if(op==='POST /collection/ops') return collection(db,id,body,now);
    if(op==='POST /samples') return queue.upload(id,body);
    if(op==='GET /samples/stats') return stats(db,'id=?',id);
    const remove=/^DELETE \/samples\/batch\/([^/]+)$/.exec(op);
    if(remove) {
      const result=queue.remove(id,remove[1]);
      await queue.flush();
      return result;
    }
    missing();
  },{local,corsOrigins:options.corsOrigins,publicApiOrigin:options.publicApiOrigin,apiOnly:options.apiOnly,
    migration:{max:maxMigration,access:(req,res)=>migrationAccess(req,res,origins)}});
  server.on('close',()=>{inbox?.close();clearInterval(timer);queue.idle().finally(db.close);});
  return server;
}

export function start(options=config()) {
  const server=createApp(options);
  return server.listen(options.port,options.host,()=>{
    console.log('SCHEMA//INDEX '+options.mode+' http://'+options.host+':'+server.address().port);
  });
}
if(process.argv[1] && pathToFileURL(process.argv[1]).href===import.meta.url) start();
