import { isDefault, implantStats, maxImplantStats } from './config.js';

export const key = 'schema-index:v1';
export const defaults = () => ({
  schemaVersion: 1, owned: {}, legacy: {}, gone: {}, unobtainable: {}, names: {}, implants: {},
  settings: { theme: 'system', autofocus: true, vibrate: true, showLegacy: false, searchAtBottom: false,
    showOwnedCells: false, showUnavailable: false, showGone: false, view: 'list' }
});
export const collectionFields = ['owned', 'legacy', 'names', 'implants', 'gone', 'unobtainable'];
const maps = collectionFields;
const record = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const statKeys = Object.keys(implantStats);

export function validateImplant(value) {
  if (!record(value) || Object.keys(value).some(k=>k!=='stats' && k!=='eff_zh')) throw Error('植入物记录格式错误');
  if (Object.hasOwn(value,'eff_zh') && typeof value.eff_zh !== 'string') throw Error('中文效果应为文本');
  if (!Object.hasOwn(value,'stats')) return;
  if (!Array.isArray(value.stats) || value.stats.length > maxImplantStats) throw Error('属性应为最多 6 行的列表');
  const seen = new Set();
  for (const pair of value.stats) {
    if (!Array.isArray(pair) || pair.length !== 2 || !statKeys.includes(pair[0])) throw Error('请选择有效的属性');
    const [key,amount] = pair;
    if (seen.has(key)) throw Error('不能重复选择属性');
    if (!Number.isInteger(amount) || Math.abs(amount)>100) throw Error('属性增量必须是 -100 到 100 的整数');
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
  if (data?.schemaVersion !== 1) throw Error('不支持的 schemaVersion，需为 1');
  return data;
}

export function validate(input, defaultIds) {
  const data = migrate(input);
  const result = defaults();
  for (const field of maps) {
    if (['implants','gone','unobtainable'].includes(field) && !Object.hasOwn(data,field)) continue;
    if (!record(data[field])) throw Error(field + ' 应为对象');
    const map = { ...data[field] };
    if (field === 'owned' && defaultIds) {
      for (const id of defaultIds) delete map[id];
    }
    for (const [id, value] of Object.entries(map)) {
      if (!id.trim() || Object.hasOwn(Object.prototype, id)) throw Error(field + ' 含无效 id');
      if (field === 'owned' && !(Number.isSafeInteger(value) && value >= 0)) throw Error('owned 应为毫秒时间戳');
      if (['legacy','gone','unobtainable'].includes(field) && typeof value !== 'boolean') throw Error(field+' 标记应为布尔值');
      if (field === 'names' && (typeof value !== 'string' || !value.trim())) throw Error('names 应为非空文本');
      if (field === 'implants') validateImplant(value);
    }
    result[field] = map;
  }
  if (!record(data.settings)) throw Error('缺少 settings 对象');
  for (const field of Object.keys(result.settings)) {
    const value = data.settings[field];
    if (['view','showOwnedCells','showUnavailable','showGone'].includes(field) && value === undefined) continue;
    const allowed = { theme: ['system','dark','light'], view: ['list','grid'] }[field];
    if (allowed ? !allowed.includes(value) : typeof value !== 'boolean') throw Error('设置值无效：' + field);
    result.settings[field] = value;
  }
  for (const field of ['exportedAt','dataVersion']) {
    if (Object.hasOwn(data, field) && typeof data[field] !== 'string') throw Error(field + ' 应为文本');
  }
  return result;
}

export function parseState(raw, defaultIds) {
  let data;
  try { data = JSON.parse(raw); } catch { throw Error('JSON 格式错误'); }
  return validate(data, defaultIds);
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
export const isGone = (state,item) => state.gone?.[item.id] ?? item.gone ?? false;
export const isUnobtainable = (state,item) => item.sch === 'schema' && !!state?.unobtainable?.[item.id];
export const reviewField = item => item.sch === 'schema' ? 'unobtainable' : 'gone';
export const reviewMarked = (state,item) => item.sch === 'schema' ? isUnobtainable(state,item) : isGone(state,item);
export const manualReview = (state,item) => reviewMarked(state,item) !== !!item[reviewField(item)];
export function setReview(state,item,value) {
  if (!item.sch) return state;
  const field = reviewField(item);
  return change(state,field,item.id,value === !!item[field] ? undefined : value);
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
  if (!lookup) return state;
  let next = state;
  for (const field of ['names','legacy','gone','unobtainable']) {
    for (const [id,value] of Object.entries(state[field])) {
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
  const incoming = validate(input);
  const combined = mode === 'replace' ? incoming : { ...current };
  if (mode === 'merge') {
    for (const field of maps) combined[field] = { ...current[field], ...incoming[field] };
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
  try { return { state: parseState(raw, defaultIds) }; }
  catch { return { state: defaults(), backup: key + ':corrupt-' + now }; }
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
      return { state, warning: '记录损坏，已备份原文并用空记录启动' };
    }
    if (state !== result.state && !save(state,null,getStorage)) {
      return { state, warning: '已清理冗余记录，但无法保存到本地' };
    }
    return { state };
  } catch {
    return { state, blocked: true, warning: '无法读取或备份本地记录，无法保存' };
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
      storage.setItem(prefix + Math.max(Date.now(), latest + 1), JSON.stringify(beforeImport));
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
