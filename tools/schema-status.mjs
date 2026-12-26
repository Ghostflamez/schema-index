export function applyReview(schemas, review) {
  let gone = 0;
  for (const item of schemas) {
    const row = review.items[item.id];
    if (!row) throw Error('缺少校对条目：' + item.id);
    if (row.scope !== (item.sch === 'schema' ? 'schema' : 'item') ||
        !['unknown','absent','present'].includes(row.suggest) || !Array.isArray(row.basis)) {
      throw Error('校对条目无效：' + item.id);
    }
    if (row.suggest === 'absent') {
      item.gone = true;
      gone++;
    }
  }
  return gone;
}

export function applySchemaStatus(schemas, report, warn = console.warn) {
  const counts = {schema:0, none:0, blocked:0, legacy:0};
  const extra = new Set(Object.keys(report.items));
  for (const item of schemas) {
    const row = report.items[item.id];
    if (!row) throw Error('缺少方案状态：' + item.id);
    if (!Object.hasOwn(counts,row.status)) throw Error('无效方案状态：' + item.id);
    item.sch = row.status;
    if (item.sch !== 'schema') {
      if (!row.reason) throw Error('缺少方案状态理由：' + item.id);
      item.sch_reason = row.reason;
    }
    counts[item.sch]++;
    extra.delete(item.id);
  }
  for (const id of extra) warn('方案状态包含未知 id：' + id);
  return counts;
}

export function translateReview(schemas,review,translations) {
  const {reason,basis,routes,evidence_verdict:verdicts} = translations;
  function lookup(map,key) {
    if (!Object.hasOwn(map,key) || !map[key]?.trim()) throw Error('缺少英文对照：'+key);
    return map[key];
  }
  const lines = {};
  for (const item of schemas) {
    if (item.sch_reason) item.sch_reason_en = lookup(reason,item.sch_reason);
    const entry = review.items[item.id];
    for (const {verdict} of entry.evidence ?? []) lookup(verdicts,verdict);
    for (const line of entry.basis) {
      if (Object.hasOwn(lines,line)) continue;
      const parts = line.match(/^(物品有固定产出)：(.+)$/) || line.match(/^(解包：物品有固定产出)（(.+)）$/);
      const template = lookup(basis,parts ? parts[1] : line);
      if (!!parts !== template.includes('{routes}')) throw Error('无效英文模板：'+line);
      lines[line] = parts ? template.replace('{routes}',parts[2].split('、').map(r=>lookup(routes,r)).join(', ')) : template;
    }
  }
  return {lines,verdicts};
}
