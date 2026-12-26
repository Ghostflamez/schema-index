// <release>
const version = "2.9.0";
const build = "2026-12-26T10:00:23.999Z-99fa59f1";
const runtime = {
  "icons": "ee2a57373ffa8a81",
  "vendor": "8ccecec63f3f13d0",
  "fonts": "02768cbe7668fa57",
  "fontFiles": [
    "assets/fonts/archivo/archivo.woff2",
    "assets/fonts/departure-mono/DepartureMono.woff2",
    "assets/fonts/inter/inter.woff2",
    "assets/fonts/jetbrains-mono/jetbrains-mono.woff2",
    "assets/fonts/maratype/Maratype.woff2",
    "assets/fonts/noto-sans-sc/NotoSansSC-900.woff2"
  ],
  "cdn": [
    "https://cdn.jsdelivr.net/npm/@tensorflow/tfjs@4.22.0/dist/tf.es2017.min.js",
    "https://cdn.jsdelivr.net/npm/tesseract.js@6.0.1/dist/tesseract.min.js",
    "https://cdn.jsdelivr.net/npm/tesseract.js@6.0.1/dist/worker.min.js",
    "https://cdn.jsdelivr.net/npm/tesseract.js-core@6.0.0/tesseract-core-lstm.wasm.js",
    "https://cdn.jsdelivr.net/gh/tesseract-ocr/tessdata_fast@4.1.0/chi_sim.traineddata",
    "https://cdn.jsdelivr.net/gh/tesseract-ocr/tessdata_fast@4.1.0/eng.traineddata"
  ]
};
const files = [
  "CHANGELOG.md",
  "assets/category-pixel/all.svg",
  "assets/category-pixel/ammo.svg",
  "assets/category-pixel/backpack.svg",
  "assets/category-pixel/consumable.svg",
  "assets/category-pixel/core.svg",
  "assets/category-pixel/equipment.svg",
  "assets/category-pixel/free-loadout.svg",
  "assets/category-pixel/implant.svg",
  "assets/category-pixel/key.svg",
  "assets/category-pixel/mod.svg",
  "assets/category-pixel/salvage.svg",
  "assets/category-pixel/weapon.svg",
  "assets/fonts/archivo/OFL.txt",
  "assets/fonts/departure-mono/OFL.txt",
  "assets/fonts/inter/OFL.txt",
  "assets/fonts/jetbrains-mono/OFL.txt",
  "assets/fonts/maratype/READ_ME_BEFORE_USE.txt",
  "assets/fonts/noto-sans-sc/OFL.txt",
  "assets/icon-192.png",
  "assets/icon-512.png",
  "assets/maskable-512.png",
  "assets/symbols.svg",
  "data/app-data.json",
  "data/review.json",
  "deploy.json",
  "index.html",
  "manifest.webmanifest",
  "src/api/account.js",
  "src/api/cache.js",
  "src/api/index.js",
  "src/api/sync.js",
  "src/config.js",
  "src/data.js",
  "src/i18n/en.js",
  "src/i18n/review.js",
  "src/i18n/zh.js",
  "src/i18n.js",
  "src/main.js",
  "src/migrations.js",
  "src/motion.js",
  "src/offline.js",
  "src/recognize/grid.js",
  "src/recognize/images.js",
  "src/recognize/match.js",
  "src/recognize/model.js",
  "src/recognize/ocr.js",
  "src/recognize/review.js",
  "src/recognize/templates.js",
  "src/recognize/titles.js",
  "src/recognize/vendor.js",
  "src/search.js",
  "src/store.js",
  "src/styles/app.css",
  "src/styles/tokens.css",
  "src/transfer.js",
  "src/ui/catalog.js",
  "src/ui/common.js",
  "src/ui/filters.js",
  "src/ui/implants.js",
  "src/ui/lang-glitch.js",
  "src/ui/pending.js",
  "src/ui/recognition.js",
  "src/ui/review.js",
  "src/ui/scroll-anchor.js",
  "src/ui/settings.js",
  "src/updates.js"
];
// </release>
const base = new URL('./',self.location.href);
const prefix = 'schema-index:' + base.pathname + ':';
const shell=prefix+'shell-'+build, icons=prefix+'icons-'+runtime.icons, vendor=prefix+'vendor-'+runtime.vendor;
const cdn=new Set(runtime.cdn);
const fonts=prefix+'fonts-'+runtime.fonts;
const fontURLs=new Set((runtime.fontFiles||[]).map(file=>new URL(file,base).href));
const shellPaths = new Set(files.map(file => new URL(file,base).pathname));
shellPaths.add(base.pathname);
shellPaths.add(base.pathname+'version.json');

async function digest(response) {
  const bytes=await crypto.subtle.digest('SHA-256',await response.arrayBuffer());
  return Array.from(new Uint8Array(bytes,0,8),b=>b.toString(16).padStart(2,'0')).join('');
}
async function previousCaches() {
  return (await caches.keys()).filter(name=>name.startsWith(prefix) && ![shell,icons,vendor,fonts].includes(name)
    && /^(shell|icons|ocr|vendor|fonts)-/.test(name.slice(prefix.length)));
}
async function migrate(cache,old) {
  if (!old.length) return;
  const meta=await (await cache.match(new Request(new URL('version.json',base)))).json();
  if(meta.build!==build) throw Error('发布清单与 SW 版本不符');
  for(const name of old) {
    // v2.1–2.3.0 stored TF.js in shell and the other large files in ocr.
    const images=name.startsWith(prefix+'icons-');
    const font=name.startsWith(prefix+'fonts-');
    const hashes=images?meta.icons:font?meta.fonts:meta.vendor;
    const source=await caches.open(name);
    const target=await caches.open(images?icons:font?fonts:vendor);
    const present=new Set((await target.keys()).map(req=>req.url));
    const requests=(await source.keys()).filter(req=>!present.has(req.url));
    async function copy(req) {
      const key=req.url.startsWith(base.href)?req.url.slice(base.href.length):req.url;
      if(!Object.hasOwn(hashes,key)) return;
      const response=await source.match(req);
      if(response?.ok && await digest(response.clone())===hashes[key]) await target.put(req,response);
    }
    // Bound simultaneous reads, especially for the OCR language models.
    const size=images?8:1;
    for(let i=0;i<requests.length;i+=size) await Promise.all(requests.slice(i,i+size).map(copy));
  }
}
self.addEventListener('install',event => {
  event.waitUntil((async () => {
    const cache = await caches.open(shell);
    await cache.addAll(['./','version.json',...files].map(file => new Request(new URL(file,base),{cache:'reload'})));
    await migrate(cache,await previousCaches());
    if(fontURLs.size) {
      const store=await caches.open(fonts);
      const present=new Set((await store.keys()).map(req=>req.url));
      const missing=[...fontURLs].filter(url=>!present.has(url));
      if(missing.length) await store.addAll(missing.map(url=>new Request(url,{cache:'reload'})));
    }
    if(self.registration?.active) await notify({type:'UPDATE_READY',version,build});
  })());
});
async function notify(message='updated') {
  for (const client of await self.clients.matchAll({includeUncontrolled:true,type:'window'})) {
    if(!client.url || client.url.startsWith(base.href)) client.postMessage(message);
  }
}
self.addEventListener('message',event=>{
  if(event.data==='SKIP_WAITING') event.waitUntil(self.skipWaiting());
});
self.addEventListener('activate',event => {
  event.waitUntil((async () => {
    const old=await previousCaches();
    // The old worker can keep caching while a dialog holds this one waiting.
    try {
      await migrate(await caches.open(shell),old);
      await Promise.all(old.map(k => caches.delete(k)));
    } catch (error) {
      // Installation already copied the snapshot. Retain late writes for the
      // next upgrade if storage becomes unavailable during activation.
      console.warn('离线缓存清理推迟',error);
    }
    await self.clients.claim();
  })());
});

async function cachedResource(request,name) {
  let cache;
  try {
    cache = await caches.open(name);
    const cached = await cache.match(request);
    if (cached) return cached;
  } catch { /* Storage failure must not block online use. */ }
  try {
    // On a content change an HTTP cache entry at the same URL can be stale.
    const response = await fetch(request,{cache:'reload'});
    if (cache && response.ok) await cache.put(request,response.clone()).catch(()=>{});
    return response;
  } catch { return Response.error(); }
}
async function refresh(request,previous) {
  const response = await fetch(request,{cache:'no-cache'});
  if (!response.ok) return response;
  const next = await response.clone().json();
  if (next.items?.length !== next.count || !next.count) return Response.error();
  const old = previous && await previous.json();
  if (old?.generated_at !== next.generated_at || old?.version !== next.version) {
    await (await caches.open(shell)).put(request,response.clone());
    if (old) await notify();
  }
  return response;
}
self.addEventListener('fetch',event => {
  const {request} = event;
  const url = new URL(request.url);
  if (request.method !== 'GET') return;
  if(fontURLs.has(url.href)) {
    event.respondWith(cachedResource(request,fonts));
    return;
  }
  if (cdn.has(url.href)) {
    event.respondWith(cachedResource(request,vendor));
    return;
  }
  if (url.origin !== base.origin) return;
  if (url.pathname===base.pathname+'deploy.json') {
    event.respondWith((async()=>{
      const cache=await caches.open(shell);
      try {
        const response=await fetch(request,{cache:'no-cache'});
        if(response.ok) {
          const config=await response.clone().json();
          if(typeof config.api==='string') {
            await cache.put(request,response.clone()).catch(()=>{});
            return response;
          }
        }
      } catch { /* Offline or interrupted deployment. */ }
      return await cache.match(request,{ignoreSearch:true}) || Response.error();
    })());
    return;
  }
  if (url.pathname===base.pathname+'version.json' && request.cache==='no-cache') return;
  if (url.pathname.startsWith(base.pathname + 'vendor/')) {
    event.respondWith(cachedResource(request,vendor));
  } else if (url.pathname.startsWith(base.pathname + 'data/icons/')) {
    event.respondWith(cachedResource(request,icons));
  } else if (url.pathname === base.pathname + 'data/app-data.json') {
    const cached = caches.match(request,{cacheName:shell});
    const update = cached.then(r=>refresh(request,r?.clone()));
    event.waitUntil(update.catch(()=>{}));
    event.respondWith(cached.then(r=>r || update));
  } else if (shellPaths.has(url.pathname)) {
    event.respondWith(caches.match(request,{cacheName:shell,ignoreSearch:true}).then(r=>r || fetch(request)));
  }
});
