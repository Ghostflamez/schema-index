// 生成默认解锁武器清单 -> web/data/default-unlocked.json
// 用法：node tools/data-pipeline/gen_default_weapons.mjs <uesc_equipment.json 路径> <项目根>
// 默认解锁武器无需方案（用户于 2026-12-25 确认）。中英名、类型、效果取自 marathon.uesc.top 游戏数据。
import fs from 'node:fs';
import path from 'node:path';

const [, , uescPath, root] = process.argv;
const uesc = JSON.parse(fs.readFileSync(uescPath, 'utf8'));
const all = [];
(function walk(o) {
  if (Array.isArray(o)) o.forEach(walk);
  else if (o && typeof o === 'object') {
    if (o.kind === 'weapon' && o.en) all.push(o);
    Object.values(o).forEach(walk);
  }
})(uesc);

const WANT = [
  ['weapon-overrun-ar', 'Overrun AR'],
  ['weapon-retaliator-lmg', 'Retaliator LMG'],
  ['weapon-hardline-pr', 'Hardline PR'],
  ['weapon-ce-tactical-sidearm', 'CE Tactical Sidearm'],
  ['weapon-v11-punch', 'V11 Punch'],
  ['weapon-v22-volt-thrower', 'V22 Volt Thrower'],
  ['weapon-v17-flamethrower', 'V17 Flamethrower'],
];
// uesc 中文类型 -> 现有数据使用的英文子类别（Fandom 命名）；未知类型保留中文原文
const SUB = { 突击步枪: 'Assault Rifles', 轻机枪: 'Machine Guns', 机枪: 'Machine Guns', 精密步枪: 'Precision Rifles', 手枪: 'Pistols', 霰弹枪: 'Shotguns', 冲锋枪: 'Submachine Guns', 狙击步枪: 'Sniper Rifles', 电磁炮: 'Railguns' };

const existing = new Set(JSON.parse(fs.readFileSync(path.join(root, 'web/data/items.json'), 'utf8')).map(i => i.id));
const out = WANT.map(([id, en]) => {
  if (existing.has(id)) throw new Error(`id 冲突: ${id}`);
  const w = all.find(x => x.en === en && x.tier === '基础型') || all.find(x => x.en === en);
  if (!w) throw new Error(`uesc 中找不到 ${en}`);
  const icon = `icons/${id}.png`;
  if (!fs.existsSync(path.join(root, 'web/data', icon))) throw new Error(`缺图标 ${icon}`);
  return {
    id, name_en: en, name_zh: w.name, category: 'weapon',
    subcategory: SUB[w.type] || w.type || '', type_zh: w.type || '',
    rarity: '', effect_en: w.effectEn || '', effect_zh: w.effect || '',
    icon, game_hash: w.id, default_unlocked: true,
    sources: [`https://marathon.uesc.top/equipment/#${w.id}`, `https://marathonthegame.fandom.com/wiki/${en.replace(/ /g, '_')}`],
  };
});
fs.writeFileSync(path.join(root, 'web/data/default-unlocked.json'), JSON.stringify(out, null, 1));
console.log(out.map(o => `${o.id}  ${o.name_zh} / ${o.name_en}  [${o.subcategory}]`).join('\n'));
