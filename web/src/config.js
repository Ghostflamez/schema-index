// 展示顺序。生成时先按原始类别编号，再把护盾并入植入物。
export const categories = {
  weapon: '武器', weapon_mod: '模组', implant: '植入物',
  core: '核心', backpack: '背包', consumable: '消耗品', equipment: '装备', key: '钥匙'
};
// 对象键顺序决定子标题、筛选和统计的顺序，不参与方案编号。
export const subcategoryLabels = { weapon_mod: '类型', implant: '部位', core: '外壳' };
export const subcategories = {
  weapon_mod: {
    chip: '武器芯片', optic: '武器瞄准镜', generator: '武器发电机', magazine: '武器弹匣',
    muzzle: '武器枪口', grip: '武器前握把', special: '专用武器模组'
  },
  implant: { Head: '头部', Torso: '躯干', Leg: '腿部', Shield: '护盾' },
  core: {
    Assassin: '刺客', Bishop: '毕肖', Destroyer: '毁灭者', Recon: '侦察',
    Sentinel: '哨兵', Thief: '盗贼', Triage: '救援', Vandal: '暴徒'
  }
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
export const rarities = {
  Standard: '标准', Enhanced: '强化', Deluxe: '豪华', Superior: '卓越', Prestige: '尊享', '': '未知'
};
export const implantStats = {
  heat_capacity:'耐热性', agility:'敏捷', loot_speed:'掠夺速度', melee_damage:'近战伤害',
  prime_recovery:'主要技能恢复', tactical_recovery:'战术技能恢复', self_repair_speed:'自我修复速度',
  finisher_siphon:'终结虹吸', revive_speed:'复活速度', hardware:'硬件', firewall:'防火墙',
  fall_resistance:'坠落抗性', ping_duration:'标记持续时间'
};
export const maxImplantStats = 6;
export const rarityColor = key => key ? 'var(--rarity-' + key.toLowerCase() + ')' : 'var(--text-3)';
export const tiers = { confirmed: '已确认', current: '当前物品', unverified: '未确认', default: '默认解锁' };
export const descriptions = {
  confirmed: '当前版本已确认存在该方案',
  current: '原始目录中有游戏数据记录，方案状态以本次核对结果为准',
  unverified: '来自社区方案总表，原始目录未确认，方案状态以本次核对结果为准',
  default: '该武器默认可在军械库购买，没有方案，无需记录'
};
export const groups = { cat: categories, rar: rarities, tier: tiers };
export const groupLabels = { cat: '类别', rar: '稀有度', tier: '数据分级' };
export const isDefault = item => item.tier === 'default';
export const code = (no, tier) => tier === 'default'
  ? 'DEF-' + String(no).padStart(2, '0')
  : 'SCH-' + String(no).padStart(4, '0');
