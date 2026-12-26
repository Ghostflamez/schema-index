import {model} from '../recognize/model.js';
import { defaults, makeExport, parseState, applyImport, unknownCount } from '../store.js';
import { button, el, modal, span, toast } from './common.js';
import { nameOf } from './catalog.js';
import { rarities } from '../config.js';
import { clearTemplates, clearSamples, countTemplates, countSamples } from '../recognize/templates.js';

export function editName(item,members,state,trigger,commit) {
  const {content,close} = modal('编辑中文名','SYS-03',false,trigger);
  if (members.length > 1) {
    const levels = members.map(member => rarities[member.rar]).join(' / ');
    content.append(el('p','muted','将同步修改 ' + members.length + ' 个同名物品（' + levels + '）'));
  }
  const label = el('label','form-label','中文名');
  const input = el('input','field');
  input.value = nameOf(item,state);
  label.append(input);
  function submit(value) {
    if (commit(value)) close();
  }
  const save = button('保存','primary',()=>submit(input.value.trim()));
  input.oninput = () => save.disabled = !input.value.trim();
  input.onkeydown = e => {
    if (e.key !== 'Enter' || e.isComposing || e.keyCode === 229) return;
    // 保存会关闭弹窗并恢复焦点，阻止同一次回车再次激活编辑按钮。
    e.preventDefault();
    e.stopPropagation();
    if (!e.repeat) save.click();
  };
  const pair = el('div','pair');
  pair.append(button('恢复默认','secondary',()=>submit(undefined)),save);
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
  const title = reset ? '重置全部数据' : '清空拥有记录';
  const {content,close} = modal(title,'SYS-05',true);
  const confirm = button('确认' + title,'danger',() => {
    if (input.value === '清空' && commit()) {
      close();
      toast('OK // ' + (reset ? '已重置全部数据' : '已清空拥有记录'));
    }
  });
  confirm.disabled = true;
  const input = el('input','field');
  input.autocomplete = 'off';
  input.oninput = () => confirm.disabled = input.value !== '清空';
  const label = el('label','form-label','输入“清空”二字以确认');
  label.append(input);
  content.append(el('p','caution','此操作无法撤销，建议先导出备份。'),
    el('p','',reset ? '拥有记录、旧物品标记、自定义名、植入物修改和设置都会被清空。' : '仅清空拥有记录。旧物品标记、自定义名、植入物修改和设置将保留。'),
    button('先导出','secondary',exportFile),label,confirm);
  input.focus();
}

const percent=value=>Number.isFinite(value)?(value*100).toFixed(1)+'%':'—';
const date=value=>value?new Date(value).toLocaleString('zh-CN'):'—';

export function modelPanel(root,provider=model) {
  const title=el('h3','subhead','识别模型');
  const version=el('p','signal'),metrics=el('p','mono'),updated=el('p','muted');
  const info=el('p','muted');
  info.setAttribute('role','status');
  const check=button('检查更新','secondary',()=>provider.check());
  root.append(title,version,updated,metrics,info,check);
  const unsubscribe=provider.subscribe(state=>{
    const offline=state.mode==='static';
    version.textContent=state.version?'模型 '+state.version:offline?'静态模式 · 图标比对':state.checking?'模型加载中':'模型不可用';
    metrics.textContent='Top 1 '+percent(state.metrics?.top1)+' · Top 3 '+percent(state.metrics?.top3);
    updated.textContent='模型更新时间 · '+date(state.createdAt);
    metrics.hidden=updated.hidden=!state.version;
    info.textContent=state.reason || (state.checkedAt?'上次检查 · '+date(state.checkedAt):'');
    info.className=state.reason?'caution':'muted';
    check.disabled=state.checking || offline;
    check.textContent=state.checking?'正在检查…':'检查更新';
    check.hidden=offline;
  });
  root.closest('dialog')?.addEventListener('close',unsubscribe,{once:true});
  return unsubscribe;
}

export function iconPanel(root,offline) {
  const status=el('p','signal');
  const fill=button('立即补全','secondary',()=>offline.complete());
  root.append(el('h3','subhead','离线图标'),status,fill);
  const stop=offline.subscribe(({available,count,total,manual,saveData})=>{
    status.textContent=available?'已缓存 '+count+' / '+total+(saveData?' · 省流量模式':''):'离线缓存暂不可用';
    fill.textContent=manual?'正在补全…':'立即补全';
    fill.disabled=!available || saveData || manual || count===total;
  });
  root.closest('dialog')?.addEventListener('close',stop,{once:true});
  return stop;
}

export function settingsPanel(data,lookup,defaultIds,getState,update,commit,account,offline,openReview) {
  const sheet = modal('设置','SYS-02');
  const root = sheet.content;
  account?.settings?.(root);
  modelPanel(root);
  if(offline) iconPanel(root,offline);
  const privacy=el('p','muted');
  const stop=account?.watchPrivacy?.(text=>{privacy.textContent=text;});
  if (stop) root.closest('dialog').addEventListener('close',stop,{once:true});
  const exportFile = () => download(getState(),data.version);
  const theme = el('select');
  for (const [value,label] of Object.entries({system:'跟随系统',dark:'深色',light:'浅色'})) {
    theme.append(new Option(label,value));
  }
  theme.onchange = () => { update('theme',theme.value); sync(); };
  const row = el('label','setting','主题');
  row.append(theme);
  root.append(row);
  const switches = {};
  for (const [key,label] of Object.entries({ autofocus:'打开时自动聚焦搜索框',vibrate:'振动反馈',
    showLegacy:'显示旧物品',showUnavailable:'显示无方案和暂不可获取的物品',
    showGone:'显示游戏中不存在的物品',searchAtBottom:'搜索框置底' })) {
    const control = button(label,'setting',() => { update(key,!getState().settings[key]); sync(); });
    control.setAttribute('role','switch');
    control.append(span('switch'));
    switches[key] = control;
    root.append(control);
  }
  if (openReview) root.append(button('校对清单','secondary',openReview));
  const unknown = el('p','caution');
  function sync() {
    const state = getState();
    theme.value = state.settings.theme;
    for (const [key,b] of Object.entries(switches)) b.setAttribute('aria-checked',String(state.settings[key]));
    const count = unknownCount(state,lookup);
    unknown.hidden = !count;
    unknown.textContent = '有 ' + count + ' 条记录对应的物品已不在数据中';
  }
  sync();
  const writable=()=>{
    if(!account?.readOnly?.()) return true;
    toast('当前为只读模式',null,'',true);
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
      const {content,close} = modal('导入记录','SYS-04');
      function apply(mode) {
        const current = getState();
        const {next,added,overwritten} = applyImport(current,incoming,mode,lookup);
        if (replace(next,current)) {
          close();
          toast('OK // 新增 ' + added + ' 条，覆盖 ' + overwritten + ' 条');
        }
      }
      const choices = el('div','pair');
      choices.append(button('合并','primary',()=>apply('merge')),button('替换','secondary',()=>apply('replace')));
      content.append(el('p','',selected.name + ' · 已拥有 ' + Object.keys(incoming.owned).length + ' 条'),
        el('p','','合并会保留本机设置。同一物品的名称、校对标记、拥有时间和植入物修改如有冲突，以导入字段为准。'),
        el('p','','替换会覆盖当前清单和设置。导入前自动备份，保留最近 3 份。'),choices);
    } catch (error) { toast('导入失败 · ' + error.message,null,'',true); }
  };
  const pair = el('div','pair');
  pair.append(button('导出 JSON','secondary',exportFile),button('导入 JSON','secondary',()=>file.click()));
  function storageButton(label,count,clear) {
    const total=span('mono muted','…');
    const refresh=async()=>{
      try { total.textContent=(await count())+' 条'; }
      catch { total.textContent='不可用'; }
    };
    const control=button('清除'+label,'secondary',async()=>{
      if(!writable()) return;
      try { await clear(); await refresh();toast('已清除本机'+label); }
      catch { toast('无法访问本机'+label,null,'',true); }
    });
    control.append(total);
    refresh();
    return control;
  }
  root.append(el('h3','subhead','本地数据'),privacy,unknown,pair,file,
    storageButton('识别模板',countTemplates,clearTemplates),
    storageButton('训练样本',countSamples,clearSamples),
    button('清空拥有记录','danger',()=>confirmClear(false,exportFile,()=>replace({...getState(),owned:{}}))),
    button('重置全部数据','danger',()=>confirmClear(true,exportFile,()=>replace(defaults(),null,true))),
    el('h3','subhead','关于 SCHEMA//INDEX'),
    el('p','mono',data.version + ' · ' + data.count + ' 条'),
    el('p','muted','数据来源包括 Fandom Marathon Wiki、marathon.uesc.top、MarathonDB、Bungie 官方公告。'),
    el('p','muted','物品图标来自 Marathon Fandom Wiki 社区'),
    el('p','muted','非官方粉丝工具，与 Bungie 无关联。Marathon 是 Bungie, Inc. 的商标。'));
}
