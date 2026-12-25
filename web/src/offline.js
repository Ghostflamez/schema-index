// The active SW owns writes. Count only entries that actually reached Cache
// Storage (a successful fetch alone doesn't guarantee space was available).
export function offlineIcons(items,retryImages,{
  request=url=>fetch(url,{signal:AbortSignal.timeout(15000)}),
  connection=navigator.connection,schedule=setTimeout,cancel=clearTimeout
}={}) {
  const paths=[...new Set(items.map(item=>item.icon).filter(Boolean))];
  const listeners=new Set();
  let cache,urls,ready,timer,running=false,manual=false,queue=[],present=new Set();
  function notify() {
    const state={count:present.size,total:paths.length,manual,available:!!cache,saveData:!!connection?.saveData};
    for(const fn of listeners) fn(state);
  }
  function later(ms) {
    cancel(timer);
    if(cache && !connection?.saveData) timer=schedule(batch,ms);
  }
  async function count() {
    const keys=new Set((await cache.keys()).map(req=>req.url));
    present=new Set(urls.filter(url=>keys.has(url)));
    notify();
  }
  async function fill(url) {
    try {
      if(!await cache.match(url)) {
        const response=await request(url);
        if(!response.ok || !await cache.match(url)) return;
      }
      present.add(url);
      return url;
    } catch { /* Retry missing entries on the next pass. */ }
  }
  async function batch() {
    if(running || !cache || connection?.saveData) return;
    if(!manual && !ready()) return later(1000);
    running=true;
    let delay=200;
    try {
      if(!queue.length) {
        await count();
        queue=urls.filter(url=>!present.has(url));
      }
      const done=(await Promise.all(queue.splice(0,20).map(fill))).filter(Boolean);
      if(done.length) retryImages(new Set(done));
      if(!queue.length) {
        await count();
        manual=false;
        delay=30000;
      }
    } catch { manual=false;delay=30000; }
    finally {
      running=false;
      notify();
      if(queue.length || present.size<paths.length) later(delay);
    }
  }
  function reset() {
    if(connection?.saveData) manual=false;
    queue=[];
    notify();
    later(0);
  }
  return {
    async start(store,scope,idle) {
      cache=store;
      urls=paths.map(path=>new URL(path,scope).href);
      ready=idle;
      connection?.addEventListener?.('change',reset);
      window.addEventListener?.('online',reset);
      await count();
      later(500);
    },
    complete() {
      if(!cache || connection?.saveData || manual) return;
      manual=true;
      notify();
      if(!running) later(0);
    },
    subscribe(fn) {
      listeners.add(fn);
      notify();
      if(cache) count().catch(()=>{});
      return ()=>listeners.delete(fn);
    }
  };
}
