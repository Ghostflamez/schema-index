import {existsSync} from 'node:fs';
import {png} from '../../tests/png.mjs';
const root = existsSync(new URL('../../web/src/', import.meta.url)) ? '../../web/' : '../../';
const {sections, crop, rarity} = await import(root+'src/recognize/grid.js');
const {trainingCrop} = await import(root+'src/recognize/match.js');
for (const [suffix,...scopes] of [
  ['10','weapon_mod/optic','weapon_mod/generator','weapon_mod/magazine'],
  ['40','weapon_mod/muzzle','weapon_mod/grip','weapon_mod/special'],
  ['50','implant/Leg']
]) {
  const file='ref/QQ_2026-12-25_15-16-'+suffix+'.png';
  const image=png(file);
  let index=0;
  for (const [b,block] of sections(image).entries()) {
    for (const rect of block.cells) {
      const cell=crop(image,rect);
      const {free}=rarity(cell);
      const gray=Buffer.from(trainingCrop(cell,free)).toString('base64');
      console.log(JSON.stringify({file,index:index++,scope:scopes[b],rect,free,gray}));
    }
  }
}
