import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve, extname, sep} from 'node:path';

export function fail(status=400,code='bad_request',message='请求格式错误',retryAfter) {
  throw Object.assign(new Error(message),{status,code,retryAfter});
}
export function check(ok) { if (!ok) fail(); }
export const object=v=>!!v && typeof v==='object' && !Array.isArray(v);
export const string=(v,max=128)=>typeof v==='string' && v.length<=max && !!v.trim();
export const segment=v=>string(v) && /^[a-zA-Z0-9_-][a-zA-Z0-9._-]*$/.test(v);
export const missing=()=>fail(404,'not_found','资源不存在');
export const unavailable=()=>fail(503,'unavailable','服务暂不可用');
export const binary=(data,type,immutable=false)=>({data,type,immutable});
export const mime=file=>({
  '.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript',
  '.json':'application/json','.webmanifest':'application/manifest+json',
  '.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2','.wasm':'application/wasm'
}[extname(file)] || 'application/octet-stream');

export async function asset(root,path) {
  const file=resolve(root,'.'+path);
  if(!file.startsWith(root+sep) || /[\\:\0]/.test(path)) missing();
  try { return binary(await readFile(file),mime(file)); } catch { missing(); }
}
async function parse(req,max) {
  if (+req.headers['content-length']>max) fail(413);
  let n=0;
  const chunks=[];
  for await (const chunk of req) {
    if((n+=chunk.length)>max) fail(413);
    chunks.push(chunk);
  }
  if(!n) return {};
  check(/^application\/json(?:\s*;|$)/i.test(req.headers['content-type']));
  let body;
  try { body=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(chunks))); }
  catch { fail(); }
  check(object(body));
  return body;
}

export function origin(value) {
  const url=new URL(value);
  if(!['https:','http:'].includes(url.protocol) || ![url.origin,url.origin+'/'].includes(value) ||
     !/^(?:[a-z0-9.-]+|\[[0-9a-f:]+\])$/i.test(url.hostname)) throw Error('Invalid deployment origin: '+value);
  return url.origin;
}

export function contentPolicy({local=false,apiOrigin}={}) {
  const hosted=local || !!apiOrigin;
  const cdn=hosted?'':' https://cdn.jsdelivr.net';
  return "default-src 'self'; base-uri 'none'; frame-ancestors 'none'; object-src 'none'; form-action 'self'; "+
    "script-src 'self' blob: 'wasm-unsafe-eval'"+cdn+"; worker-src 'self' blob:; connect-src 'self' "+
    (apiOrigin?origin(apiOrigin):'blob:'+cdn)+
    "; style-src 'self' 'unsafe-inline'"+(hosted?'':' https://fonts.googleapis.com')+
    "; font-src 'self'"+(hosted?'':' https://fonts.gstatic.com')+"; img-src 'self' blob: data:";
}

export function http(route,{local=false,mock=false,migration,corsOrigins=[],publicApiOrigin,apiOnly}={}) {
  const csp=contentPolicy({local:local||apiOnly});
  return createServer({requestTimeout:30000},async (req,res)=>{
    res.setHeader('Content-Security-Policy',csp);
    res.setHeader('X-Content-Type-Options','nosniff');
    res.setHeader('Referrer-Policy','no-referrer');
    res.setHeader('Cache-Control','no-store');
    res.setHeader('Content-Type','application/json; charset=utf-8');
    try {
      if(local && !/^(127\.0\.0\.1|localhost)(:\d+)?$/i.test(req.headers.host)) fail();
      let url,path;
      try {
        url=new URL(req.url,'http://localhost');
        path=decodeURIComponent(url.pathname);
      } catch { fail(); }
      const transfer=local && migration && path==='/api/v1/migration';
      const source=req.headers.origin;
      const publicRoute=!local && !mock && path.startsWith('/api/v1/') &&
        !/^\/api\/v1\/(admin|migration)(\/|$)/.test(path);
      const allowed=publicRoute && source && corsOrigins.includes(source);
      if(allowed) {
        res.setHeader('Access-Control-Allow-Origin',source);
        res.setHeader('Vary','Origin');
        res.setHeader('Access-Control-Allow-Headers','Authorization, Content-Type');
        res.setHeader('Access-Control-Allow-Methods','GET, POST, PUT, DELETE, OPTIONS');
        res.setHeader('Access-Control-Max-Age','600');
      }
      if(publicRoute && req.method==='OPTIONS') {
        res.writeHead(204);
        return res.end();
      }
      if(transfer) migration.access(req,res);
      else if(source && !allowed && req.method!=='GET') {
        check(publicApiOrigin ? source===publicApiOrigin :
          ['http://'+req.headers.host,'https://'+req.headers.host].includes(source));
      }
      const body=await parse(req,transfer?migration.max:mock?4*1024*1024:1024*1024);
      const out=await route({req,path,query:url.searchParams,method:req.method,body});
      if(out?.redirect) {
        res.writeHead(302,{Location:out.redirect});
        return res.end();
      }
      if(out?.type && Buffer.isBuffer(out.data)) {
        res.setHeader('Content-Type',out.type);
        if(out.immutable) res.setHeader('Cache-Control','public, max-age=31536000, immutable');
        else res.setHeader('Cache-Control','no-cache');
        res.end(out.data);
      } else res.end(JSON.stringify(out ?? {ok:true}));
    } catch (e) {
      const {status,code,message,retryAfter}=e.status?e:{
        status:500,code:mock?'internal':'unavailable',message:'内部服务错误'};
      res.statusCode=status;
      if(retryAfter!==undefined) res.setHeader('Retry-After',retryAfter);
      res.end(JSON.stringify({error:{code,message,retryAfter}}));
    }
  });
}
