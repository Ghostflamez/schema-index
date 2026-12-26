import {createHash} from 'node:crypto';
import {existsSync,mkdirSync,mkdtempSync,readFileSync,readdirSync,renameSync,rmSync,statSync,writeFileSync} from 'node:fs';
import {dirname,join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {parseArgs} from 'node:util';
import {contentPolicy,origin} from '../server/src/http.js';
import {cdn,cdnHashes,tfURL} from '../web/src/recognize/vendor.js';
import {pagesManifest} from './release.mjs';

const root=resolve(import.meta.dirname,'..');
const read=file=>readFileSync(file,'utf8');
const limit=25*1024*1024;
const digest=bytes=>createHash('sha256').update(bytes).digest('hex').slice(0,16);
function deploymentOrigin(value) {
  const result=origin(value);
  if(result.startsWith('http:') && !['localhost','127.0.0.1','[::1]'].includes(new URL(result).hostname))
    throw Error('HTTPS required for public deployment');
  return result;
}

export function headers(api) {
  const rules=['/*','  Content-Security-Policy: '+contentPolicy({apiOrigin:deploymentOrigin(api)}),
    '  X-Content-Type-Options: nosniff','  Referrer-Policy: strict-origin-when-cross-origin',
    '  Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), usb=()'];
  // These are stable paths, not content-addressed filenames. The SW verifies
  // content when migrating runtime caches; HTTP caches must revalidate.
  for(const route of ['/','/index.html','/deploy.json','/version.json','/sw.js','/manifest.webmanifest',
    '/CHANGELOG.md','/src/*','/assets/*','/data/*','/vendor/*'])
    rules.push('',route,'  Cache-Control: no-cache');
  return rules.join('\n')+'\n';
}

export async function vendorBytes(url,file,request=fetch) {
  if(!Object.hasOwn(cdnHashes,url) || !url.startsWith(cdn)) throw Error('Unknown vendor');
  let bytes;
  if(existsSync(file)) bytes=readFileSync(file);
  else {
    const res=await request(url,{redirect:'error',credentials:'omit',signal:AbortSignal.timeout(90000)});
    if(!res.ok) throw Error('Vendor HTTP '+res.status+' '+url);
    bytes=Buffer.from(await res.arrayBuffer());
  }
  if(digest(bytes)!==cdnHashes[url]) throw Error('Vendor SHA-256 mismatch: '+file);
  return bytes;
}

// Non-executable citations remain readable as host + path. Do not use this
// transformation on arbitrary application code: unexpected URLs must fail.
const references=text=>text.replace(/https?:\/\/(?=[\w.-]+)/gi,'');
function inventory(dir) {
  const files=[];
  function walk(base) {
    for(const item of readdirSync(join(dir,base),{withFileTypes:true})) {
      const path=base+item.name;
      if(item.isDirectory()) walk(path+'/');
      else if(item.isFile()) files.push(path);
      else throw Error('Unexpected file: '+path);
    }
  }
  walk('');
  return files;
}

export function audit(dir,api,site) {
  const files=inventory(dir);
  let largest=0;
  for(const name of files) {
    const path=join(dir,name),bytes=statSync(path).size;
    if(bytes>limit) throw Error('File exceeds 25 MiB: '+name);
    largest=Math.max(largest,bytes);
    if(/\.(png|woff2|traineddata)$/i.test(name)) continue;
    const source=read(path).replace(/http:\/\/www\.w3\.org\/2000\/svg(?=['"])/g,'');
    for(const [address] of source.matchAll(/(?:(?:https?|wss?):\/\/|(?<=["'(\s])\/\/(?=[\w-]+\.))(?:[\w.@-]+|\[::1\])(?::\d+)?/gi)) {
      if(address!==api && address!==site) throw Error('Third-party URL in '+name+': '+address);
    }
    if(/cdn\.jsdelivr\.net/i.test(source)) throw Error('CDN reference in '+name);
  }
  return {count:files.length,largest};
}

async function populate(out,api,site) {
  const web=join(root,'web');
  const file=name=>join(out,name);
  const put=(name,data)=>{mkdirSync(dirname(file(name)),{recursive:true});writeFileSync(file(name),data);};
  const edit=(name,fn)=>put(name,fn(read(file(name))));
  // Only the runtime catalog is public. Source datasets and unused vendor
  // files (including portable-only fallback fonts) are not deployable assets.
  for(const name of ['index.html','sw.js','manifest.webmanifest','CHANGELOG.md'])
    put(name,readFileSync(join(web,name)));
  for(const dir of ['assets','src','data/icons']) {
    for(const path of inventory(join(web,dir))) put(dir+'/'+path,readFileSync(join(web,dir,path)));
  }
  for(const name of ['data/app-data.json','data/review.json']) {
    const data=JSON.parse(read(join(web,name)));
    put(name,JSON.stringify(data,(k,v)=>{
      if(k==='src' && Array.isArray(v)) return v.map(references);
      return ['url','note'].includes(k) && typeof v==='string'?references(v):v;
    })+'\n');
  }
  for(const name of inventory(file('assets/fonts'))) {
    if(name.endsWith('.txt')) edit('assets/fonts/'+name,references);
  }
  put('deploy.json',JSON.stringify({api,origin:site,vendor:'local'})+'\n');
  put('_headers',headers(api));
  put('src/recognize/vendor.js',read(join(web,'src/recognize/vendor.js'))
    .replace("'"+cdn+"'","new URL('../../vendor/',import.meta.url).href")
    .replace("cdn+'"+tfURL.slice(cdn.length)+"'","cdn+'tf.es2017.min.js'"));

  for(const url of Object.keys(cdnHashes)) {
    const path='vendor/'+(url===tfURL?'tf.es2017.min.js':url.slice(cdn.length));
    const bytes=await vendorBytes(url,join(web,path));
    if(!path.endsWith('.js')) put(path,bytes);
    else {
      // Verified bundles contain upstream defaults even when explicit paths
      // are supplied. Remove those fallbacks and source-map lookups as well.
      let code=bytes.toString('utf8').replace(/^\/\/# sourceMappingURL=.*$/gm,'');
      if(url===tfURL) code=references(code.replaceAll('//https://','// https://'));
      else code=code.replaceAll(cdn,'./');
      put(path,code);
    }
  }
  put('vendor/LICENSES.txt',[
    'TensorFlow.js 4.22.0 - Google LLC and TensorFlow.js contributors - Apache-2.0',
    'Tesseract.js 6.0.1 and tesseract.js-core 6.0.0 - Tesseract.js contributors - Apache-2.0',
    'tessdata_fast 4.1.0 (chi_sim, eng) - Google / Tesseract OCR - Apache-2.0',
    'Distribution changes: self-hosted worker defaults, no source maps, plain-text references.',
    '',references(read(join(root,'tools/Apache-2.0.txt')))
  ].join('\n'));
  const {version}=JSON.parse(read(join(root,'package.json')));
  const time=JSON.parse(read(join(web,'version.json'))).build.slice(0,-9);
  const meta=pagesManifest(out,version,time);
  for(const {icon} of JSON.parse(read(file('data/app-data.json'))).items)
    if(icon && !Object.hasOwn(meta.icons,icon)) throw Error('Missing icon: '+icon);
  return {...audit(out,api,site),build:meta.build,version};
}

export async function buildPages({api,origin:site},dist=join(root,'dist')) {
  api=deploymentOrigin(api);
  site=deploymentOrigin(site);
  mkdirSync(dist,{recursive:true});
  const stage=mkdtempSync(join(dist,'.pages-')),target=join(dist,'pages');
  const backup=stage+'.old';
  try {
    const result=await populate(stage,api,site);
    if(existsSync(target)) {
      if(!existsSync(join(target,'deploy.json'))) throw Error('Refusing to overwrite unrelated directory '+target);
      renameSync(target,backup);
    }
    try { renameSync(stage,target); }
    catch(error) { if(existsSync(backup)) renameSync(backup,target); throw error; }
    if(existsSync(backup)) rmSync(backup,{recursive:true,force:true});
    return result;
  } finally { if(existsSync(stage)) rmSync(stage,{recursive:true,force:true}); }
}
if(process.argv[1] && pathToFileURL(process.argv[1]).href===import.meta.url) {
  const {values}=parseArgs({options:{api:{type:'string'},origin:{type:'string'}}});
  if(!values.api || !values.origin) throw Error('Usage: node tools/build-pages.mjs --api https://api.example.com --origin https://example.com');
  console.log('dist/pages',await buildPages(values));
}
