import {fail,unavailable,segment} from './http.js';

export function mlClient(url,key,timeout=8000) {
  async function call(path,method='GET',body,file=false) {
    let response;
    try {
      response=await fetch(url+'/v1/'+path,{
        method,headers:{'X-ML-Key':key,'Content-Type':'application/json'},
        signal:AbortSignal.timeout(timeout),redirect:'error',
        body:body && JSON.stringify(body)
      });
      if(response.ok) return file?Buffer.from(await response.arrayBuffer()):await response.json();
    } catch { unavailable(); }
    const error=(await response.json().catch(()=>null))?.error;
    if(response.status===404) fail(404,'not_found','模型或记录不存在');
    if(response.status===409) fail(409,'conflict',error?.code==='busy'?'正在训练':'请求冲突');
    unavailable();
  }
  return {
    health:()=>call('health'), stats:()=>call('stats'),
    samples:samples=>call('samples','POST',{samples}),
    remove:selector=>call('samples','DELETE',selector),
    deleteUser:hash=>call('users/'+encodeURIComponent(hash),'DELETE'),
    quarantine:hash=>call('users/'+encodeURIComponent(hash)+'/quarantine','POST',{}),
    train:()=>call('train','POST',{reason:'manual'}),
    runs:limit=>call('runs?limit='+limit), run:id=>call('runs/'+encodeURIComponent(id)),
    current:async()=>{
      const m=await call('models/current');
      if(!segment(m.version) || m.format!=='tfjs-layers' ||
        !['model','weights','gallery','galleryIndex'].every(k=>segment(m.files?.[k])) ||
        !Object.values(m.files).every(segment)) unavailable();
      return m;
    },
    file:(version,name)=>{
      if(!segment(version)||!segment(name)) unavailable();
      return call('models/'+version+'/'+name,'GET',undefined,true);
    }
  };
}
