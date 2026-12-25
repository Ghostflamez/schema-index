import {recognizeFixtures} from './recognition-fixture.mjs';
import {rarities} from '../web/src/config.js';

console.log('# v1.7 军械库逐格实测\n');
console.log('运行 `node tests/recognition-report.mjs` 可重现。使用原图与当前图标库，模拟标题 OCR，未加载学习模板。编号在每张图内从 0 开始，按行从左到右。分数和领先差均保留三位小数，判定使用未舍入的值。缺少对应稀有度时列出最相似的种类，需手选。\n');
console.log('第一张瞄准镜区有两行，首行 8 格，次行 6 格。PRD 记为 13 格，本表保留全部 14 格。第三张最后一格也有免费标记。\n');
for (const {file,blocks} of recognizeFixtures()) {
  const rows=blocks.flatMap(b=>b.rows);
  console.log('## '+file+'\n');
  console.log(rows.length+' 格，高置信度 '+rows.filter(r=>r.high).length+' 格。\n');
  console.log('|格|区块|左上角 x,y|稀有度|Top 1|对应 id|分数|领先差|置信度|');
  console.log('|--:|:--|:--|:--|:--|:--|--:|--:|:--|');
  for (const [index,row] of rows.entries()) {
    const {cell,item,score,margin,high,choices}=row;
    const {x,y}=cell.rect;
    console.log('|'+[index,blocks.find(b=>b.rows.includes(row)).title,x+','+y,
      (cell.free?'免费 · ':'')+rarities[cell.rar],choices[0].variants[0].en,
      item?.id||'待选',score.toFixed(3),margin.toFixed(3),high?'高':'低'].join('|')+'|');
  }
  console.log('');
}
