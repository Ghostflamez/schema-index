import { isDefault } from './config.js';

export const key = 'schema-index:v1';
export const defaults = () => ({
  schemaVersion: 1, owned: {}, legacy: {}, names: {},
  settings: { theme: 'system', autofocus: true, vibrate: true, showLegacy: false, searchAtBottom: false, view: 'list' }
});
const maps = ['owned', 'legacy', 'names'];
const record = v => v !== null && typeof v === 'object' && !Array.isArray(v);

export function migrate(data) {
  if (data?.schemaVersion !== 1) throw Error('不支持的 schemaVersion，需为 1');
  return data;
}

export function validate(input, defaultIds) {
  const data = migrate(input);
  const result = defaults();
  for (const field of maps) {
    if (!record(data[field])) throw Error(field + ' 应为对象');
    const map = { ...data[field] };
    if (field === 'owned' && defaultIds) {
      for (const id of defaultIds) delete map[id];
    }
    for (const [id, value] of Object.entries(map)) {
      if (!id.trim() || Object.hasOwn(Object.prototype, id)) throw Error(field + ' 含无效 id');
      if (field === 'owned' && !(Number.isSafeInteger(value) && value >= 0)) throw Error('owned 应为毫秒时间戳');
      if (field === 'legacy' && typeof value !== 'boolean') throw Error('legacy 标记应为布尔值');
      if (field === 'names' && (typeof value !== 'string' || !value.trim())) throw Error('names 应为非空文本');
    }
    result[field] = map;
  }
  if (!record(data.settings)) throw Error('缺少 settings 对象');
  for (const field of Object.keys(result.settings)) {
    const value = data.settings[field];
    if (field === 'view' && value === undefined) continue;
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

// 只清理已知物品的冗余覆盖。没有变更时保留原引用，避免每次启动都写入存储。
export function normalizeState(state, lookup) {
  if (!lookup) return state;
  let next = state;
  for (const field of ['names','legacy']) {
    for (const [id,value] of Object.entries(state[field])) {
      const item = lookup.get(id);
      if (!item) continue;
      const base = field === 'names' ? item.zh : (item.legacy ?? false);
      if (value !== base) continue;
      if (next[field] === state[field]) next = { ...next, [field]: { ...state[field] } };
      delete next[field][id];
    }
  }
  return next;
}

export function applyImport(current, input, mode, lookup) {
  const incoming = validate(input);
  const combined = mode === 'replace' ? incoming : { ...current };
  if (mode === 'merge') {
    for (const field of maps) combined[field] = { ...current[field], ...incoming[field] };
  }
  // 导入的默认值也应覆盖本机旧值，故先合并再清理。
  const next = normalizeState(combined,lookup);
  const added = new Set(), overwritten = new Set();
  for (const field of maps) {
    for (const id of Object.keys(incoming[field])) {
      if (current[field][id] === next[field][id]) continue;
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
    storage.setItem(key, JSON.stringify(next));
    return true;
  } catch { return false; }
}
