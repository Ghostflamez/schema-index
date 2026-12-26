import {t} from './i18n.js';
import { isDefault, rarities } from './config.js';

export function buildNameGroups(items) {
  const byName = new Map();
  for (const item of items) {
    if (isDefault(item)) continue;
    const key = item.en.trim();
    if (!byName.has(key)) byName.set(key,[]);
    byName.get(key).push(item);
  }
  const order = Object.keys(rarities);
  const byId = new Map();
  for (const members of byName.values()) {
    if (members.length < 2) continue;
    members.sort((a,b) => order.indexOf(a.rar) - order.indexOf(b.rar));
    for (const member of members) byId.set(member.id,members);
  }
  return byId;
}

export async function loadData() {
  const response = await fetch(new URL('../data/app-data.json', import.meta.url));
  if (!response.ok) throw Error(t('common.fail'));
  const data = await response.json();
  if (!Array.isArray(data.items) || !data.items.length || data.items.length !== data.count) throw Error(t('app.partial'));
  return data;
}
