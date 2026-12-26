import { msg, t, english } from '../i18n.js';
import { originalLabel, live, el, button, modal, toast } from '../ui/common.js';
import { collectionQueue, uploadQueue, hasData } from './sync.js';
import { record } from './cache.js';
import { key as stateKey, defaults } from '../store.js';

export function licenseGate(area,box,submit) {
  box.checked=false;
  box.disabled=submit.disabled=true;
  const update=()=>{
    if(area.clientHeight && area.scrollTop+area.clientHeight>=area.scrollHeight-2) box.disabled=false;
    submit.disabled=box.disabled||!box.checked;
  };
  area.onscroll=box.onchange=update;
  update();
}
function field(root,text,pin=true) {
  const input=el('input','field');
  input.type=pin?'password':'text';
  if(pin) { input.maxLength=4; input.inputMode='numeric'; input.autocomplete='off'; }
  const label=el('label','form-label',text);
  label.append(input);
  root.append(label);
  return input;
}
function action(text,fn,style='secondary') {
  const btn=button(text,style,async()=>{
    if(btn.disabled) return;
    btn.disabled=true;
    try { await fn(); }
    catch(e) {
      toast(e.retryAfter?t('account.locked',Math.ceil(e.retryAfter/60)):e.message,null,'',true);
    } finally { btn.disabled=false; }
  });
  return btn;
}
async function terms(api,root,text,fn) {
  const license=await api.call('/license');
  const area=el('div','terms',license.body);
  area.lang='zh-CN';
  area.tabIndex=0;
  const agree=el('label','consent');
  const box=el('input');
  box.type='checkbox';
  agree.append(box,el('span','',msg('account.agree')));
  const submit=action(text,()=>{ if(box.checked&&!box.disabled) return fn(license.version); },'primary');
  root.append(el('p','signal',msg(api.features?.upload===false?'account.private':'account.privacy')),
    el('h3','subhead',()=>(english()?t('account.license'):license.title)+' · '+license.version),originalLabel(),area,agree,submit);
  licenseGate(area,box,submit);
}

const noUpload=()=>t('account.private');
export function connect(api,getState,apply,warn,onPending=()=>{}) {
  const cloud=api.mode==='cloud';
  const {sync:canSync=true,upload:canUpload=true,account=true,train=true}=api.features??{};
  const scope=api.apiBase?':'+api.apiBase:'';
  const loginKey='schema-index:session'+scope;
  const ownerKey='schema-index:owner'+scope;
  let user,queue,uploads,statusNode,working,changed,ready=false,stopped=false;
  const listeners=new Set();
  const readOnly=()=>!ready || !current();
  function privacy() {
    if(api.mode==='static' || !canUpload) return noUpload();
    if(!cloud) return t('account.localPrivacy');
    return readOnly()?noUpload():t('account.cloudPrivacy');
  }
  function watchPrivacy(notify) {
    notify(privacy());
    listeners.add(notify);
    return ()=>listeners.delete(notify);
  }
  function refreshPrivacy() {
    for(const notify of listeners) notify(privacy());
  }
  if(api.mode==='static' || (cloud && !account) || (!canSync && !canUpload && !train))
    return {watchPrivacy,refreshPrivacy};
  let status=cloud?'account.login':'account.sync';
  const showPending=()=>onPending(!!(queue?.pending() || uploads?.pending()));
  const setStatus=text=>{
    status=text;
    showPending();
    if(statusNode) statusNode.textContent=t(text);
    refreshPrivacy();
  };
  const session=()=>JSON.parse(localStorage.getItem(loginKey)||'null');
  const current=()=>!stopped && (!cloud || session()?.token===api.token);
  const prefix=()=> 'schema-index:sync:'+api.mode+scope+':'+user.id;
  const updateStatus=error=>{
    if(error.code==='license_required') {
      ready=false;
      setStatus('account.required');
      renewal();
    } else if(error.code==='unauthorized') {
      ready=false;
      setStatus('account.relogin');
      login();
    } else setStatus(error.code==='rate_limited'?'account.limit':'account.offline');
  };
  async function sync() {
    if(!ready || !current()) return;
    if(working) {changed=true;return;}
    working=true;
    try {
      do {
        changed=false;
        setStatus('account.sync');
        await queue?.flush();
        await uploads?.flush();
      } while(changed && ready);
      setStatus(canSync?'account.done':'account.unsynced');
    } catch(e) { updateStatus(e); }
    finally { working=false; }
  }
  async function activate() {
    const name=prefix();
    if(canSync) queue=collectionQueue(api,name,getState,next=>{
      if(current()) apply(next);
    });
    if(canUpload) {
      uploads=uploadQueue(api,name+':samples');
      await uploads.load().catch(()=>warn(t('account.upload')));
    }
    function begin(merge) {
      queue?.initialize(merge);
      if(cloud && canSync) localStorage.setItem(ownerKey,user.id);
      ready=true;
      sync();
    }
    if(!canSync) return begin(false);
    const resume=localStorage.getItem(name+':resume');
    if(resume && !hasData(getState())) {
      const saved=JSON.parse(resume);
      apply({...getState(),...saved,settings:{...getState().settings,...saved.settings}});
      localStorage.removeItem(name+':resume');
    }
    if(cloud && hasData(getState()) && (queue.initial || localStorage.getItem(ownerKey)!==user.id)) {
      const {content,close}=modal(msg('account.collection'),'SYNC');
      setStatus('account.choose');
      content.append(el('p','',msg('account.mergeHelp')),
        action(msg('account.merge'),()=>{begin(true);close();},'primary'),
        action(msg('account.server'),()=>{begin(false);close();}));
    } else begin(true);
  }
  function renewal() {
    const {content,close}=modal(msg('account.updated'),'ACCOUNT');
    content.append(el('p','caution',msg('account.readonly')),
      button(msg('account.decline'),'secondary',close));
    terms(api,content,msg('account.accept'),async version=>{
      await api.call('/license/sign','POST',{version});
      close();
      await activate();
    }).catch(()=>warn(t('account.licenseError')));
  }
  function login() {
    const {content,close}=modal(msg('account.cloud'),'ACCOUNT');
    function show(register) {
      content.replaceChildren();
      const tabs=el('div','pair');
      tabs.append(button(msg('account.register'),register?'primary':'secondary',()=>show(true)),
        button(msg('account.recover'),register?'secondary':'primary',()=>show(false)));
      const form=el('div','account-form');
      content.append(tabs,form);
      const name=field(form,register?msg('account.name'):msg('account.id'),false);
      const pin=field(form,msg('account.pin')),repeat=register?field(form,msg('account.repeat')):null;
      async function submit(version) {
        if(!/^\d{4}$/.test(pin.value)) throw Error(t('account.pinRequired'));
        if(register && pin.value!==repeat.value) throw Error(t('account.mismatch'));
        const value=name.value.trim();
        const credentials=await api.call(register?'/register':'/recover','POST',register?
          {username:value,pin:pin.value,accepted:true,licenseVersion:version}:{id:value,pin:pin.value});
        localStorage.setItem(loginKey,JSON.stringify(credentials));
        close();
        if(register) {
          const sheet=modal(msg('account.registered'),'ACCOUNT');
          sheet.content.append(el('h3','signal',credentials.id),el('p','',msg('account.remember')),
            button(msg('account.saved'),'primary',()=>location.reload()));
          sheet.content.closest('dialog').addEventListener('close',()=>location.reload());
        } else location.reload();
      }
      if(register) terms(api,form,msg('account.signup'),submit).catch(()=>form.append(el('p','caution',msg('account.retry'))));
      else form.append(action(msg('account.recover'),()=>submit(),'primary'));
    }
    show(!session());
  }
  async function start() {
    if(!cloud) {
      if(!localStorage.getItem('schema-index:notice')) {
        const {content,close}=modal(msg('account.local'),'LOCAL');
        content.append(el('p','',msg('account.notice')),button(msg('account.understood'),'primary',close));
        localStorage.setItem('schema-index:notice','1');
      }
      user={id:'local'};
    } else {
      const saved=session();
      if(!saved) return login();
      api.token=saved.token;
      user=await api.call('/me');
      if(user.license.signedVersion!==user.license.current) return updateStatus({code:'license_required'});
    }
    await activate();
  }
  async function logout(path,pin) {
    if(!current()) return;
    await api.call(path,pin!==undefined?'DELETE':'POST',pin!==undefined?{pin}:undefined);
    stopped=true;
    const ownData=canSync && (queue || localStorage.getItem(ownerKey)===user.id);
    const {owned,legacy,names,implants,gone,hasSchema,unobtainable,settings}=getState();
    if(pin===undefined && queue?.pending()) {
      localStorage.setItem(prefix()+':resume',JSON.stringify({owned,legacy,names,implants,gone,hasSchema,unobtainable,
        settings:{showUnavailable:settings.showUnavailable,showGone:settings.showGone}}));
    } else if(canSync || pin!==undefined) {
      localStorage.removeItem(prefix());
      localStorage.removeItem(prefix()+':resume');
    }
    localStorage.removeItem(loginKey);
    if(ownData) {
      localStorage.removeItem(stateKey);
      if(settings.lang!=='auto' || settings.reduceMotion==='always') {
        const empty=defaults();
        empty.settings.lang=settings.lang;
        empty.settings.reduceMotion=settings.reduceMotion;
        localStorage.setItem(stateKey,JSON.stringify(empty));
      }
    }
    localStorage.removeItem(ownerKey);
    if(pin!==undefined) {
      await record(prefix()+':samples',null).catch(()=>{});
    }
    location.reload();
  }
  function settings(root) {
    statusNode=el('p','signal');
    live(statusNode,()=>statusNode.textContent=t(status));
    root.append(el('h3','subhead',()=>cloud?t('account.cloud')+(user?' · '+user.id:''):t('account.localSync')),statusNode);
    if(!cloud) {
      if(train) root.append(action(msg('account.train'),async()=>{await api.call('/train','POST');toast(t('account.training'));}));
      return;
    }
    if(!user || status==='account.relogin') return root.append(button(msg('account.signIn'),'primary',login));
    if(!ready) root.append(action(msg('account.continue'),start,'primary'));
    root.append(action(msg('account.change'),()=>{
      const {content,close}=modal(msg('account.change'),'ACCOUNT');
      const old=field(content,msg('account.old')),next=field(content,msg('account.new')),again=field(content,msg('account.confirm'));
      content.append(action(msg('account.confirmChange'),async()=>{
        if(next.value!==again.value) throw Error(t('account.mismatch'));
        await api.call('/me/pin','POST',{oldPin:old.value,newPin:next.value});
        close();toast(t('account.pinChanged'));
      },'primary'));
    }),action(msg('account.logout'),()=>logout('/me/logout')),action(msg('account.logoutAll'),()=>logout('/me/logout-all')),
    action(msg('account.delete'),()=>{
      const {content}=modal(msg('account.delete'),'ACCOUNT',true);
      content.append(el('p','caution',msg('account.warning')));
      const pin=field(content,msg('account.verify'));
      content.append(action(msg('account.permanent'),()=>logout('/me',pin.value),'danger'));
    },'danger'));
  }
  let starting=false;
  async function retry() {
    if(ready) return sync();
    if(starting || stopped || status!=='account.offline') return;
    starting=true;
    try { await start(); } catch(e) { updateStatus(e); } finally { starting=false; }
  }
  window.addEventListener('online',retry);
  window.addEventListener('storage',e=>{if(cloud && e.key===loginKey) location.reload();});
  setInterval(retry,15000);
  starting=true;
  start().catch(updateStatus).finally(()=>{starting=false;});
  return {settings,watchPrivacy,refreshPrivacy,busy:()=>!!(starting||working),readOnly,track(next){
    if(canSync) try {queue.track(next);showPending();sync();} catch {warn(t('account.queue'));}
  },upload:canUpload?async(rows,stamp)=>{const ids=await uploads.enqueue(rows,stamp);showPending();sync();return ids;}:undefined,
  async undo(ids){await uploads.undo(ids);showPending();sync();}};
}
