import {t} from './i18n.js';
import { isDefault, implantStats, maxImplantStats } from './config.js';

export const key = 'schema-index:v1';
export const defaults = () => ({
  schemaVersion: 1, owned: {}, legacy: {}, gone: {}, hasSchema: {}, unobtainable: {}, names: {}, implants: {},
  settings: { lang: 'auto', reduceMotion: 'system', theme: 'system', autofocus: true, vibrate: true, showLegacy: false, searchAtBottom: false,
    showOwnedCells: false, showUnavailable: false, showGone: false, view: 'list' }
});
const reviewFields = ['gone','hasSchema','unobtainable'];
export const collectionFields = ['owned', 'legacy', 'names', 'implants', ...reviewFields];
const maps = collectionFields;
const record = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const statKeys = Object.keys(implantStats);

export function validateImplant(value) {
  if (!record(value) || Object.keys(value).some(k=>k!=='stats' && k!=='eff_zh')) throw Error(t('store.implant'));
  if (Object.hasOwn(value,'eff_zh') && typeof value.eff_zh !== 'string') throw Error(t('store.effect'));
  if (!Object.hasOwn(value,'stats')) return;
  if (!Array.isArray(value.stats) || value.stats.length > maxImplantStats) throw Error(t('store.rows'));
  const seen = new Set();
  for (const pair of value.stats) {
    if (!Array.isArray(pair) || pair.length !== 2 || !statKeys.includes(pair[0])) throw Error(t('store.stat'));
    const [key,amount] = pair;
    if (seen.has(key)) throw Error(t('store.duplicate'));
    if (!Number.isInteger(amount) || Math.abs(amount)>100) throw Error(t('store.amount'));
    seen.add(key);
  }
}

const sortedStats = stats => [...stats].sort(([a],[b])=>statKeys.indexOf(a)-statKeys.indexOf(b));
const sameValue = (a,b) => a===b || JSON.stringify(a)===JSON.stringify(b);

// 空数组和空文字可以显式清空默认内容。缺少字段时继续跟随数据更新。
function implantPatch(item,value) {
  if (item?.cat !== 'implant' || !value) return undefined;
  const patch = {};
  if (value.stats) {
    const stats = sortedStats(value.stats);
    if (!sameValue(stats,sortedStats(item.stats ?? []))) patch.stats = stats;
  }
  if (value.eff_zh !== undefined && value.eff_zh !== (item.eff_zh ?? '')) patch.eff_zh = value.eff_zh;
  return Object.keys(patch).length ? patch : undefined;
}

export function setImplant(state,item,value) {
  if (item.cat !== 'implant') return state;
  if (value !== undefined) validateImplant(value);
  return change(state,'implants',item.id,implantPatch(item,value));
}

export function migrate(data) {
  if (data?.schemaVersion !== 1) throw Error(t('store.version'));
  return data;
}

export function validate(input, defaultIds, {keepRemovals=false}={}) {
  const data = migrate(input);
  const result = defaults();
  for (const field of maps) {
    if ((field==='implants' || reviewFields.includes(field)) && !Object.hasOwn(data,field)) continue;
    if (!record(data[field])) throw Error(field + t('store.object'));
    const map = { ...data[field] };
    if ((field === 'owned' || field === 'hasSchema') && defaultIds) {
      for (const id of defaultIds) delete map[id];
    }
    for (const [id, value] of Object.entries(map)) {
      if (!id.trim() || Object.hasOwn(Object.prototype, id)) throw Error(field + t('store.id'));
      if (field === 'owned' && !(Number.isSafeInteger(value) && value >= 0)) throw Error(t('store.timestamp'));
      if ((field==='legacy' || reviewFields.includes(field)) && typeof value !== 'boolean') throw Error(field+t('store.boolean'));
      if (field==='hasSchema' && !value && !keepRemovals) delete map[id];
      if (field === 'names' && (typeof value !== 'string' || !value.trim())) throw Error(t('store.names'));
      if (field === 'implants') validateImplant(value);
    }
    result[field] = map;
  }
  if (!record(data.settings)) throw Error(t('store.settings'));
  for (const field of Object.keys(result.settings)) {
    const value = data.settings[field];
    if (['lang','reduceMotion','view','showOwnedCells','showUnavailable','showGone'].includes(field) && value === undefined) continue;
    const allowed = { lang: ['auto','zh','en'], reduceMotion:['system','always'], theme: ['system','dark','light'], view: ['list','grid'] }[field];
    if (allowed ? !allowed.includes(value) : typeof value !== 'boolean') throw Error(t('store.value') + field);
    result.settings[field] = value;
  }
  for (const field of ['exportedAt','dataVersion']) {
    if (Object.hasOwn(data, field) && typeof data[field] !== 'string') throw Error(field + t('store.text'));
  }
  return result;
}

export function parseState(raw, defaultIds, options) {
  let data;
  try { data = JSON.parse(raw); } catch { throw Error(t('store.json')); }
  return validate(data, defaultIds, options);
}

export function change(state, field, id, value) {
  const next = { ...state, [field]: { ...state[field] } };
  if (value === undefined) delete next[field][id];
  else next[field][id] = value;
  return next;
}
export function setOwned(state, item, timestamp) {
  return isDefault(item) ? state : change(state, 'owned', item.id, timestamp);
}

export const isLegacy = (state,item) => state.legacy[item.id] ?? item.legacy ?? false;
export const canAddSchema = item => !!item.sch && item.sch !== 'schema' && !isDefault(item);
export const manualSchema = (state,item) => canAddSchema(item) && state?.hasSchema?.[item.id] === true;
export const hasSchema = (state,item) => item.sch === 'schema' || manualSchema(state,item);
export const isGone = (state,item) => !manualSchema(state,item) && (state.gone?.[item.id] ?? item.gone ?? false);
export const isUnobtainable = (state,item) => hasSchema(state,item) && !!state?.unobtainable?.[item.id];
export const manualReview = (state,item) => manualSchema(state,item) || isUnobtainable(state,item) ||
  (canAddSchema(item) && isGone(state,item) !== !!item.gone);

// 只替换这件物品的校对字段。一次保存、撤销和同步都看到完整的变更。
export function restoreReview(state,item,source) {
  for (const field of reviewFields) {
    const value=source?.[field]?.[item.id];
    if (state[field][item.id] !== value) state=change(state,field,item.id,value);
  }
  return state;
}

export function setReview(state,item,value,field=hasSchema(state,item)?'unobtainable':'gone') {
  if (!item.sch || isDefault(item)) return state;
  const {id}=item;
  if (field==='reset') return restoreReview(state,item);
  if (field==='unobtainable') {
    return hasSchema(state,item) ? change(state,field,id,value || undefined) : state;
  }
  if (!canAddSchema(item)) return state;
  if (field==='hasSchema') {
    if (value===manualSchema(state,item)) return state;
    state=change(state,'hasSchema',id,value || undefined);
    state=change(state,'unobtainable',id,undefined);
    return value ? change(state,'gone',id,item.gone ? false : undefined) : state;
  }
  if (field!=='gone') return state;
  if (value) state=restoreReview(state,item);
  return change(state,'gone',id,value===!!item.gone ? undefined : value);
}

export function setLegacy(state,item,value) {
  const local = value === (item.legacy ?? false) ? undefined : value;
  return change(state,'legacy',item.id,local);
}

export function setGroupName(state,members,value) {
  const names = { ...state.names };
  for (const {id,zh} of members) {
    if (value === undefined || value === zh) delete names[id];
    else names[id] = value;
  }
  return { ...state, names };
}

export function enterTarget(items, state) {
  if (items.length !== 1) return null;
  const [item] = items;
  return isDefault(item) || Object.hasOwn(state.owned, item.id) ? null : item;
}

export function unknownCount(state, ids) {
  const keys = new Set(maps.flatMap(field => Object.keys(state[field])));
  return [...keys].filter(id => !ids.has(id)).length;
}

// 没有变更时保留原引用，避免每次启动都写入存储。
export function normalizeState(state, lookup) {
  let next = state;
  for (const [id,value] of Object.entries(state.hasSchema)) {
    const item=lookup?.get(id);
    if (!value || (item && !canAddSchema(item))) {
      if (next.hasSchema===state.hasSchema) next={...next,hasSchema:{...state.hasSchema}};
      delete next.hasSchema[id];
    } else if (item && (item.gone ? state.gone[id]!==false : state.gone[id]===true)) {
      if (next.gone===state.gone) next={...next,gone:{...state.gone}};
      if (item.gone) next.gone[id]=false;
      else delete next.gone[id];
    }
  }
  if (!lookup) return next;
  for (const field of ['names','legacy','gone','unobtainable']) {
    for (const [id,value] of Object.entries(next[field])) {
      const item = lookup.get(id);
      if (!item) continue;
      const base = field === 'names' ? item.zh : (item[field] ?? false);
      if (value !== base) continue;
      if (next[field] === state[field]) next = { ...next, [field]: { ...state[field] } };
      delete next[field][id];
    }
  }
  for (const [id,value] of Object.entries(state.implants)) {
    const patch = implantPatch(lookup.get(id),value);
    if (sameValue(patch,value)) continue;
    if (next.implants === state.implants) next = { ...next, implants:{...state.implants} };
    if (patch) next.implants[id] = patch;
    else delete next.implants[id];
  }
  return next;
}

export function applyImport(current, input, mode, lookup) {
  const incoming = validate(input,undefined,{keepRemovals:true});
  const combined = mode === 'replace' ? incoming : { ...current };
  if (mode === 'merge') {
    for (const field of maps) combined[field] = { ...current[field], ...incoming[field] };
    // 合并时先处理导入的取消操作，再清理与目录相同的默认值。
    for (const id of Object.keys(current.hasSchema)) {
      if (incoming.hasSchema[id]===false || (incoming.gone[id] && !incoming.hasSchema[id])) {
        delete combined.hasSchema[id];
        delete combined.unobtainable[id];
      }
    }
    // 同一 ID 的属性与效果独立合并，冲突字段以导入为准。
    for (const [id,patch] of Object.entries(incoming.implants)) {
      combined.implants[id] = { ...current.implants[id], ...patch };
    }
  }
  // 导入的默认值也应覆盖本机旧值，故先合并再清理。
  const next = normalizeState(combined,lookup);
  const added = new Set(), overwritten = new Set();
  for (const field of maps) {
    for (const id of Object.keys(incoming[field])) {
      if (sameValue(current[field][id],next[field][id])) continue;
      if (!Object.hasOwn(current[field], id)) added.add(id);
      else overwritten.add(id);
    }
  }
  return { next, added: added.size, overwritten: overwritten.size };
}

export function makeExport(state, dataVersion, now = new Date()) {
  const parts = [now.getFullYear(), now.getMonth()+1, now.getDate(), now.getHours(), now.getMinutes()]
    .map(v => String(v).padStart(2,'0'));
  return {
    filename: 'schema-index-' + parts.slice(0,3).join('') + '-' + parts.slice(3).join('') + '.json',
    json: JSON.stringify({ ...state, exportedAt: now.toISOString(), dataVersion }, null, 2)
  };
}

export function recover(raw, now = Date.now(), defaultIds) {
  if (raw === null) return { state: defaults() };
  try { return { state: parseState(raw, defaultIds,{keepRemovals:true}) }; }
  catch { return { state: defaults(), backup: key + ':corrupt-' + now }; }
}

const hasRecords = state => maps.some(field => Object.keys(state[field]).length > 0);
const checkedKey = key + ':checked-corrupt';

function restoreMisclassified(storage, current, raw, defaultIds, lookup) {
  const prefix = key + ':corrupt-';
  const checked = Number(storage.getItem(checkedKey)) || 0;
  const copies = [];
  for (let i = 0; i < storage.length; i++) {
    const name = storage.key(i);
    if (!name?.startsWith(prefix)) continue;
    const suffix = name.slice(prefix.length);
    if (/^\d+$/.test(suffix) && Number.isSafeInteger(+suffix) && +suffix > checked)
      copies.push({name, time:+suffix});
  }
  if (!copies.length) return;
  copies.sort((a,b) => b.time - a.time);
  // Never replay old backups after an intentional clear, replacement or logout.
  // Keep the original bytes available for manual recovery.
  function markChecked() {
    try { storage.setItem(checkedKey,String(copies[0].time)); }
    catch { /* A full store must not hide a successfully saved collection. */ }
  }
  if (hasRecords(current)) return markChecked();
  for (const {name} of copies) {
    const candidate = storage.getItem(name);
    let parsed;
    try { parsed = parseState(candidate,defaultIds,{keepRemovals:true}); }
    catch { continue; }
    const state = normalizeState(parsed,lookup);
    if (!hasRecords(state)) continue;
    if (!save(state,raw ?? JSON.stringify(current),()=>storage))
      return {state,blocked:true,warning:t('store.restoreFailed')};
    markChecked();
    return {state,warning:t('store.restored')};
  }
}

export function load(getStorage = () => localStorage, defaultIds, lookup) {
  let state = defaults();
  try {
    const storage = getStorage();
    const raw = storage.getItem(key);
    const result = recover(raw, Date.now(), defaultIds);
    state = normalizeState(result.state,lookup);
    if (result.backup) {
      storage.setItem(result.backup, raw);
      storage.setItem(key, JSON.stringify(state));
      return { state, warning: t('store.corrupt') };
    }
    const restored = restoreMisclassified(storage,result.state,raw,defaultIds,lookup);
    if (restored) return restored;
    if (state !== result.state && !save(state,null,getStorage)) {
      return { state, warning: t('store.save') };
    }
    return { state };
  } catch {
    return { state, blocked: true, warning: t('store.read') };
  }
}

export function save(next, beforeImport, getStorage = () => localStorage) {
  try {
    const storage = getStorage();
    if (beforeImport) {
      const prefix = key + ':backup-';
      const copies = [];
      for (let i = 0; i < storage.length; i++) {
        const name = storage.key(i);
        if (name?.startsWith(prefix)) copies.push(name);
      }
      copies.sort();
      const latest = Number(copies.at(-1)?.slice(prefix.length)) || 0;
      const snapshot = typeof beforeImport === 'string' ? beforeImport : JSON.stringify(beforeImport);
      storage.setItem(prefix + Math.max(Date.now(), latest + 1), snapshot);
      for (const name of copies.slice(0,-2)) storage.removeItem(name);
    }
    const previous=storage.getItem(key);
    storage.setItem(key, JSON.stringify(next));
    // Preserve per-key edit times, including deletions, for offline origin moves.
    try {
      const before=previous?JSON.parse(previous):defaults();
      const edits=JSON.parse(storage.getItem('schema-index:edits')||'{}');
      let changed=false;
      for(const path of maps) {
        for(const id of new Set([...Object.keys(before[path]||{}),...Object.keys(next[path])])) {
          if(sameValue(before[path]?.[id],next[path][id])) continue;
          (edits[path]??={})[id]=Date.now();
          changed=true;
        }
      }
      if(changed) storage.setItem('schema-index:edits',JSON.stringify(edits));
    } catch { /* The collection itself has already been persisted. */ }
    return true;
  } catch { return false; }
}
