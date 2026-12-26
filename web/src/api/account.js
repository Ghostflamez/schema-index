import {el,button,modal,toast} from '../ui/common.js';
import {collectionQueue,uploadQueue,hasData} from './sync.js';
import {record} from './cache.js';
import {key as stateKey} from '../store.js';

const loginKey='schema-index:session';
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
      toast(e.retryAfter?'暂时锁定，请在 '+Math.ceil(e.retryAfter/60)+' 分钟后重试':e.message,null,'',true);
    } finally { btn.disabled=false; }
  });
  return btn;
}
async function terms(api,root,text,fn) {
  const license=await api.call('/license');
  const area=el('div','terms',license.body);
  area.tabIndex=0;
  const agree=el('label','consent');
  const box=el('input');
  box.type='checkbox';
  agree.append(box,el('span','','我已阅读并同意（滚动到底部后可勾选）'));
  const submit=action(text,()=>{ if(box.checked&&!box.disabled) return fn(license.version); },'primary');
  root.append(el('p','signal','原始截图只在本机处理。签署许可后，你确认的 64×64 灰度格子小图和物品标签会上传，用于训练公共识别模型。'),
    el('h3','subhead',license.title+' · '+license.version),area,agree,submit);
  licenseGate(area,box,submit);
}

const noUpload='截图只在本机处理，不会上传';
export function connect(api,getState,apply,warn,onPending=()=>{}) {
  if(api.mode==='static') return {watchPrivacy(notify){notify(noUpload);}};
  const cloud=api.mode==='cloud';
  let user,queue,uploads,statusNode,working,changed,ready=false,stopped=false;
  const listeners=new Set();
  const readOnly=()=>!ready || !current();
  function privacy() {
    if(!cloud) return '截图只在本机处理；确认后的格子小图只用于本机模型训练';
    return readOnly()?noUpload:'截图只在本机处理；确认后的格子小图会用于训练模型。提交时会上传 64×64 灰度小图和物品标签。';
  }
  function watchPrivacy(notify) {
    notify(privacy());
    listeners.add(notify);
    return ()=>listeners.delete(notify);
  }
  let status=cloud?'请登录':'同步中';
  const showPending=()=>onPending(!!(queue?.pending() || uploads?.pending()));
  const setStatus=text=>{
    status=text;
    showPending();
    if(statusNode) statusNode.textContent=text;
    for(const notify of listeners) notify(privacy());
  };
  const session=()=>JSON.parse(localStorage.getItem(loginKey)||'null');
  const current=()=>!stopped && (!cloud || session()?.token===api.token);
  const prefix=()=> 'schema-index:sync:'+api.mode+':'+user.id;
  const updateStatus=error=>{
    if(error.code==='license_required') {
      ready=false;
      setStatus('需要签署许可');
      renewal();
    } else if(error.code==='unauthorized') {
      ready=false;
      setStatus('请重新登录');
      login();
    } else setStatus(error.code==='rate_limited'?'已达到上传限额':'离线 · 自动重试');
  };
  async function sync() {
    if(!ready || !current()) return;
    if(working) {changed=true;return;}
    working=true;
    try {
      do {
        changed=false;
        setStatus('同步中');
        await queue.flush();
        await uploads.flush();
      } while(changed && ready);
      setStatus('已同步');
    } catch(e) { updateStatus(e); }
    finally { working=false; }
  }
  async function activate() {
    const name=prefix();
    queue=collectionQueue(api,name,getState,next=>{
      if(current()) apply(next);
    });
    uploads=uploadQueue(api,name+':samples');
    await uploads.load().catch(()=>warn('无法读取待上传的样本'));
    function begin(merge) {
      queue.initialize(merge);
      if(cloud) localStorage.setItem('schema-index:owner',user.id);
      ready=true;
      sync();
    }
    const resume=localStorage.getItem(name+':resume');
    if(resume && !hasData(getState())) {
      const saved=JSON.parse(resume);
      apply({...getState(),...saved,settings:{...getState().settings,...saved.settings}});
      localStorage.removeItem(name+':resume');
    }
    if(cloud && hasData(getState()) && (queue.initial || localStorage.getItem('schema-index:owner')!==user.id)) {
      const {content,close}=modal('同步已有清单','SYNC');
      setStatus('请选择同步方式');
      content.append(el('p','','合并保留两边的记录，同一项采用本机值。以服务器为准会替换本机清单。'),
        action('合并（推荐）',()=>{begin(true);close();},'primary'),
        action('以服务器为准',()=>{begin(false);close();}));
    } else begin(true);
  }
  function renewal() {
    const {content,close}=modal('许可已更新','ACCOUNT');
    content.append(el('p','caution','未同意时仅可查看、导出已有清单或管理账号。'),
      button('暂不同意，保持只读','secondary',close));
    terms(api,content,'签署并同步',async version=>{
      await api.call('/license/sign','POST',{version});
      close();
      await activate();
    }).catch(()=>warn('读取许可失败，请在设置中重试'));
  }
  function login() {
    const {content,close}=modal('云端账号','ACCOUNT');
    function show(register) {
      content.replaceChildren();
      const tabs=el('div','pair');
      tabs.append(button('注册',register?'primary':'secondary',()=>show(true)),
        button('恢复账号',register?'secondary':'primary',()=>show(false)));
      const form=el('div','account-form');
      content.append(tabs,form);
      const name=field(form,register?'用户名 · 2–16 位中文、英文、数字或下划线':'完整 ID · 名字#1234',false);
      const pin=field(form,'4 位数字 PIN'),repeat=register?field(form,'确认 PIN'):null;
      async function submit(version) {
        if(!/^\d{4}$/.test(pin.value)) throw Error('请输入 4 位数字 PIN');
        if(register && pin.value!==repeat.value) throw Error('两次 PIN 不一致');
        const value=name.value.trim();
        const credentials=await api.call(register?'/register':'/recover','POST',register?
          {username:value,pin:pin.value,accepted:true,licenseVersion:version}:{id:value,pin:pin.value});
        localStorage.setItem(loginKey,JSON.stringify(credentials));
        close();
        if(register) {
          const sheet=modal('注册完成','ACCOUNT');
          sheet.content.append(el('h3','signal',credentials.id),el('p','','请记住完整 ID 和 PIN。换设备或注销后，需要两者才能恢复账号。'),
            button('我已记下','primary',()=>location.reload()));
          sheet.content.closest('dialog').addEventListener('close',()=>location.reload());
        } else location.reload();
      }
      if(register) terms(api,form,'同意并注册',submit).catch(()=>form.append(el('p','caution','暂时无法读取许可，请重新打开注册页。')));
      else form.append(action('恢复账号',()=>submit(),'primary'));
    }
    show(!session());
  }
  async function start() {
    if(!cloud) {
      if(!localStorage.getItem('schema-index:notice')) {
        const {content,close}=modal('本地模式','LOCAL');
        content.append(el('p','','数据只在本机。清单、灰度样本和训练模型均保存在这台电脑上。'),button('知道了','primary',close));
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
    const ownData=queue || localStorage.getItem('schema-index:owner')===user.id;
    const {owned,legacy,names,implants,gone,hasSchema,unobtainable,settings}=getState();
    if(pin===undefined && queue?.pending()) {
      localStorage.setItem(prefix()+':resume',JSON.stringify({owned,legacy,names,implants,gone,hasSchema,unobtainable,
        settings:{showUnavailable:settings.showUnavailable,showGone:settings.showGone}}));
    } else {
      localStorage.removeItem(prefix());
      localStorage.removeItem(prefix()+':resume');
    }
    localStorage.removeItem(loginKey);
    if(ownData) localStorage.removeItem(stateKey);
    localStorage.removeItem('schema-index:owner');
    if(pin!==undefined) {
      await record(prefix()+':samples',null).catch(()=>{});
    }
    location.reload();
  }
  function settings(root) {
    statusNode=el('p','signal',status);
    root.append(el('h3','subhead',cloud?'云端账号'+(user?' · '+user.id:''):'本机同步'),statusNode);
    if(!cloud) {
      root.append(action('立即训练',async()=>{await api.call('/train','POST');toast('训练请求已提交');}));
      return;
    }
    if(!user || status==='请重新登录') return root.append(button('注册或恢复账号','primary',login));
    if(!ready) root.append(action('继续签署或同步',start,'primary'));
    root.append(action('修改 PIN',()=>{
      const {content,close}=modal('修改 PIN','ACCOUNT');
      const old=field(content,'原 PIN'),next=field(content,'新 PIN'),again=field(content,'确认新 PIN');
      content.append(action('确认修改',async()=>{
        if(next.value!==again.value) throw Error('两次 PIN 不一致');
        await api.call('/me/pin','POST',{oldPin:old.value,newPin:next.value});
        close();toast('PIN 已更新');
      },'primary'));
    }),action('注销当前设备',()=>logout('/me/logout')),action('注销全部设备',()=>logout('/me/logout-all')),
    action('删除账号',()=>{
      const {content}=modal('删除账号','ACCOUNT',true);
      content.append(el('p','caution','清单与云端样本将被删除。已训练的权重无法逐条撤回。此操作无法撤销。'));
      const pin=field(content,'输入 PIN 确认');
      content.append(action('永久删除',()=>logout('/me',pin.value),'danger'));
    },'danger'));
  }
  let starting=false;
  async function retry() {
    if(ready) return sync();
    if(starting || stopped || status!=='离线 · 自动重试') return;
    starting=true;
    try { await start(); } catch(e) { updateStatus(e); } finally { starting=false; }
  }
  window.addEventListener('online',retry);
  window.addEventListener('storage',e=>{if(cloud && e.key===loginKey) location.reload();});
  setInterval(retry,15000);
  starting=true;
  start().catch(updateStatus).finally(()=>{starting=false;});
  return {settings,watchPrivacy,busy:()=>!!(starting||working),readOnly,track(next){
    try {queue.track(next);showPending();sync();} catch {warn('本机已保存，同步队列写入失败');}
  },async upload(rows,stamp){const ids=await uploads.enqueue(rows,stamp);showPending();sync();return ids;},
  async undo(ids){await uploads.undo(ids);showPending();sync();}};
}
