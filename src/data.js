export async function loadData() {
  const response = await fetch(new URL('../data/app-data.json', import.meta.url));
  if (!response.ok) throw Error('数据加载失败');
  const data = await response.json();
  if (!Array.isArray(data.items) || !data.items.length || data.items.length !== data.count) throw Error('数据不完整');
  return data;
}
