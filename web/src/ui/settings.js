import { msg, t, dateText, percentText, localizeStatus } from '../i18n.js';
import { model } from '../recognize/model.js';
import { defaults, makeExport, parseState, applyImport, unknownCount } from '../store.js';
import { button, el, modal, span, toast, live, originalLabel } from './common.js';
import { rarities } from '../config.js';
import { clearTemplates, clearSamples, countTemplates, countSamples } from '../recognize/templates.js';

export function editName(item,members,state,trigger,commit) {
  const {content,close} = modal(msg('common.edit'),'SYS-03',false,trigger);
  if (members.length > 1) {
    const levels = () => members.map(member => rarities[member.rar]).join(' / ');
    content.append(el('p','muted',()=>t('settings.rename',{size:members.length,levels:levels()})));
  }
  const label = el('label','form-label',msg('settings.name'));
  const input = el('input','field');
  input.value = state.names[item.id] || item.zh || item.en;
  if (state.names[item.id]) label.append(originalLabel());
  label.append(input);
  function submit(value) {
    if (commit(value)) close();
  }
  const save = button(msg('common.save'),'primary',()=>submit(input.value.trim()));
  input.oninput = () => save.disabled = !input.value.trim();
  input.onkeydown = e => {
    if (e.key !== 'Enter' || e.isComposing || e.keyCode === 229) return;
    // 保存会关闭弹窗并恢复焦点，阻止同一次回车再次激活编辑按钮。
    e.preventDefault();
    e.stopPropagation();
    if (!e.repeat) save.click();
  };
  const pair = el('div','pair');
  pair.append(button(msg('common.default'),'secondary',()=>submit(undefined)),save);
  content.append(label,pair);
  input.focus();
  input.select();
}

function download(state,version) {
  const { filename,json } = makeExport(state,version);
  const url = URL.createObjectURL(new Blob([json],{type:'application/json'}));
  const link = el('a');
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(()=>URL.revokeObjectURL(url),30000);
}

function confirmClear(reset,exportFile,commit) {
  const title = reset ? msg('settings.reset') : msg('settings.clear');
  const {content,close} = modal(title,'SYS-05',true);
  const confirm = button(()=>t('settings.confirm') + title(),'danger',() => {
    if (input.value === t('settings.word') && commit()) {
      close();
      toast('OK // ' + (reset ? t('settings.resetDone') : t('settings.clearDone')));
    }
  });
  confirm.disabled = true;
  const input = el('input','field');
  input.autocomplete = 'off';
  input.oninput = () => confirm.disabled = input.value !== t('settings.word');
  live(input,input.oninput);
  const label = el('label','form-label',msg('settings.prompt'));
  label.append(input);
  content.append(el('p','caution',msg('settings.danger')),
    el('p','',reset ? msg('settings.resetWarning') : msg('settings.clearWarning')),
    button(msg('settings.backup'),'secondary',exportFile),label,confirm);
  input.focus();
}

const percent=value=>Number.isFinite(value)?percentText(value,1):'—';
const date=value=>value?dateText(value,true):'—';

export function modelPanel(root,provider=model) {
  const title=el('h3','subhead',msg('settings.scanModel'));
  const version=el('p','signal'),metrics=el('p','mono'),updated=el('p','muted');
  const info=el('p','muted');
  info.setAttribute('role','status');
  const check=button(t('settings.check'),'secondary',()=>provider.check());
  root.append(title,version,updated,metrics,info,check);
  let snapshot;
  const render=state=>{
    snapshot=state;
    const offline=state.mode==='static';
    version.textContent=state.version?t('settings.model')+state.version:offline?t('settings.static'):state.checking?t('common.loading'):t('settings.unavailable');
    metrics.textContent='Top 1 '+percent(state.metrics?.top1)+' · Top 3 '+percent(state.metrics?.top3);
    updated.textContent=t('settings.updated')+date(state.createdAt);
    metrics.hidden=updated.hidden=!state.version;
    info.textContent=localizeStatus(state.reason) || (state.checkedAt?t('settings.last')+date(state.checkedAt):'');
    info.className=state.reason?'caution':'muted';
    check.disabled=state.checking || offline;
    check.textContent=state.checking?t('settings.checking'):t('settings.check');
    check.hidden=offline;
  };
  const unsubscribe=provider.subscribe(render);
  live(title,()=>{ if(snapshot) render(provider.status?.() ?? snapshot); });
  root.closest('dialog')?.addEventListener('close',unsubscribe,{once:true});
  return unsubscribe;
}

export function iconPanel(root,offline) {
  const status=el('p','signal');
  const fill=button(t('settings.complete'),'secondary',()=>offline.complete());
  root.append(el('h3','subhead',msg('settings.offline')),status,fill);
  let snapshot;
  const render=data=>{
    snapshot=data;
    const {available,count,total,manual,saveData}=data;
    status.textContent=available?t('settings.cacheCount',{size:count,total})+(saveData?t('settings.data'):''):t('settings.noCache');
    fill.textContent=manual?t('settings.caching'):t('settings.complete');
    fill.disabled=!available || saveData || manual || count===total;
  };
  const stop=offline.subscribe(render);
  live(status,()=>{ if(snapshot) render(snapshot); });
  root.closest('dialog')?.addEventListener('close',stop,{once:true});
  return stop;
}

export function settingsPanel(data,lookup,defaultIds,getState,update,commit,account,offline,openReview) {
  const sheet = modal(msg('app.settings'),'SYS-02');
  const root = sheet.content;
  account?.settings?.(root);
  modelPanel(root);
  if(offline) iconPanel(root,offline);
  const privacy=el('p','muted');
  const stop=account?.watchPrivacy?.(text=>{privacy.textContent=text;});
  if (stop) root.closest('dialog').addEventListener('close',stop,{once:true});
  const exportFile = () => download(getState(),data.version);
  root.append(el('h3','subhead',msg('settings.appearance')));
  const language = el('select','language-select');
  const languageRow=el('label','setting',t('lang.label'));
  for(const value of ['auto','zh','en']) {
    const option=el('option','',msg('lang.'+value));
    option.value=value;
    if(value!=='auto') option.lang=value==='en'?'en':'zh-CN';
    language.append(option);
  }
  language.onchange=()=>{ update('lang',language.value); sync(); };
  languageRow.append(language);
  root.append(languageRow);
  const theme = el('select');
  for (const [value,label] of Object.entries({system:msg('settings.system'),dark:msg('settings.dark'),light:msg('settings.light')})) {
    const option=el('option','',label);
    option.value=value;
    theme.append(option);
  }
  theme.onchange = () => { update('theme',theme.value); sync(); };
  const row = el('label','setting');
  row.append(span('setting-label',msg('settings.theme')),theme);
  root.append(row);
  const motion=el('select','motion-select');
  const motionRow=el('label','setting');
  for (const [value,key] of [['system','settings.motionSystem'],['always','settings.motionAlways']]) {
    const option=el('option','',msg(key));
    option.value=value;
    motion.append(option);
  }
  motion.onchange=()=>{ update('reduceMotion',motion.value); sync(); };
  motionRow.append(span('setting-label',msg('settings.motion')),motion);
  root.append(motionRow);
  const switches = {};
  for (const [key,label] of Object.entries({ autofocus:msg('settings.auto'),vibrate:msg('settings.vibrate'),
    showLegacy:msg('settings.legacy'),showUnavailable:msg('settings.unavailableItems'),
    showGone:msg('settings.gone'),searchAtBottom:msg('settings.bottom') })) {
    const control = button('','setting',() => { update(key,!getState().settings[key]); sync(); });
    control.setAttribute('role','switch');
    control.append(span('setting-label',label),span('switch'));
    switches[key] = control;
    root.append(control);
  }
  if (openReview) root.append(button(msg('app.review'),'secondary',openReview));
  const unknown = el('p','caution');
  function sync() {
    const state = getState();
    language.value = state.settings.lang;
    theme.value = state.settings.theme;
    motion.value = state.settings.reduceMotion;
    for (const [key,b] of Object.entries(switches)) b.setAttribute('aria-checked',String(state.settings[key]));
    const count = unknownCount(state,lookup);
    unknown.hidden = !count;
    unknown.textContent = t('settings.unknown',count);
  }
  live(language,sync);
  const writable=()=>{
    if(!account?.readOnly?.()) return true;
    toast(t('settings.readonly'),null,'',true);
    return false;
  };
  function replace(next,backup,reset) {
    if(!writable()) return false;
    if (!commit(next,backup,reset)) return false;
    sync();
    return true;
  }
  const file = el('input');
  file.type = 'file';
  file.hidden = true;
  file.accept = '.json,application/json';
  file.onchange = async () => {
    const selected = file.files[0];
    if (!selected) return;
    file.value = '';
    try {
      const incoming = parseState(await selected.text(),defaultIds,{keepRemovals:true});
      if (!root.isConnected) return;
      const {content,close} = modal(msg('settings.import'),'SYS-04');
      function apply(mode) {
        const current = getState();
        const {next,added,overwritten} = applyImport(current,incoming,mode,lookup);
        if (replace(next,current)) {
          close();
          toast(t('settings.result',{added,overwritten}));
        }
      }
      const choices = el('div','pair');
      choices.append(button(msg('settings.merge'),'primary',()=>apply('merge')),button(msg('settings.replace'),'secondary',()=>apply('replace')));
      content.append(el('p','',()=>selected.name+t('settings.owned',Object.keys(incoming.owned).length)),
        el('p','',msg('settings.mergeHelp')),
        el('p','',msg('settings.replaceHelp')),choices);
    } catch (error) { toast(t('settings.error') + error.message,null,'',true); }
  };
  const pair = el('div','pair');
  pair.append(button(msg('settings.exportJson'),'secondary',exportFile),button(msg('settings.importJson'),'secondary',()=>file.click()));
  function storageButton(label,count,clear) {
    const total=span('mono muted','…');
    let size;
    const render=()=>{ if(size!==undefined) total.textContent=size===null?t('settings.notAvailable'):t('settings.records',size); };
    live(total,render);
    const refresh=async()=>{
      try { size=await count(); }
      catch { size=null; }
      render();
    };
    const control=button(()=>t('settings.erase')+label(),'secondary',async()=>{
      if(!writable()) return;
      try { await clear(); await refresh();toast(t('settings.erased')+label()); }
      catch { toast(t('settings.access')+label(),null,'',true); }
    });
    control.append(total);
    refresh();
    return control;
  }
  root.append(el('h3','subhead',msg('settings.local')),privacy,unknown,pair,file,
    storageButton(msg('settings.templates'),countTemplates,clearTemplates),
    storageButton(msg('settings.samples'),countSamples,clearSamples),
    button(msg('settings.clear'),'danger',()=>confirmClear(false,exportFile,()=>replace({...getState(),owned:{}}))),
    button(msg('settings.reset'),'danger',()=>confirmClear(true,exportFile,()=>replace(defaults(),null,true))),
    el('h3','subhead',msg('settings.about')),
    el('p','mono',()=>data.version + ' · ' + t('settings.records',data.count)),
    el('p','muted',msg('settings.source')),
    el('p','muted',msg('app.icons')),
    el('p','muted',msg('app.disclaimer')));
}
