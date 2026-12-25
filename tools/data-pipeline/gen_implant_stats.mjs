// 生成植入物属性词条 -> web/data/implant-stats.json
// 用法：node tools/data-pipeline/gen_implant_stats.mjs <uesc_equipment.json> <MarathonDB api_implants.json> <项目根>
// 规则（用户 2026-12-25 确认）：
//   优先用 uesc（当前版本 1.3.0.1，中文属性名）；没有则用 MarathonDB（2026-08 第 2 赛季旧数据），标 verify=true（待核对）。
//   属性键统一为英文 key，顺序按 MarathonDB 的字段顺序（与游戏内显示顺序一致：耐热性、敏捷、掠夺速度……）。
// 输出：{ "<id>": { "src": "uesc"|"mdb", "verify": bool, "stats": [["heat_capacity", 5], ...] } }
import fs from 'node:fs';
import path from 'node:path';

const [, , uescPath, mdbPath, root] = process.argv;
const ORDER = ['heat_capacity', 'agility', 'loot_speed', 'melee_damage', 'prime_recovery', 'tactical_recovery',
  'self_repair_speed', 'finisher_siphon', 'revive_speed', 'hardware', 'firewall', 'fall_resistance', 'ping_duration'];
const ZH = { '耐热性': 'heat_capacity', '敏捷': 'agility', '掠夺速度': 'loot_speed', '近战伤害': 'melee_damage',
  '主要技能恢复': 'prime_recovery', '战术技能恢复': 'tactical_recovery', '自我修复速度': 'self_repair_speed',
  '终结虹吸': 'finisher_siphon', '复活速度': 'revive_speed', '硬件': 'hardware', '防火墙': 'firewall',
  '坠落抗性': 'fall_resistance', '标记持续时间': 'ping_duration' };
const TIER = { '标准': 'Standard', '强化': 'Enhanced', '豪华': 'Deluxe', '卓越': 'Superior', '尊享': 'Prestige' };
const norm = (en, rar) => en.trim().toLowerCase().replace(/[^a-z0-9]/g, '') + '|' + rar;
const sortStats = s => s.sort((a, b) => ORDER.indexOf(a[0]) - ORDER.indexOf(b[0]));

const uesc = [];
(function walk(o) {
  if (Array.isArray(o)) o.forEach(walk);
  else if (o && typeof o === 'object') { if (o.kind === 'implant') uesc.push(o); Object.values(o).forEach(walk); }
})(JSON.parse(fs.readFileSync(uescPath, 'utf8')));
const U = new Map(uesc.map(x => [norm(x.en, TIER[x.tier]), x]));
const M = new Map(JSON.parse(fs.readFileSync(mdbPath, 'utf8')).data
  .map(x => [norm(x.name.replace(/\.$/, ''), x.rarity[0].toUpperCase() + x.rarity.slice(1)), x]));

const items = JSON.parse(fs.readFileSync(path.join(root, 'web/data/app-data.json'), 'utf8')).items.filter(i => i.cat === 'implant');
const out = {}; const stat = { uesc: 0, mdb: 0, none: 0 }; const unknownKeys = new Set();
for (const i of items) {
  const k = norm(i.en, i.rar); const u = U.get(k), m = M.get(k);
  if (u && Object.keys(u.stats || {}).length) {
    const s = Object.entries(u.stats || {}).map(([z, v]) => { if (!ZH[z]) unknownKeys.add(z); return [ZH[z] ?? z, v]; });
    out[i.id] = { src: 'uesc', verify: false, stats: sortStats(s) }; stat.uesc++;
  } else if (m && Object.values(m.stats).some(v => v != null)) {
    const s = Object.entries(m.stats).filter(([, v]) => v != null).map(([key, v]) => [key, v]);
    out[i.id] = { src: 'mdb', verify: true, stats: sortStats(s) }; stat.mdb++;
  } else stat.none++;
}
if (unknownKeys.size) throw new Error('未知属性名: ' + [...unknownKeys].join(','));
const sorted = Object.fromEntries(Object.entries(out).sort(([a], [b]) => a.localeCompare(b)));
fs.writeFileSync(path.join(root, 'web/data/implant-stats.json'), JSON.stringify(sorted).replace(/\},"/g, '},\n"') + '\n');
console.log(JSON.stringify(stat), '共', items.length);
