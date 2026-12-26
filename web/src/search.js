import {labels,t} from './i18n.js';
import { groupTitle, shortCategory, categories, categoryAliases, groups, isDefault, rarities, subcategories, subcategoryAliases, subcategoryKey } from './config.js';
import { isLegacy, isGone, isUnobtainable, manualReview, hasSchema } from './store.js';

export const schemaLabels = labels('schema',['schema','none','blocked']);
const filterGroups = {...groups, sch:schemaLabels};
export function schemaGroup(item,state) {
  if (hasSchema(state,item)) return isUnobtainable(state,item) ? 'blocked' : 'schema';
  return item.sch === 'legacy' ? 'blocked' : item.sch;
}
export const unavailable = (item,state) => item.sch != null && schemaGroup(item,state) !== 'schema';
export const countsForProgress = (state,item) => !isDefault(item) && !unavailable(item,state) && !isLegacy(state,item) && !isGone(state,item);

export const normalize = text => text.toLowerCase().replace(/[\s·'’\-]/gu, '');
const categoryTerms = new Map();
for (const cat of Object.keys(categories)) {
  const label=t('categories.'+cat,undefined,'zh');
  for (const term of [label,t('categories.'+cat,undefined,'en'),shortCategory(cat,'en'),...(categoryAliases[cat] ?? [])]) categoryTerms.set(normalize(term),{cat});
  for (const sub of Object.keys(subcategories[cat] ?? {})) {
    const zh=groupTitle(cat,sub,'zh');
    const terms = [sub,zh,groupTitle(cat,sub,'en'),t('sub.'+cat+'.'+sub,undefined,'en'),...(subcategoryAliases[cat]?.[sub] ?? [])];
    if (cat === 'core') terms.push(zh + '外壳');
    for (const term of terms) categoryTerms.set(normalize(term),{cat,sub});
  }
}
export const defaultFilters = () => ({
  status: 'all', cat: [], rar: [], tier: [], sch: [],
  sub: Object.fromEntries(Object.keys(subcategories).map(cat=>[cat,[]]))
});
export const hasFilters = filters => filters.status !== 'all' || Object.keys(filterGroups).some(key => filters[key]?.length > 0);
export function readFilters(raw) {
  const clean = defaultFilters();
  if (['all','owned','missing'].includes(raw?.status)) clean.status = raw.status;
  for (const [key, labels] of Object.entries(filterGroups)) {
    clean[key] = Object.keys(labels).filter(v => Array.isArray(raw?.[key]) && raw[key].includes(v));
  }
  for (const cat of clean.cat) {
    const values = raw.sub?.[cat];
    if (subcategories[cat] && Array.isArray(values)) {
      clean.sub[cat] = Object.keys(subcategories[cat]).filter(key=>values.includes(key));
    }
  }
  return clean;
}

export function toggleFilter(filters,field,value,cat) {
  if (field === 'status') return { ...filters, status:value };
  const selected = field === 'sub' ? filters.sub[cat] : filters[field];
  const next = selected.includes(value) ? selected.filter(v=>v!==value) : [...selected,value];
  if (field === 'sub') {
    if (!filters.cat.includes(cat)) return filters;
    return { ...filters, sub:{ ...filters.sub, [cat]:next } };
  }
  const result = { ...filters, [field]:next };
  if (field === 'cat' && subcategories[value] && !next.includes(value)) {
    result.sub = { ...filters.sub, [value]:[] };
  }
  return result;
}

const alpha = new Intl.Collator('en');
function compareGroup(a,b) {
  return a.categoryOrder - b.categoryOrder || a.subOrder - b.subOrder || isDefault(a.item) - isDefault(b.item);
}

// 补录编号只追加。建立索引时单独排好展示顺序，不改变原目录或识别库。
export function indexItems(items) {
  const order = Object.keys(categories);
  const ranks = Object.keys(rarities);
  const subOrder = Object.fromEntries(Object.entries(subcategories).map(([cat,labels])=>[cat,Object.keys(labels)]));
  return items.map(item => {
    const sub = subcategoryKey(item);
    return {
      item, categoryOrder: order.indexOf(item.cat), sub, subOrder: sub ? subOrder[item.cat].indexOf(sub) : 0,
      subtype: (item.cat==='weapon'||item.cat==='key') && item.sub ? normalize(item.sub) : '',
      rarityOrder: ranks.indexOf(item.rar),
      fields: [item.zh, item.en, item.py, item.pyi].map(normalize),
      starts: item.en.split(/[\s·'’\-]+/u).map(normalize)
    };
  }).sort((a,b) => compareGroup(a,b) || a.rarityOrder - b.rarityOrder ||
    alpha.compare(a.item.en,b.item.en) || alpha.compare(a.item.id,b.item.id) || a.item.no - b.item.no);
}

function score({item, fields, starts}, name, query, words, number, prefix) {
  if (prefix) {
    const series = isDefault(item) ? 'def' : 'sch';
    return prefix === series && number === item.no ? 0 : -1;
  }
  if (!isDefault(item) && number === item.no) return 0;
  const values = name ? [...fields, normalize(name)] : fields;
  if (values.includes(query)) return 0;
  if (values.some(v => v.startsWith(query))) return 1;
  if (starts.some(v => v.startsWith(query))) return 2;
  if (words.length > 1 && words.every(w => starts.some(v => v.startsWith(w)))) return 2;
  if (values.some(v => v.includes(query)) ||
      (words.length > 1 && words.every(w => fields[1].includes(w)))) return 3;
  return -1;
}

// 识别的手动搜索传入 true，继续检索完整目录。列表分别控制两种临时显示。
export function search(index, text, state, filters = defaultFilters(), reveal = false, revealUnavailable = reveal, revealGone = reveal) {
  const query = normalize(text);
  const alias = categoryTerms.get(query);
  const words = text.split(/\s+/u).map(normalize).filter(Boolean);
  const [, prefix, digits] = query.match(/^(sch|def)?(\d+)$/) || [];
  const number = Number(digits);
  const active = Object.keys(groups).filter(key => filters[key].length);
  const matches = [];
  let hidden = 0, hiddenUnavailable = 0, hiddenGone = 0;
  for (const entry of index) {
    const { item } = entry;
    const { id } = item;
    if (filters.status !== 'all' && (isDefault(item) || Object.hasOwn(state.owned, id) !== (filters.status === 'owned'))) continue;
    if (active.some(key => !filters[key].includes(item[key]))) continue;
    if (state.settings.showUnavailable && filters.sch?.length && !filters.sch.includes(schemaGroup(item,state))) continue;
    const selected = filters.sub?.[item.cat];
    if (selected?.length && !selected.includes(entry.sub)) continue;
    let rank = query ? score(entry, state.names[id], query, words, number, prefix) : 0;
    if (rank < 0 && query===entry.subtype) rank=4;
    if (rank < 0 && alias && item.cat === alias.cat && (!alias.sub || alias.sub === entry.sub)) rank = 4;
    if (rank < 0) continue;
    const hideOld = isLegacy(state,item) && !state.settings.showLegacy && !(query && reveal);
    const hideUnavailable = unavailable(item,state) && !state.settings.showUnavailable && !(query && revealUnavailable);
    const hideGone = isGone(state,item) && !state.settings.showGone && !(query && revealGone);
    if (query && hideOld) hidden++;
    if (query && hideUnavailable) hiddenUnavailable++;
    if (query && hideGone) hiddenGone++;
    if (!hideOld && !hideUnavailable && !hideGone) matches.push({ entry, rank });
  }
  // 普通搜索稳定排序，同分沿用索引顺序。编号搜索保留原来的组内编号顺序。
  if (digits) matches.sort((a,b) => a.rank - b.rank || compareGroup(a.entry,b.entry) || a.entry.item.no - b.entry.item.no);
  else if (query) matches.sort((a,b) => a.rank - b.rank);
  return { items: matches.map(m => m.entry.item), hidden, hiddenUnavailable, hiddenGone };
}

// Map normalized matches back to offsets in the original label, keeping punctuation intact.
export function highlights(label, text, english = false) {
  const query = normalize(text);
  if (!query || !label) return [];
  const value = normalize(label);
  const offsets = [];
  for (let i = 0; i < label.length; i++) if (normalize(label[i])) offsets.push(i);
  const terms = english && !value.includes(query) ? text.split(/\s+/).map(normalize).filter(Boolean) : [query];
  if (!terms.every(w => value.includes(w))) return [];
  const ranges = [];
  for (const term of terms) {
    for (let i = value.indexOf(term); i >= 0; i = value.indexOf(term, i + term.length)) {
      ranges.push([offsets[i], offsets[i + term.length - 1] + 1]);
    }
  }
  return ranges.sort((a,b) => a[0] - b[0]);
}

export function reviewGroups(index,entries,state,scope,text) {
  const result={unknown:[],absent:[],present:[],manual:[]};
  const all={...state,settings:{...state.settings,showLegacy:true,showUnavailable:true,showGone:true}};
  for(const item of search(index,text,all).items) {
    const entry=entries[item.id];
    const effectiveScope=hasSchema(state,item)?'schema':'item';
    if (!item.sch || !entry || (scope!=='all' && scope!==effectiveScope)) continue;
    result[manualReview(state,item)?'manual':entry.suggest].push(item);
  }
  return result;
}

export function statistics(items, state) {
  const pair = () => ({ owned: 0, total: 0 });
  const result = { all: pair(), sub:{} };
  for (const [cat,labels] of Object.entries(subcategories)) {
    result.sub[cat] = Object.fromEntries(Object.keys(labels).map(key=>[key,pair()]));
  }
  for (const [key, labels] of Object.entries(groups)) {
    result[key] = Object.fromEntries(Object.keys(labels).map(v => [v, pair()]));
  }
  for (const item of items) {
    if (!countsForProgress(state,item)) continue;
    const buckets = [result.all, result.cat[item.cat], result.rar[item.rar], result.tier[item.tier]];
    const sub = subcategoryKey(item);
    if (sub) buckets.push(result.sub[item.cat][sub]);
    for (const bucket of buckets) {
      bucket.total++;
      if (Object.hasOwn(state.owned, item.id)) bucket.owned++;
    }
  }
  return result;
}
