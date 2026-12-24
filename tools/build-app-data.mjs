import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { categories, rarities, tiers } from '../src/config.js';

const path = file => new URL('../' + file, import.meta.url);
const read = file => JSON.parse(readFileSync(path('data/' + file), 'utf8'));
const pinyin = read('pinyin.json');
const ids = new Set();
const order = labels => Object.keys(labels);
const cats = order(categories);
const ranks = order(rarities);
const alpha = new Intl.Collator('en');

const items = read('items.json').map(row => {
  const { id, category: cat, rarity: rar } = row;
  if (!id || ids.has(id)) throw Error('无效或重复 id：' + id);
  ids.add(id);
  if (!cats.includes(cat) || !ranks.includes(rar)) throw Error('未知分类或稀有度：' + id);
  const icon = row.icon ? 'data/' + row.icon : '';
  if (!icon || !existsSync(path(icon))) console.warn('缺少图标：', id, icon);
  const tier = row.schema_confirmed_symbiosis || row.schema_seen_in_game_data
    ? 'confirmed' : row.in_current_game_data ? 'current' : 'unverified';
  return {
    id, no: 0, en: row.name_en, zh: row.name_zh, cat, sub: row.subcategory, rar,
    eff_en: row.effect_en, eff_zh: row.effect_zh, icon, tier, conf: row.match_confidence,
    py: pinyin[id]?.full ?? '', pyi: pinyin[id]?.initials ?? '', src: row.sources
  };
});
items.sort((a, b) => cats.indexOf(a.cat) - cats.indexOf(b.cat)
  || ranks.indexOf(a.rar) - ranks.indexOf(b.rar)
  || alpha.compare(a.en, b.en) || alpha.compare(a.id, b.id));
items.forEach((item, index) => item.no = index + 1);
const data = {
  version: '1.3.0.1-2026-12-24', generated_at: new Date().toISOString(),
  count: items.length, items
};
writeFileSync(path('data/app-data.json'), JSON.stringify(data));
console.log('总数', items.length);
for (const [field, labels] of [['tier', tiers], ['cat', categories]]) {
  for (const key of order(labels)) console.log(key, items.filter(i => i[field] === key).length);
}
