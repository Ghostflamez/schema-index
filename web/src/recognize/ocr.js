import {t} from '../i18n.js';
import {resources} from '../api/index.js';
import {titleScope} from './titles.js';

import {cdn,fast,ocrFiles as files} from './vendor.js';

// Fetch in the controlled page so even blob workers can start offline.
// Only these fixed URLs are requested. No crop is included in the requests.
async function createReader(progress,signal) {
  const direct=resources.vendor==='local';
  const base=resources.mode==='local'||direct?new URL('./vendor/',document.baseURI).href:cdn;
  let loaded=0;
  const buffers=direct?[]:await Promise.all(files.map(async path=>{
    const response=await fetch(base+path,{signal,credentials:'omit'});
    if (!response.ok) throw Error('OCR download failed');
    const bytes=await response.arrayBuffer();
    if (!signal.aborted) progress(t('scan.ocr')+(++loaded)+' / '+files.length);
    return bytes;
  }));
  const urls=buffers.map((data,i)=>URL.createObjectURL(new Blob([data],{type:i<3?'text/javascript':'application/octet-stream'})));
  try {
    if (!globalThis.Tesseract) await new Promise((resolve,reject)=>{
      const script=document.createElement('script');
      script.src=direct?base+files[0]:urls[0];
      script.onload=()=>{script.remove();resolve();};
      script.onerror=()=>{script.remove();reject(Error('OCR unavailable'));};
      document.head.append(script);
    });
    signal.throwIfAborted();
    progress(t('scan.init'));
    // Pages CSP allows only same-origin connections and the configured API.
    if(direct) {
      const worker=await globalThis.Tesseract.createWorker('chi_sim+eng',1,{
        workerPath:base+files[1],workerBlobURL:false,corePath:base+files[2],langPath:base+fast.slice(0,-1),
        cacheMethod:'none',gzip:false,errorHandler:()=>{}
      });
      if(signal.aborted) { await worker.terminate(); signal.throwIfAborted(); }
      return worker;
    }
    // Tesseract expects a directory, while blob URLs are individual files.
    // Resolve the two language requests inside this worker only.
    const models={[base+fast+'chi_sim.traineddata']:urls[3],[base+fast+'eng.traineddata']:urls[4]};
    const bootstrap='const getModel=self.fetch.bind(self), models='+JSON.stringify(models)+';'+
      'self.fetch=(path,opts)=>getModel(models[path]||path,opts);importScripts('+JSON.stringify(urls[1])+');';
    urls.push(URL.createObjectURL(new Blob([bootstrap],{type:'text/javascript'})));
    const worker=await globalThis.Tesseract.createWorker('chi_sim+eng',1,{
      workerPath:urls[5],workerBlobURL:false,corePath:urls[2]+'#core.js',langPath:base+fast.slice(0,-1),
      cacheMethod:'none',gzip:false,errorHandler:()=>{}
    });
    if (signal.aborted) { await worker.terminate(); signal.throwIfAborted(); }
    return worker;
  } finally { urls.forEach(url=>URL.revokeObjectURL(url)); }
}

export async function readTitles(blocks,progress,signal,open=createReader) {
  let worker;
  const stop=()=>worker?.terminate();
  signal.addEventListener('abort',stop,{once:true});
  try {
    progress(t('scan.ocr')+'0 / 5');
    worker=await open(progress,signal);
    await worker.setParameters({tessedit_pageseg_mode:'7'});
    for (const [i,b] of blocks.entries()) {
      if (signal.aborted) break;
      progress(t('scan.read')+(i+1)+' / '+blocks.length);
      if (!b.title) continue;
      try {
        const {data}=await worker.recognize(b.title);
        if (!signal.aborted) b.scope=titleScope(data.text);
      } catch { b.scope=''; }
    }
  } catch { /* Manual selectors remain available even if initialization fails. */ }
  finally {
    signal.removeEventListener('abort',stop);
    if (!signal.aborted) await stop();
  }
}
