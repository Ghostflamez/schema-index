import {t} from '../i18n.js';
import {crop,rarity,sections} from './grid.js';
import {feature,inScope,trainingCrop} from './match.js';

function canvas(width,height) {
  const node=document.createElement('canvas');
  node.width=width;
  node.height=height;
  return node;
}
function pixels(source) {
  const {width,height}=source;
  const surface=canvas(width,height);
  const ctx=surface.getContext('2d',{willReadFrequently:true});
  ctx.drawImage(source,0,0);
  const image=ctx.getImageData(0,0,width,height);
  surface.width=0;
  return image;
}
function preview(image,title=false) {
  const {data,width,height}=image;
  const surface=canvas(width,height);
  const ctx=surface.getContext('2d');
  ctx.putImageData(new ImageData(data,width,height),0,0);
  const out=canvas(Math.round(width*80/height),80);
  const output=out.getContext('2d');
  if (title) output.filter='grayscale(1) contrast(180%) invert(1)';
  output.drawImage(surface,0,0,out.width,out.height);
  return out;
}
export async function scanFile(file) {
  const source=await createImageBitmap(file);
  let image;
  try { image=pixels(source); } finally { source.close(); }
  return sections(image).map(({title,cells})=>({
    scope:'', title:title.height?preview(crop(image,title),true):null,
    cells:cells.map(rect=>{
      const cell=crop(image,rect);
      const badge=rarity(cell);
      return {...badge,vector:feature(cell),gray:trainingCrop(cell,badge.free),
        wide:rect.width>1.5*rect.height,thumb:preview(cell)};
    })
  }));
}

// Cache descriptors only, never the original screenshots. Limit concurrent
// decodes on phones, and don't fetch unrelated categories for known titles.
const icons=new Map();
async function descriptor(item) {
  const icon=new Image();
  icon.src=item.icon;
  await icon.decode();
  return {item,vector:feature(pixels(icon)),wide:icon.width>icon.height*1.5};
}
export async function libraryFor(items,scope,progress,signal) {
  const targets=items.filter(item=>inScope(item,scope));
  const pending=targets.filter(item=>!icons.has(item.id) && item.icon);
  for (let i=0;i<pending.length;i+=12) {
    signal.throwIfAborted();
    await Promise.all(pending.slice(i,i+12).map(async item=>{
      try { icons.set(item.id,await descriptor(item)); }
      catch { /* Missing or not cached yet. Retry next time. */ }
    }));
    progress(t('scan.icons')+Math.min(i+12,pending.length)+' / '+pending.length);
  }
  return targets.map(item=>icons.get(item.id) || {item,wide:['weapon','implant','core','equipment'].includes(item.cat)});
}
