// 插入顺序也是生成数据与展示筛选项的顺序。
export const categories = {
  weapon: '武器', weapon_mod: '武器配件', shield: '护盾', implant: '植入物',
  core: '核心', backpack: '背包', consumable: '消耗品', equipment: '装备', key: '钥匙'
};
export const rarities = {
  Standard: '标准', Enhanced: '强化', Deluxe: '豪华', Superior: '卓越', Prestige: '尊享', '': '未知'
};
export const rarityColor = key => key ? 'var(--rarity-' + key.toLowerCase() + ')' : 'var(--text-3)';
export const tiers = { confirmed: '已确认', current: '当前物品', unverified: '未确认' };
export const descriptions = {
  confirmed: '当前版本已确认存在该方案',
  current: '物品存在于当前游戏数据，方案未经确认',
  unverified: '来自社区方案总表，可能是旧赛季已移除物品'
};
export const groups = { cat: categories, rar: rarities, tier: tiers };
export const groupLabels = { cat: '类别', rar: '稀有度', tier: '数据分级' };
export const code = no => 'SCH-' + String(no).padStart(4, '0');
