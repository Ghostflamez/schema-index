import { labels, t } from './i18n.js';
// 展示顺序。生成时先按原始类别编号，再把护盾并入植入物。
export const categories = labels('categories',['weapon','weapon_mod','implant','core','backpack','consumable','equipment','key']);
// 对象键顺序决定子标题、筛选和统计的顺序，不参与方案编号。
export const subcategoryLabels = labels('subcategoryLabels',['weapon_mod','implant','core']);
export const subcategories = {
  weapon_mod: labels('sub.weapon_mod',['chip','optic','generator','magazine','muzzle','grip','special']),
  implant: labels('sub.implant',['Head','Torso','Leg','Shield']),
  core: labels('sub.core',['Assassin','Bishop','Destroyer','Recon','Sentinel','Thief','Triage','Vandal'])
};
// 子类键和中文全称自动参与搜索，此处仅列额外别名。
export const subcategoryAliases = {
  weapon_mod: {
    chip: ['芯片'],
    optic: ['瞄准镜','瞄具','scope'],
    generator: ['发电机'],
    magazine: ['弹匣','弹膛','mag'],
    muzzle: ['枪口','枪管','barrel'],
    grip: ['握把','前握把'],
    special: ['专用','库存模组','枪托','护盾模组','狙击枪管','stock']
  },
  implant: { Shield: ['Shields'] }
};
export function subcategoryKey({cat,sub}) {
  const key = sub === 'Shields' ? 'Shield' : sub;
  return subcategories[cat] && Object.hasOwn(subcategories[cat],key) ? key : undefined;
}
export const categoryAliases = { weapon_mod: ['武器配件','配件','mod'] };
export const categoryIcons = {
  all: 'all', weapon: 'weapon', weapon_mod: 'mod', implant: 'implant', core: 'core',
  backpack: 'backpack', consumable: 'consumable', equipment: 'equipment', key: 'key'
};
export const rarities = labels('rarities',['Standard','Enhanced','Deluxe','Superior','Prestige','']);
export const implantStats = labels('implantStats',['heat_capacity','agility','loot_speed','melee_damage','prime_recovery','tactical_recovery','self_repair_speed','finisher_siphon','revive_speed','hardware','firewall','fall_resistance','ping_duration']);
export const maxImplantStats = 6;
export const rarityColor = key => key ? 'var(--rarity-' + key.toLowerCase() + ')' : 'var(--text-3)';
export const tiers = labels('tiers',['confirmed','current','unverified','default']);
export const descriptions = labels('descriptions',['confirmed','current','unverified','default']);
export const groups = { cat: categories, rar: rarities, tier: tiers };
export const groupLabels = labels('groupLabels',['cat','rar','tier']);
export const isDefault = item => item.tier === 'default';
export const code = (no, tier) => tier === 'default'
  ? 'DEF-' + String(no).padStart(2, '0')
  : 'SCH-' + String(no).padStart(4, '0');

export const groupTitle = (cat,sub,lang) => t('group.'+cat+'.'+sub,undefined,lang);
export const shortCategory = (cat,lang) => t(
  (cat==='weapon_mod' || cat==='backpack' ? 'short.' : 'categories.')+cat,undefined,lang);
