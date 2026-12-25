import { categories, categoryAliases, groups, isDefault } from './config.js';
import { isLegacy } from './store.js';

export const normalize = text => text.toLowerCase().replace(/[\s·'’\-]/gu, '');
const categoryTerms = new Map();
for (const [cat,label] of Object.entries(categories)) {
  for (const term of [label,...(categoryAliases[cat] ?? [])]) categoryTerms.set(normalize(term),cat);
}
export const defaultFilters = () => ({ status: 'all', cat: [], rar: [], tier: [] });
export const hasFilters = filters => filters.status !== 'all' || Object.keys(groups).some(key => filters[key].length > 0);
export function readFilters(raw) {
  const clean = defaultFilters();
  if (['all','owned','missing'].includes(raw?.status)) clean.status = raw.status;
  for (const [key, labels] of Object.entries(groups)) {
    clean[key] = Object.keys(labels).filter(v => Array.isArray(raw?.[key]) && raw[key].includes(v));
  }
  return clean;
}

export function indexItems(items) {
  const order = Object.keys(categories);
  return items.map(item => ({
    item, categoryOrder: order.indexOf(item.cat),
    fields: [item.zh, item.en, item.py, item.pyi].map(normalize),
    starts: item.en.split(/[\s·'’\-]+/u).map(normalize)
  }));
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

export function search(index, text, state, filters = defaultFilters(), reveal = false) {
  const query = normalize(text);
  const category = categoryTerms.get(query);
  const words = text.split(/\s+/u).map(normalize).filter(Boolean);
  const [, prefix, digits] = query.match(/^(sch|def)?(\d+)$/) || [];
  const number = Number(digits);
  const active = Object.keys(groups).filter(key => filters[key].length);
  const matches = [];
  let hidden = 0;
  for (const entry of index) {
    const { item } = entry;
    const { id } = item;
    if (filters.status !== 'all' && (isDefault(item) || Object.hasOwn(state.owned, id) !== (filters.status === 'owned'))) continue;
    if (active.some(key => !filters[key].includes(item[key]))) continue;
    let rank = query ? score(entry, state.names[id], query, words, number, prefix) : 0;
    if (rank < 0 && category && item.cat === category) rank = 4;
    if (rank < 0) continue;
    if (isLegacy(state,item) && !state.settings.showLegacy && !(query && reveal)) {
      if (query) hidden++;
    } else matches.push({ item, rank, categoryOrder: entry.categoryOrder });
  }
  matches.sort((a,b) => a.rank - b.rank || a.categoryOrder - b.categoryOrder
    || isDefault(a.item) - isDefault(b.item) || a.item.no - b.item.no);
  return { items: matches.map(m => m.item), hidden };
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

export function statistics(items, state) {
  const pair = () => ({ owned: 0, total: 0 });
  const result = { all: pair() };
  for (const [key, labels] of Object.entries(groups)) {
    result[key] = Object.fromEntries(Object.keys(labels).map(v => [v, pair()]));
  }
  for (const item of items) {
    if (isDefault(item) || isLegacy(state,item)) continue;
    for (const bucket of [result.all, result.cat[item.cat], result.rar[item.rar], result.tier[item.tier]]) {
      bucket.total++;
      if (Object.hasOwn(state.owned, item.id)) bucket.owned++;
    }
  }
  return result;
}
