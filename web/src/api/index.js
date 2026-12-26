import { t, english } from '../i18n.js';
import en from '../i18n/en.js';
export function adapter(mode='static',request=globalThis.fetch) {
  const api={mode,token:null,async call(path,method='GET',body) {
    if(mode==='static') throw Error(t('common.static'));
    const headers={'Content-Type':'application/json'};
    if(mode==='cloud' && api.token) headers.Authorization='Bearer '+api.token;
    const res=await request('/api/v1'+path,{method,headers,body:JSON.stringify(body),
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
  try {
    const r=await request('/api/v1/config',{cache:'no-store',signal:AbortSignal.timeout(3500)});
    if(r.ok) {
      const config=await r.json();
      if(['local','cloud'].includes(config?.mode)) return Object.assign(adapter(config.mode,request),{config});
    }
  } catch { /* Ordinary static hosts need no API. */ }
  return adapter();
}

export const resources={mode:'static'};
export function useResources(mode,fonts) {
  resources.mode=mode;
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
  if(!fonts) return;
  if(resources.mode==='local') fonts.href='./vendor/fonts.css';
  else if(navigator.onLine) fonts.href=fonts.dataset?.href;
  fonts.media='all';
}
