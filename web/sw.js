// Bump this version whenever deploying a new application shell.
const base = new URL('./',self.location.href);
const prefix = 'schema-index:' + base.pathname + ':';
const version = 'v2.0.1';
const shell = prefix + 'shell-' + version + '-es2017';
const icons = prefix + 'icons-' + version;
const ocr = prefix + 'ocr-v1';
const files = [
  './', 'index.html', 'manifest.webmanifest', 'data/app-data.json',
  'assets/icon-192.png', 'assets/icon-512.png', 'assets/maskable-512.png', 'assets/symbols.svg',
  ...['all','weapon','mod','implant','core','backpack','consumable','equipment','key']
    .map(name => 'assets/category-pixel/' + name + '.svg'),
  'src/styles/tokens.css', 'src/styles/app.css',
  'src/main.js', 'src/config.js', 'src/data.js', 'src/store.js', 'src/search.js',
  ...['account','cache','index','sync'].map(name=>'src/api/'+name+'.js'),
  'src/ui/recognition.js', 'src/ui/pending.js',
  ...['model','grid','match','images','ocr','review','templates','titles'].map(name=>'src/recognize/'+name+'.js'),
  'src/ui/common.js', 'src/ui/catalog.js', 'src/ui/filters.js', 'src/ui/settings.js', 'src/ui/implants.js'
];
const shellPaths = new Set(files.map(file => new URL(file,base).pathname));

self.addEventListener('install',event => {
  event.waitUntil((async () => {
    const cache = await caches.open(shell);
    await cache.addAll(files.map(file => new Request(new URL(file,base),{cache:'reload'})));
    await self.skipWaiting();
  })());
});
async function notify() {
  for (const client of await self.clients.matchAll()) client.postMessage('updated');
}
self.addEventListener('activate',event => {
  event.waitUntil((async () => {
    const old = (await caches.keys()).filter(k => k.startsWith(prefix) && ![shell,icons,ocr].includes(k));
    await Promise.all(old.map(k => caches.delete(k)));
    await self.clients.claim();
    if (old.length) await notify();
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
  if (url.pathname.startsWith(base.pathname + 'data/icons/')) {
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
