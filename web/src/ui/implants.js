import { implantStats, maxImplantStats, rarities, subcategories, subcategoryKey } from '../config.js';
import { validateImplant } from '../store.js';
import { button, categoryIcon, el, modal, span } from './common.js';

const labels = Object.entries(implantStats);
const keywords = new RegExp('(' + Object.values(implantStats).join('|') + ')','g');

function values(item,state) {
  const local = state.implants[item.id];
  return {
    custom:!!local,
    stats:local?.stats ?? item.stats ?? [],
    effect:local?.eff_zh ?? item.eff_zh ?? ''
  };
}

function statRow([key,value]) {
  const row = el('div','implant-stat' + (value<0 ? ' negative' : ''));
  const line = el('div','implant-line');
  line.append(el('strong','',implantStats[key]),span('implant-delta',value>0 ? '+'+value : String(value)));
  const track = el('div','implant-track');
  track.setAttribute('aria-hidden','true');
  const fill = span('implant-fill');
  fill.style.width = Math.abs(value) + '%';
  track.append(fill);
  row.append(line,track);
  return row;
}

export function appendImplant(info,item,state,name,actions) {
  const {custom,stats,effect} = values(item,state);
  const card = el('section','implant-card');
  card.style.setProperty('--implant-color','var(--card-' + item.rar.toLowerCase() + ', #a8aca9)');
  const band = el('div','implant-band');
  const icon = span('implant-symbol');
  icon.append(categoryIcon('implant'));
  const part = subcategories.implant[subcategoryKey(item)] ?? '';
  band.append(icon,span('',rarities[item.rar] + part + '植入物'));
  if (custom) band.append(span('implant-custom','自定义'));
  const body = el('div','implant-body');
  body.append(el('h3','implant-title',name));
  if (effect) {
    const text = el('p','implant-effect');
    effect.split(keywords).forEach((part,i)=>{
      if (part) text.append(span(i%2 ? 'implant-keyword' : '',part));
    });
    body.append(text);
  }
  if (stats.length) body.append(...stats.map(statRow));
  else body.append(el('p','implant-empty','暂无属性数据'));
  if (item.stats_verify && !custom) {
    body.append(el('p','implant-verify','数值来自第 2 赛季旧数据（MarathonDB，2026-08），待核对'));
  }
  card.append(band,body);
  const edit = button(stats.length ? '编辑属性' : '添加属性','secondary implant-edit',
    e=>actions.editImplant(item,e.currentTarget),'edit');
  edit.dataset.action = 'implant';
  info.append(card,edit);
  if (item.eff_en) {
    const english = el('p','muted effect',item.eff_en);
    english.lang = 'en';
    info.append(english);
  }
}

export function editImplant(item,state,trigger,commit) {
  const {custom,stats,effect} = values(item,state);
  const {content,close} = modal(stats.length ? '编辑属性' : '添加属性','SYS-06',false,trigger);
  const list = el('div','implant-fields');
  const rows = [];
  const error = el('p','caution');
  error.setAttribute('role','alert');
  error.hidden = true;
  const add = button('添加一行','secondary',()=>{
    if (rows.length >= maxImplantStats) return;
    const key = labels.find(([k])=>!rows.some(r=>r.select.value===k))[0];
    appendRow(key,'');
    sync();
    rows.at(-1).select.focus();
  },'plus');
  function sync() {
    const used = new Set(rows.map(r=>r.select.value));
    for (const {select} of rows) {
      for (const option of select.children) option.disabled = option.value!==select.value && used.has(option.value);
    }
    add.disabled = rows.length >= maxImplantStats;
    error.hidden = true;
  }
  function appendRow(key,amount) {
    const line = el('div','implant-field');
    const select = el('select');
    select.setAttribute('aria-label','属性');
    for (const [value,label] of labels) {
      const option = el('option','',label);
      option.value = value;
      select.append(option);
    }
    select.value = key;
    select.onchange = sync;
    const input = el('input','field');
    input.type = 'number';
    input.min = '-100';
    input.max = '100';
    input.step = '1';
    input.required = true;
    input.placeholder = '增量';
    input.value = String(amount);
    input.setAttribute('aria-label','属性增量');
    const row = {select,input};
    const remove = button('删除','ghost',()=>{
      const index = rows.indexOf(row);
      rows.splice(index,1);
      line.remove();
      sync();
      (rows[index]?.select ?? add).focus();
    });
    rows.push(row);
    line.append(select,input,remove);
    list.append(line);
  }
  for (const [key,amount] of stats) appendRow(key,amount);
  sync();
  const label = el('label','form-label','中文效果');
  const textarea = el('textarea','field');
  textarea.rows = 4;
  textarea.value = effect;
  label.append(textarea);
  const save = button('保存','primary',()=>{
    const patch = {
      stats:rows.map(({select,input})=>[select.value,input.value.trim() ? Number(input.value) : NaN]),
      eff_zh:textarea.value
    };
    try { validateImplant(patch); }
    catch (err) {
      error.textContent = err.message;
      error.hidden = false;
      return;
    }
    if (commit(patch)) close();
  });
  const controls = el('div','pair');
  controls.append(button('取消','secondary',close),save);
  content.append(el('p','muted','仅修改当前稀有度，最多 6 行。增量为 -100 到 100 的整数。'),list,add,label);
  if (custom) content.append(button('恢复默认','secondary',()=>{ if (commit(undefined)) close(); }));
  content.append(error,controls);
  (rows[0]?.select ?? add).focus();
}
