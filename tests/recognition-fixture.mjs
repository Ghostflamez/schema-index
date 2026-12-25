import {readFileSync} from 'node:fs';
import {png} from './png.mjs';
import {crop,rarity,sections} from '../web/src/recognize/grid.js';
import {feature,inScope} from '../web/src/recognize/match.js';
import {reviewCell} from '../web/src/recognize/review.js';
import {titleScope} from '../web/src/recognize/titles.js';

export const fixtures=[
  ['10','武器瞄准镜模组','武器发电机模组','武器弹匣模组'],
  ['40','武器枪口模组','武器前握把模组','专用武器模组'],
  ['50','腿部植入物']
];
const {items}=JSON.parse(readFileSync(new URL('../web/data/app-data.json',import.meta.url)));
export function recognizeFixtures() {
  return fixtures.map(([suffix,...titles])=>{
    const file='ref/QQ_2026-12-25_15-16-'+suffix+'.png';
    const image=png(file);
    const blocks=sections(image).map((block,index)=>{
      const title=titles[index],scope=titleScope(title);
      const library=items.filter(i=>inScope(i,scope)).map(item=>({
        item,vector:feature(png(item.icon))
      }));
      const rows=block.cells.map(rect=>{
        const imageCell=crop(image,rect);
        const cell={...rarity(imageCell),vector:feature(imageCell),rect,wide:rect.width>rect.height*1.5};
        return reviewCell(cell,library,scope,[]);
      });
      return {...block,title,scope,rows,library};
    });
    return {file,image,blocks};
  });
}
