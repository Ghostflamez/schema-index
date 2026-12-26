import { t, english } from '../i18n.js';
import en from '../i18n/en.js';
export async function deployment(request=globalThis.fetch) {
  try {
    const r=await request('./deploy.json',{cache:'no-cache',credentials:'omit',signal:AbortSignal.timeout(3500)});
    if(r.ok) {
      const {api:raw='',vendor}=await r.json();
      if(typeof raw!=='string') throw Error('Invalid API origin');
      const api=raw.replace(/\/$/,'');
      if(api) {
        const url=new URL(api);
        if(!['https:','http:'].includes(url.protocol) || url.origin!==api) throw Error('Invalid API origin');
      }
      return {api,vendor:vendor==='local'?'local':'cdn'};
    }
  } catch { /* Older static deployments have no deployment file. */ }
  return {api:'',vendor:'cdn'};
}

export function capabilities({mode,version,features}) {
  const match=/^2\.(\d+)\.\d+(?:[-+].*)?$/.exec(version);
  const supported=mode!=='static' && (version===undefined || !!match);
  const flag=(key,fallback)=>supported && (features?.[key]??fallback)===true;
  // 2.0–2.8 advertise only sync, upload and model.
  const legacy=!!match && +match[1]<9;
  const cloud=mode==='cloud',account=cloud && flag('account',legacy);
  const sync=(!cloud||account) && flag('sync',false);
  const model=flag('model',false);
  return {account,sync,upload:(!cloud||account) && flag('upload',false),
    model,train:!cloud && flag('train',legacy && model),
    migration:!cloud && sync && flag('migration',legacy && +match[1]>=1)};
}

export function adapter(mode='static',request=globalThis.fetch,deploy={},config={mode}) {
  const apiBase=deploy.api||'';
  const api={mode,apiBase,vendor:deploy.vendor,config,features:capabilities(config),token:null,async call(path,method='GET',body) {
    if(mode==='static') throw Error(t('common.static'));
    const headers=body===undefined?{}:{'Content-Type':'application/json'};
    if(mode==='cloud' && api.token) headers.Authorization='Bearer '+api.token;
    const res=await request(apiBase+'/api/v1'+path,{method,headers,body:JSON.stringify(body),credentials:'omit',redirect:'error',
      cache:'no-store',signal:AbortSignal.timeout(15000)});
    const data=await res.json();
    if(!res.ok) {
      const {code,message,...details}=data.error;
      const localized=english() && Object.hasOwn(en,'error.'+code) ? t('error.'+code) : message;
      throw Object.assign(Error(localized),{code,...details});
    }
    return data;
  }};
  return api;
}

export async function detect(request=globalThis.fetch) {
  const deploy=await deployment(request);
  try {
    const r=await request(deploy.api+'/api/v1/config',{cache:'no-store',credentials:'omit',redirect:'error',signal:AbortSignal.timeout(3500)});
    if(r.ok) {
      const config=await r.json();
      if(config?.mode==='cloud'||(config?.mode==='local' && !deploy.api))
        return adapter(config.mode,request,deploy,config);
    }
  } catch { /* Ordinary static hosts need no API. */ }
  return adapter('static',request,deploy);
}

export const resources={mode:'static'};
export function useResources(mode,fonts,vendor='cdn') {
  resources.mode=mode;
  resources.vendor=vendor;
  if(mode==='local') {
    try { localStorage.setItem('schema-index:local-host','1'); } catch {}
  } else if(mode==='static') {
    try { if(localStorage.getItem('schema-index:local-host')) resources.mode='local'; } catch {}
  }
  if(mode==='static' && typeof window!=='undefined' && window.addEventListener) {
    window.addEventListener('online',async()=>{
      if((await detect()).mode!=='static') location.reload();
    });
  }
  if(!fonts || vendor==='local') return;
  if(resources.mode==='local') fonts.href='./vendor/fonts.css';
  else if(navigator.onLine) fonts.href=fonts.dataset?.href;
  fonts.media='all';
}
