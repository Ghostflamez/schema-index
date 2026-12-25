// 生成武器模组子类 -> web/data/mod-slots.json   { "<id>": "chip|optic|generator|magazine|muzzle|grip|special" }
// 用法：node tools/data-pipeline/gen_mod_slots.mjs <uesc_equipment.json 路径> <项目根>
// 规则（用户 2026-12-25 确认）：
//   专用武器模组 special = 机枪的护盾(Shield Mods) + 冲锋枪的库存模组(Stock Mods) + 射手步枪/狙击枪的精密枪管
//   精密枪管 = Barrel Mods 中、按 uesc 游戏数据其适用武器只有「精密步枪/狙击步枪」的条目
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

const BASE = { 'Chip Mods': 'chip', 'Optic Mods': 'optic', 'Generator Mods': 'generator', 'Magazine Mods': 'magazine',
  'Barrel Mods': 'muzzle', 'Grip Mods': 'grip', 'Shield Mods': 'special', 'Stock Mods': 'special' };
const items = JSON.parse(fs.readFileSync(path.join(root, 'web/data/items.json'), 'utf8')).filter(i => i.category === 'weapon_mod');
const out = {}, stat = {}, unknown = [];
for (const i of items) {
  let slot = BASE[i.subcategory];
  if (!slot) throw new Error(`未知子类 ${i.subcategory} (${i.id})`);
  if (i.subcategory === 'Barrel Mods') {
    const m = mods.get(i.name_en.trim());
    if (!m) unknown.push(i.id);
    else {
      const types = new Set(m.flatMap(x => Object.keys(x.changes || {})).map(id => weps.get(id)?.type).filter(Boolean));
      if (types.size && [...types].every(t => t === '精密步枪' || t === '狙击步枪')) slot = 'special';
    }
  }
  out[i.id] = slot; stat[slot] = (stat[slot] || 0) + 1;
}
fs.writeFileSync(path.join(root, 'web/data/mod-slots.json'), JSON.stringify(Object.fromEntries(Object.entries(out).sort()), null, 0).replace(/,"/g, ',\n"'));
console.log(JSON.stringify(stat), '| Barrel 无官方数据（留在 muzzle）:', unknown.length, unknown.join(' '));
