import {once} from 'node:events';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {mockML} from '../mock-ml/index.js';
import {config,createApp} from '../src/main.js';
import {mlClient} from '../src/ml-client.js';

export const example=name=>JSON.parse(readFileSync(new URL('../../contracts/examples/'+name+'.json',import.meta.url)));
export const signup={username:' 玩家_1 ',pin:'0123',licenseVersion:'2026-12-25-draft',accepted:true};
export const samples=example('samples.request').samples.map(({label,sampleId,gray,source,rarity,free,ts})=>
  ({clientId:sampleId,gray,...label,source,rarity,free,ts}));
export async function listen(server,port=0) {
  server.listen(port,'127.0.0.1');
  await once(server,'listening');
  return 'http://127.0.0.1:'+server.address().port;
}
export function close(server) {
  return new Promise(done=>{server.close(done);server.closeAllConnections();});
}
export async function fixture(t,extra={}) {
  const mode=extra.mode??'cloud', key='test-key';
  const mock=mockML({key,mode});
  const mlUrl=await listen(mock);
  t.after(async()=>{if(mock.listening) await close(mock);});
  const options={...config({MODE:mode},[]),mlUrl,mlKey:key,adminToken:'admin',secret:'test-secret',file:':memory:',...extra};
  const server=createApp(options);
  const base=await listen(server);
  t.after(async()=>{if(server.listening) await close(server);});
  async function call(path,body,token,status=200,method=body?'POST':'GET',headers={}) {
    const res=await fetch(base+'/api/v1'+path,{method,body:JSON.stringify(body),
      headers:{'Content-Type':'application/json',...token?{Authorization:'Bearer '+token}:{},...headers}});
    const data=await res.json();
    assert.equal(res.status,status,[path,res.status,JSON.stringify(data).slice(0,180)].join(' '));
    if(status!==200) assert.ok(data.error.code && data.error.message);
    return data;
  }
  return {call,base,server,mock,mlUrl,ml:mlClient(mlUrl,key),register:()=>call('/register',signup)};
}
