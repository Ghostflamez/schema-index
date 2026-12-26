import { t, msg, english, localizeStatus } from '../i18n.js';
import { groupTitle, implantStats, maxImplantStats, rarities, subcategories, subcategoryKey } from '../config.js';
import { live, chineseEffect, originalLabel, button, categoryIcon, el, modal, span } from './common.js';
import { validateImplant } from '../store.js';

const statKeys = Object.keys(implantStats);
const keywords = new RegExp('(' + statKeys.map(key=>t('implantStats.'+key,undefined,'zh')).join('|') + ')','g');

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
  band.append(icon,span('',t('implant.title',{rar:rarities[item.rar],part:english()?groupTitle('implant',subcategoryKey(item)):part})));
  if (custom) band.append(span('implant-custom',t('common.custom')));
  const body = el('div','implant-body');
  body.append(el('h3','implant-title',name));
  if (english() && item.eff_en) body.append(el('p','implant-effect',item.eff_en));
  if (effect && !english()) {
    const text = el('p','implant-effect');
    effect.split(keywords).forEach((part,i)=>{
      if (part) text.append(span(i%2 ? 'implant-keyword' : '',part));
    });
    body.append(text);
  }
  if (stats.length) body.append(...stats.map(statRow));
  else body.append(el('p','implant-empty',t('implant.empty')));
  if (item.stats_verify && !custom) {
    body.append(el('p','implant-verify',t('implant.verify')));
  }
  card.append(band,body);
  const edit = button(stats.length ? msg('implant.edit') : msg('implant.add'),'secondary implant-edit',
    e=>actions.editImplant(item,e.currentTarget),'edit');
  edit.dataset.action = 'implant';
  info.append(card,edit);
  if (english() && effect) info.append(chineseEffect(effect));
  if (!english() && item.eff_en) {
    const english = el('p','muted effect',item.eff_en);
    english.lang = 'en';
    info.append(english);
  }
}

export function editImplant(item,state,trigger,commit) {
  const {custom,stats,effect} = values(item,state);
  const {content,close} = modal(stats.length ? msg('implant.edit') : msg('implant.add'),'SYS-06',false,trigger);
  const list = el('div','implant-fields');
  const rows = [];
  const error = el('p','caution');
  live(error,()=>error.textContent=localizeStatus(error.textContent));
  error.setAttribute('role','alert');
  error.hidden = true;
  const add = button(msg('implant.row'),'secondary',()=>{
    if (rows.length >= maxImplantStats) return;
    const key = statKeys.find(k=>!rows.some(r=>r.select.value===k));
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
    live(select,()=>select.setAttribute('aria-label',t('implant.stats')));
    for (const value of statKeys) {
      const option = el('option','',()=>implantStats[value]);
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
    live(input,()=>input.placeholder = t('implant.change'));
    input.value = String(amount);
    live(input,()=>input.setAttribute('aria-label',t('implant.delta')));
    const row = {select,input};
    const remove = button(msg('implant.delete'),'ghost',()=>{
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
  const label = el('label','form-label',msg('implant.effect'));
  const textarea = el('textarea','field');
  textarea.rows = 4;
  textarea.value = effect;
  label.append(originalLabel(),textarea);
  const save = button(msg('common.save'),'primary',()=>{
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
  controls.append(button(msg('common.cancel'),'secondary',close),save);
  content.append(el('p','muted',msg('implant.help')),list,add,label);
  if (custom) content.append(button(msg('common.default'),'secondary',()=>{ if (commit(undefined)) close(); }));
  content.append(error,controls);
  (rows[0]?.select ?? add).focus();
}
