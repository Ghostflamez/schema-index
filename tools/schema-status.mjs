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
