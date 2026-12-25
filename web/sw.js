// <release>
const version = "2.1.2";
const build = "2026-12-25T11:50:42.908Z-c618ab33";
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
  "assets/icon-192.png",
  "assets/icon-512.png",
  "assets/maskable-512.png",
  "assets/symbols.svg",
  "data/app-data.json",
  "index.html",
  "manifest.webmanifest",
  "src/api/account.js",
  "src/api/cache.js",
  "src/api/index.js",
  "src/api/sync.js",
  "src/config.js",
  "src/data.js",
  "src/main.js",
  "src/migrations.js",
  "src/recognize/grid.js",
  "src/recognize/images.js",
  "src/recognize/match.js",
  "src/recognize/model.js",
  "src/recognize/ocr.js",
  "src/recognize/review.js",
  "src/recognize/templates.js",
  "src/recognize/titles.js",
  "src/search.js",
  "src/store.js",
  "src/styles/app.css",
  "src/styles/tokens.css",
  "src/transfer.js",
  "src/ui/catalog.js",
  "src/ui/common.js",
  "src/ui/filters.js",
  "src/ui/implants.js",
  "src/ui/pending.js",
  "src/ui/recognition.js",
  "src/ui/settings.js",
  "src/updates.js"
];
// </release>
const base = new URL('./',self.location.href);
const prefix = 'schema-index:' + base.pathname + ':';
const shell=prefix+'shell-'+build, icons=prefix+'icons-'+build, ocr=prefix+'ocr-'+build;
const shellPaths = new Set(files.map(file => new URL(file,base).pathname));
shellPaths.add(base.pathname);
shellPaths.add(base.pathname+'version.json');

self.addEventListener('install',event => {
  event.waitUntil((async () => {
    const cache = await caches.open(shell);
    await cache.addAll(['./','version.json',...files].map(file => new Request(new URL(file,base),{cache:'reload'})));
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
    const old = (await caches.keys()).filter(k => k.startsWith(prefix) && ![shell,icons,ocr].includes(k));
    await Promise.all(old.map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});

async function cachedResource(request,name) {
  try {
    const cache = await caches.open(name);
    const cached = await cache.match(request);
    if (cached) return cached;
    const response = await fetch(request);
    if (response.ok) await cache.put(request,response.clone()).catch(()=>{});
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
  if (url.href==='https://cdn.jsdelivr.net/npm/@tensorflow/tfjs@4.22.0/dist/tf.es2017.min.js' ||
      url.href===new URL('vendor/tf.es2017.min.js',base).href) {
    event.respondWith(cachedResource(request,shell));
    return;
  }
  if (url.origin==='https://cdn.jsdelivr.net' &&
      /^\/(?:npm\/tesseract\.js(?:-core)?@|gh\/tesseract-ocr\/tessdata_fast@)/.test(url.pathname)) {
    event.respondWith(cachedResource(request,ocr));
    return;
  }
  if (url.origin !== base.origin) return;
  if (url.pathname===base.pathname+'version.json' && request.cache==='no-cache') return;
  if (url.pathname.startsWith(base.pathname + 'vendor/')) {
    event.respondWith(cachedResource(request,ocr));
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
