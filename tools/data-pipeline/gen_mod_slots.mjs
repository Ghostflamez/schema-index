// 生成武器模组子类 -> web/data/mod-slots.json   { "<id>": "chip|optic|generator|magazine|muzzle|grip|special" }
// 用法：node tools/data-pipeline/gen_mod_slots.mjs <uesc_equipment.json 路径> <项目根>
// 规则（用户 2026-12-25 确认）：
//   专用武器模组 special = 机枪的护盾(Shield Mods) + 冲锋枪的库存模组(Stock Mods) + 狙击枪的枪管
//   狙击枪的枪管：用户 2026-12-25 按游戏内军械库逐件确认的名单 SNIPER_BARRELS（射手步枪的枪管，如强固、速射、精瞄枪管、
//   锁定式枪口制退器、声呐射击，归 muzzle）。适用武器数据无法区分（如强固枪管也能装 V99），故不再按适用武器推断。
//   其余按 Fandom 子类：Chip→chip, Optic→optic, Generator→generator, Magazine→magazine(含弹膛), Barrel→muzzle, Grip→grip
import fs from 'node:fs';
import path from 'node:path';

const [, , uescPath, root] = process.argv;
const uesc = JSON.parse(fs.readFileSync(uescPath, 'utf8'));
const mods = new Map(), weps = new Map();
(function walk(o) {
  if (Array.isArray(o)) o.forEach(walk);
  else if (o && typeof o === 'object') {
    if (o.kind === 'mod' && o.en) { const k = o.en.trim(); if (!mods.has(k)) mods.set(k, []); mods.get(k).push(o); }
    if (o.kind === 'weapon') weps.set(o.id, o);
    Object.values(o).forEach(walk);
  }
})(uesc);

const SNIPER_BARRELS = new Set(['Farshot Barrel', 'Steady Barrel', 'Tru-Shot Barrel', 'Outland Suppressor']);
const BASE = { 'Chip Mods': 'chip', 'Optic Mods': 'optic', 'Generator Mods': 'generator', 'Magazine Mods': 'magazine',
  'Barrel Mods': 'muzzle', 'Grip Mods': 'grip', 'Shield Mods': 'special', 'Stock Mods': 'special' };
const items = JSON.parse(fs.readFileSync(path.join(root, 'web/data/items.json'), 'utf8')).filter(i => i.category === 'weapon_mod');
const out = {}, stat = {}, unknown = [];
for (const i of items) {
  let slot = BASE[i.subcategory];
  if (!slot) throw new Error(`未知子类 ${i.subcategory} (${i.id})`);
  if (i.subcategory === 'Barrel Mods' && SNIPER_BARRELS.has(i.name_en.trim())) slot = 'special';
  out[i.id] = slot; stat[slot] = (stat[slot] || 0) + 1;
}
fs.writeFileSync(path.join(root, 'web/data/mod-slots.json'), JSON.stringify(Object.fromEntries(Object.entries(out).sort()), null, 0).replace(/,"/g, ',\n"'));
const missing = [...SNIPER_BARRELS].filter(n => !items.some(i => i.name_en.trim() === n));
if (missing.length) throw new Error('名单中的枪管不在 items.json: ' + missing.join(', '));
console.log(JSON.stringify(stat));
