// 只校订明确列出的 id，原始数据和拼音索引均保持不变。
export function applyOverrides(items, { names = {}, legacy = [], implants = {} }, implantStats = {}) {
  const old = new Set(legacy);
  const unknown = new Set([...Object.keys(names), ...old, ...Object.keys(implants)]);
  let nameCount = 0, legacyCount = 0;
  const merged = items.map(item => {
    const { id } = item;
    unknown.delete(id);
    const result = { ...item };
    if (item.cat === 'implant') {
      const source = implantStats[id];
      const override = implants[id];
      if (source) {
        result.stats = source.stats;
        result.stats_src = source.src;
        if (source.verify) result.stats_verify = true;
      }
      if (override) {
        if (Object.hasOwn(override,'stats')) result.stats = override.stats;
        if (Object.hasOwn(override,'eff_zh')) result.eff_zh = override.eff_zh;
        result.stats_src = 'override';
        delete result.stats_verify;
      }
    }
    if (Object.hasOwn(names,id)) {
      result.zh = names[id];
      result.zh_src = 'override';
      nameCount++;
    }
    if (old.has(id)) {
      result.legacy = true;
      legacyCount++;
    }
    return result;
  });
  return { items:merged, nameCount, legacyCount, unknown:[...unknown] };
}
