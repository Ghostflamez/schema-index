import {t} from './i18n.js';
const viewKey='schema-index:update-view';
const lastBuild='schema-index:build';
const modified=new WeakSet();
export function idle({hidden,dialog,recognition,sync,upload,model,focus}) {
  if(hidden) return true;
  if(dialog||recognition||sync||upload||model) return false;
  if(!focus || focus.id==='query') return true;
  if(modified.has(focus)) return false;
  return !focus.matches?.('input,textarea') || (['checkbox','radio'].includes(focus.type)?
    focus.checked===focus.defaultChecked:focus.value===focus.defaultValue);
}
export function restoreView(storage=sessionStorage) {
  try {
    const view=JSON.parse(storage.getItem(viewKey));
    storage.removeItem(viewKey);
    return view;
  } catch {return null;}
}

// A reload can restore the browser's own (clamped) offset before the list exists.
// Keep the requested offset until layout has reached it in two consecutive frames.
export function scrollRestorer(view,preview) {
  if(!view) return;
  const previous=window.history?.scrollRestoration;
  if(previous) window.history.scrollRestoration='manual';
  const controller=new AbortController();
  const maxFrames=30;
  let frame,attempts=0,stable=0;
  function stop() {
    cancelAnimationFrame(frame);
    controller.abort();
    if(previous) window.history.scrollRestoration=previous;
  }
  for(const event of ['wheel','touchstart','pointerdown','keydown','input']) {
    window.addEventListener?.(event,stop,{capture:true,passive:true,signal:controller.signal});
  }
  function apply() {
    const page=document.scrollingElement;
    const y=view.scroll||0;
    const fits=page.scrollHeight-page.clientHeight>=y;
    const last=++attempts>=maxFrames;
    if(fits || last) window.scrollTo(0,y);
    preview.scrollTop=view.preview||0;
    const loading=document.readyState==='loading' || document.fonts?.status==='loading';
    stable=!loading && fits && Math.abs(window.scrollY-y)<1 ? stable+1 : 0;
    if(stable>=2 || last) stop();
    else frame=requestAnimationFrame(apply);
  }
  return function afterRender() {
    if(controller.signal.aborted) return;
    cancelAnimationFrame(frame);
    stable=0;
    frame=requestAnimationFrame(apply);
  };
}
export function switcher({ready,view,storage,reload}) {
  let sent,replacing=false,changed=false;
  function tick(worker) {
    if(replacing||!ready()) return;
    if(changed) {
      replacing=true;
      try {storage.setItem(viewKey,JSON.stringify(view()));} catch {}
      reload();
    } else if(worker && worker!==sent) {
      sent=worker;
      worker.postMessage('SKIP_WAITING');
    }
  }
  return {tick,changed(){changed=true;tick();}};
}
export async function checkUpdate(registration,build,request=fetch) {
  const [next]=await Promise.all([
    request('./version.json',{cache:'no-cache'}).then(r=>r.json()).catch(()=>null),
    registration.update().catch(()=>{})
  ]);
  return !!next?.build && next.build!==build;
}
export async function updates({busy,view,announce,notify,offline}) {
  const sw=navigator.serviceWorker;
  if(!sw) return;
  const reg=await sw.register('./sw.js',{updateViaCache:'none'}).catch(()=>sw.getRegistration());
  if(!reg) throw Error(t('updates.cache'));
  document.addEventListener('input',e=>modified.add(e.target),true);
  let controlled=!!sw.controller, pending=false, timer;
  const ready=()=>idle({...busy(),dialog:document.querySelector('dialog[open]'),
    hidden:document.hidden,focus:document.activeElement});
  const control=switcher({ready,view,storage:sessionStorage,reload:()=>location.reload()});
  function tick() {
    clearTimeout(timer);
    if(!reg.waiting && !pending) return;
    if(!ready()) timer=setTimeout(tick,500);
    else control.tick(reg.waiting);
  }
  sw.addEventListener('controllerchange',()=>{
    if(!controlled) {controlled=true;return;}
    pending=true;
    control.changed();
    if(!ready()) tick();
  });
  function watch() {
    const worker=reg.installing;
    worker?.addEventListener('statechange',()=>{
      if(worker.state==='installed') setTimeout(tick,0);
    });
    tick();
  }
  sw.addEventListener('message',e=>{
    if(e.data?.type==='UPDATE_READY') {
      notify(t('updates.ready'));
      setTimeout(tick,0);
    } else if(e.data==='updated') notify(t('updates.data'));
  });
  reg.addEventListener('updatefound',watch);
  watch();
  const current=await fetch('./version.json').then(r=>r.json()).catch(()=>null);
  if(offline && current?.iconsHash) {
    const scope=new URL(reg.scope);
    const name='schema-index:'+scope.pathname+':icons-'+current.iconsHash.slice(0,16);
    const start=()=>caches.open(name).then(store=>offline.start(store,scope,ready)).catch(()=>{});
    if(sw.controller) start();
    else sw.addEventListener('controllerchange',start,{once:true});
  }
  if(current?.build) {
    try {
      const before=localStorage.getItem(lastBuild);
      localStorage.setItem(lastBuild,current.build);
      if(before && before!==current.build) {
        const notes=await fetch('./CHANGELOG.md').then(r=>r.ok?r.text():'').catch(()=>'');
        announce(current.version,notes.startsWith('## v'+current.version+' ')?notes.split('\n## ')[0].trim():'');
      }
    } catch {}
  }
  async function check() {
    if(await checkUpdate(reg,current?.build)) watch();
    tick();
  }
  document.addEventListener('visibilitychange',()=>{tick();if(!document.hidden) check();});
  setInterval(check,30*60*1000);
  check();
}
