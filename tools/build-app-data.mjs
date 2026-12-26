import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { categories, rarities, subcategories, tiers } from '../web/src/config.js';
import { applyOverrides } from './overrides.mjs';
import { applySchemaStatus, applyReview } from './schema-status.mjs';

const path = file => new URL('../web/' + file, import.meta.url);
const read = file => JSON.parse(readFileSync(path('data/' + file), 'utf8'));
const pinyin = read('pinyin.json');
const modSlots = read('mod-slots.json');
const ids = new Set();
const order = labels => Object.keys(labels);
// 编号沿用 v1.2 原始类别顺序，护盾的编号段仍在植入物之前。
const sourceCats = order(categories);
sourceCats.splice(sourceCats.indexOf('implant'),0,'shield');
const ranks = order(rarities);
const alpha = new Intl.Collator('en');

function tierFor(row) {
  if (row.default_unlocked) return 'default';
  if (row.schema_confirmed_symbiosis || row.schema_seen_in_game_data) return 'confirmed';
  return row.in_current_game_data ? 'current' : 'unverified';
}

function convert(row) {
  const { id, category: cat, rarity: rar } = row;
  if (!id || ids.has(id)) throw Error('无效或重复 id：' + id);
  ids.add(id);
  if (!sourceCats.includes(cat) || !ranks.includes(rar)) throw Error('未知分类或稀有度：' + id);
  const icon = row.icon ? 'data/' + row.icon : '';
  if (!icon || !existsSync(path(icon))) console.warn('缺少图标：', id, icon);
  let sub = row.subcategory;
  if (cat === 'weapon_mod') {
    const slot = modSlots[id];
    if (Object.hasOwn(subcategories.weapon_mod,slot)) sub = slot;
    else console.warn('模组类型缺失或无效，保留原子类别：',id,sub);
  }
  return {
    id, no: 0, en: row.name_en, zh: row.name_zh, cat, sub, rar,
    eff_en: row.effect_en, eff_zh: row.effect_zh, icon, tier: tierFor(row),
    ...(row.default_unlocked ? { type_zh: row.type_zh } : { conf: row.match_confidence }),
    py: pinyin[id]?.full ?? '', pyi: pinyin[id]?.initials ?? '', src: row.sources
  };
}

// 两个编号系列独立排序和编号，合并时不改变已有方案序号。
// 带 added 字段的条目是 v1.2 之后补录的物品：不参与排序，按 added 日期、英文名接在方案编号末尾，
// 这样补录不会让已有物品的 SCH 编号移位。
const sourceRows = read('items.json');
const addedRows = sourceRows.filter(row => row.added);
const schemas = sourceRows.filter(row => !row.added).map(convert);
const weapons = read('default-unlocked.json').map(convert);
schemas.sort((a, b) => sourceCats.indexOf(a.cat) - sourceCats.indexOf(b.cat)
  || ranks.indexOf(a.rar) - ranks.indexOf(b.rar)
  || alpha.compare(a.en, b.en) || alpha.compare(a.id, b.id));
weapons.sort((a,b) => alpha.compare(a.en,b.en) || alpha.compare(a.id,b.id));
const added = addedRows.map(convert).sort((a,b) => {
  const da = addedRows.find(r => r.id === a.id).added, db = addedRows.find(r => r.id === b.id).added;
  return da.localeCompare(db) || alpha.compare(a.en,b.en) || alpha.compare(a.id,b.id);
});
schemas.push(...added);
const report = JSON.parse(readFileSync(new URL('./data-pipeline/unpack/schema-status.json',import.meta.url),'utf8'));
const counts = applySchemaStatus(schemas, report);
const review = readFileSync(new URL('./data-pipeline/unpack/review.json',import.meta.url));
const gone = applyReview(schemas, JSON.parse(review));
for (const series of [schemas, weapons]) {
  series.forEach((item, index) => {
    item.no = index + 1;
    if (item.cat === 'shield') item.cat = 'implant';
  });
}
const combined = [...schemas];
combined.splice(schemas.findLastIndex(item => item.cat === 'weapon') + 1, 0, ...weapons);
const { items, nameCount, legacyCount, unknown } = applyOverrides(combined,read('overrides.json'),read('implant-stats.json'));
for (const id of unknown) console.warn('人工校订包含未知 id：',id);
const data = {
  version: '1.3.0.1-2026-12-25', generated_at: new Date().toISOString(),
  schemaBuild: report.build, count: items.length, items
};
writeFileSync(path('data/review.json'), review);
writeFileSync(path('data/app-data.json'), JSON.stringify(data));
console.log('建议不存在',gone);
console.log('总数', items.length);
for (const [status,count] of Object.entries(counts)) console.log(status,count);
for (const [field, labels] of [['tier', tiers], ['cat', categories]]) {
  for (const key of order(labels)) console.log(key, items.filter(i => i[field] === key).length);
}
console.log('校订中文名',nameCount);
console.log('默认旧物品',legacyCount);
const implants = items.filter(i=>i.cat === 'implant');
for (const src of ['unpack','uesc','mdb','override']) console.log('植入物来源',src,implants.filter(i=>i.stats_src === src).length);
console.log('属性待核对',implants.filter(i=>i.stats_verify).length);
console.log('无属性来源',implants.filter(i=>!i.stats_src).length);
console.log('来源属性列表为空',implants.filter(i=>i.stats?.length === 0).length);
