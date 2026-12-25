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

export function http(route,{local=false,mock=false,migration}={}) {
  const cdn=local?'':' https://cdn.jsdelivr.net';
  const csp="default-src 'self'; base-uri 'none'; frame-ancestors 'none'; object-src 'none'; form-action 'self'; "+
    "script-src 'self' blob: 'wasm-unsafe-eval'"+cdn+"; worker-src 'self' blob:; connect-src 'self' blob:"+cdn+
    "; style-src 'self' 'unsafe-inline'"+(local?'':' https://fonts.googleapis.com')+
    "; font-src 'self'"+(local?'':' https://fonts.gstatic.com')+"; img-src 'self' blob: data:";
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
      if(transfer) migration.access(req,res);
      else if(req.headers.origin && req.method!=='GET') {
        check(/^https?:\/\//.test(req.headers.origin) && new URL(req.headers.origin).host===req.headers.host);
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
