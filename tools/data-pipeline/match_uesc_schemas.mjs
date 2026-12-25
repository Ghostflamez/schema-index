// 将 uesc 方案清单（build 27320986，cloud/schema-save/catalog.json）与本项目物品逐条匹配。
// 数据来源：https://github.com/Captain-Bridge/Captain-Bridge.github.io （原创内容 CC BY-NC-SA 4.0）
// 匹配顺序：1) game_hash == targetId；2) 英文名 + 稀有度；3) 中文名 + 稀有度。
// 输出 tools/data-pipeline/uesc/match-report.json（供人工核对），不直接改 app 数据。
import { readFileSync, writeFileSync } from 'node:fs';
const read = p => JSON.parse(readFileSync(new URL(p, import.meta.url), 'utf8'));
const catalog = read('./uesc/catalog.json').list;
const items = read('../../web/data/items.json');
const tierMap = { 标准:'Standard', 强化:'Enhanced', 豪华:'Deluxe', 卓越:'Superior', 尊享:'Prestige' };
// uesc 方案核对页（2026-12-25）判定当前不可获取的 13 条：目标物品哈希 → 原因
export const UNOBTAINABLE = {
  F17990EF:['8XS基础包','blocked'], '8A399235':['V75 SCAR','blocked'], B29BAD61:['复仇者轻机枪','blocked'],
  '6B3F177E':['铁律精密步枪','blocked'], '9A4D51C9':['V17火焰放射器','blocked'], A0F202E5:['强化保护者V1','blocked'],
  E1BF79EC:['堆叠溢出','blocked'], '111C6AF6':['保险库6钥匙','blocked'],
  '002F19C4':['特别优惠免费配装','early'], A3484532:['豪华UESC安全包','early'], '09C7930E':['V22伏特放射器','early'],
  F04CD72A:['卓越圣约','early'], '7297F333':['豪华超速启动','early'],
};
const norm = s => String(s||'').toLowerCase().replace(/\[[^\]]*\]/g,'').replace(/[\s\-_'’.:]+/g,'').replace(/key$/,'');
const byHash = new Map(), byEn = new Map(), byZh = new Map();
for (const it of items) {
  if (it.game_hash) byHash.set(it.game_hash.toUpperCase(), it);
  const k = it.rarity;
  const push = (m,key) => { if(!key) return; const a = m.get(key) || []; a.push(it); m.set(key,a); };
  push(byEn, norm(it.name_en)+'|'+k); push(byZh, norm(it.name_zh)+'|'+k);
}
const matched = new Map(), unmatched = [], ambiguous = [];
for (const s of catalog) {
  const rar = tierMap[s.tier];
  let it = byHash.get(String(s.targetId).toUpperCase()), how = 'hash';
  if (!it) { const a = byEn.get(norm(s.targetEn)+'|'+rar); if (a?.length===1) { it=a[0]; how='en+rarity'; } else if (a?.length>1) ambiguous.push({schema:s.id,target:s.target,how:'en',ids:a.map(i=>i.id)}); }
  if (!it) { const a = byZh.get(norm(s.target)+'|'+rar); if (a?.length===1) { it=a[0]; how='zh+rarity'; } else if (a?.length>1) ambiguous.push({schema:s.id,target:s.target,how:'zh',ids:a.map(i=>i.id)}); }
  if (!it) { unmatched.push({schema:s.id,target:s.target,targetEn:s.targetEn,tier:s.tier,group:s.group,targetId:s.targetId}); continue; }
  if (matched.has(it.id)) ambiguous.push({schema:s.id,target:s.target,how:'duplicate',ids:[it.id],prev:matched.get(it.id).schema});
  else matched.set(it.id,{schema:s.id,how,targetId:s.targetId,hashDiff: it.game_hash && it.game_hash.toUpperCase()!==String(s.targetId).toUpperCase() ? it.game_hash : undefined});
}
const status = {}; const stat = {schema:0,none:0,unobtainable:0};
for (const it of items) {
  const h = (it.game_hash||'').toUpperCase();
  let st;
  if (UNOBTAINABLE[h]) st = {status:'unobtainable',reason:UNOBTAINABLE[h][1]};
  else if (matched.has(it.id)) st = {status:'schema',...matched.get(it.id)};
  else st = {status:'none'};
  status[it.id] = st; stat[st.status]++;
}
// 不可获取的 13 条中，按名称再找一遍未带 hash 的物品（供核对）
const unobNames = Object.entries(UNOBTAINABLE).map(([h,[n,r]])=>({hash:h,name:n,reason:r,ours:items.filter(i=>(i.game_hash||'').toUpperCase()===h).map(i=>i.id)}));
const byCat = {};
for (const it of items) { const c=it.category+'/'+(it.subcategory||''); const s=status[it.id].status; byCat[it.category]??={schema:0,none:0,unobtainable:0}; byCat[it.category][s]++; }
const report = { source:'uesc catalog.json + audit.html, build 27320986', catalog:catalog.length, matchedSchemas:matched.size,
  howCounts:[...matched.values()].reduce((m,v)=>(m[v.how]=(m[v.how]||0)+1,m),{}), stat, byCat, unmatched, ambiguous, unobtainable:unobNames,
  none: items.filter(i=>status[i.id].status==='none').map(i=>({id:i.id,zh:i.name_zh,en:i.name_en,rarity:i.rarity,cat:i.category,sub:i.subcategory,hash:i.game_hash||null})),
  status };
writeFileSync(new URL('./uesc/match-report.json', import.meta.url), JSON.stringify(report,null,1));
console.log(JSON.stringify({catalog:report.catalog,matched:report.matchedSchemas,how:report.howCounts,stat,unmatched:unmatched.length,ambiguous:ambiguous.length,byCat},null,1));
console.log('unobtainable', unobNames.map(u=>u.name+':'+(u.ours.join(',')||'—')).join(' | '));
