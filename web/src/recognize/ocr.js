import {resources} from '../api/index.js';
import {titleScope} from './titles.js';

const cdn='https://cdn.jsdelivr.net/';
const js='npm/tesseract.js@6.0.1/dist/';
const fast='gh/tesseract-ocr/tessdata_fast@4.1.0/';
const files=[js+'tesseract.min.js',js+'worker.min.js',
  'npm/tesseract.js-core@6.0.0/tesseract-core-lstm.wasm.js',
  fast+'chi_sim.traineddata',fast+'eng.traineddata'];

// Fetch in the controlled page so even blob workers can start offline.
// Only these fixed URLs are requested. No crop is included in the requests.
async function createReader(progress,signal) {
  const base=resources.mode==='local'?new URL('./vendor/',document.baseURI).href:cdn;
  let loaded=0;
  const buffers=await Promise.all(files.map(async path=>{
    const response=await fetch(base+path,{signal,credentials:'omit'});
    if (!response.ok) throw Error('OCR download failed');
    const bytes=await response.arrayBuffer();
    if (!signal.aborted) progress('加载中英文 OCR · '+(++loaded)+' / '+files.length);
    return bytes;
  }));
  const urls=buffers.map((data,i)=>URL.createObjectURL(new Blob([data],{type:i<3?'text/javascript':'application/octet-stream'})));
  try {
    if (!globalThis.Tesseract) await new Promise((resolve,reject)=>{
      const script=document.createElement('script');
      script.src=urls[0];
      script.onload=()=>{script.remove();resolve();};
      script.onerror=()=>{script.remove();reject(Error('OCR unavailable'));};
      document.head.append(script);
    });
    signal.throwIfAborted();
    progress('正在初始化中英文 OCR');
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
    progress('加载中英文 OCR · 0 / 5');
    worker=await open(progress,signal);
    await worker.setParameters({tessedit_pageseg_mode:'7'});
    for (const [i,b] of blocks.entries()) {
      if (signal.aborted) break;
      progress('识别区块标题 · '+(i+1)+' / '+blocks.length);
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
