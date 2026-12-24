// 只校订明确列出的 id，原始数据和拼音索引均保持不变。
export function applyOverrides(items, { names = {}, legacy = [] }) {
  const old = new Set(legacy);
  const unknown = new Set([...Object.keys(names), ...old]);
  let nameCount = 0, legacyCount = 0;
  const merged = items.map(item => {
    const { id } = item;
    unknown.delete(id);
    const result = { ...item };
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
