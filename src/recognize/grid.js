// All rectangles are in source pixels, with exclusive right and bottom edges.
const median = a => a.sort((x,y)=>x-y)[a.length>>1];
function spans(counts, threshold, gap) {
  const runs = [];
  for (let i=0; i<counts.length; i++) {
    if (counts[i]<threshold) continue;
    const prev=runs.at(-1);
    if (!prev || i>prev.end+gap) runs.push({start:i,end:i+1});
    else prev.end=i+1;
  }
  return runs.map(({start,end})=>({start,size:end-start}));
}

export function sections({width,height,data}) {
  const rows=new Uint32Array(height), mask=new Uint8Array(width*height);
  for (let i=0; i<mask.length; i++) {
    const j=i*4;
    if (data[j]+data[j+1]+data[j+2]>56 && data[j+3]>128) {
      mask[i]=1;
      rows[Math.floor(i/width)]++;
    }
  }
  const bands=spans(rows,width*.075,Math.round(width*.002));
  // Estimate height from the dominant long runs, ignoring headings and cursors.
  const sizes=bands.map(b=>b.size).filter(h=>h>width*.045);
  if (!sizes.length) return [];
  const modes=sizes.map(h=>sizes.filter(v=>Math.abs(v/h-1)<.1))
    .sort((a,b)=>b.length-a.length || b[0]-a[0]);
  const h=median(modes[0]);
  const result=[];
  let last=-Infinity;
  for (const {start:y,size} of bands) {
    if (size<h*.72 || size>h*1.25 || y+h>height+1) continue;
    const cols=new Uint32Array(width);
    for (let i=y*width; i<(y+size)*width; i++) cols[i%width]+=mask[i];
    const parts=spans(cols,size*.63,Math.round(h*.025));
    const solid=parts.filter(p=>Math.abs(p.size/h-1)<.13 || Math.abs(p.size/h-2.11)<.18);
    let block=result.at(-1);
    if (!block || y-last>h*1.45) {
      if (!solid.length) continue;
      const w=median(solid.map(p=>p.size));
      // A wide slot spans two squares and one gutter. Infer pitch even
      // across gaps where the foreground splits a column into fragments.
      const pitch=w+h/9;
      const steps=[];
      for (let i=1;i<solid.length;i++) {
        const delta=solid[i].start-solid[i-1].start;
        const step=delta/Math.max(1,Math.round(delta/pitch));
        if (Math.abs(step-pitch)<h*.06) steps.push(step);
      }
      const step=steps.length?median(steps):pitch;
      const left=solid[0].start;
      const origin=left-Math.floor((left+h*.05)/step)*step;
      const top=Math.max(0,y-Math.round(h*.43));
      const x=Math.max(0,Math.round(origin));
      const title={x,y:top,width:Math.min(width-x,Math.round(h*4)),height:y-top};
      block={origin,step,w,title,cells:[]};
      result.push(block);
    }
    for (let n=0;;n++) {
      const x=Math.round(block.origin+n*block.step), w=block.w;
      if (x+w>width+2) break;
      let area=0;
      for (let j=x;j<x+w;j++) area+=cols[j]||0;
      if (area>size*w*.49) block.cells.push({x:Math.max(0,x),y,width:Math.min(w,width-x),height:Math.min(h,height-y)});
    }
    last=y;
  }
  return result.filter(b=>b.cells.length);
}

export function crop(image,{x,y,width,height}) {
  const data=new Uint8ClampedArray(width*height*4);
  for (let row=0;row<height;row++) {
    const i=((row+y)*image.width+x)*4;
    data.set(image.data.subarray(i,i+width*4),row*width*4);
  }
  return {width,height,data};
}

function color({width:w,height:h,data},x1,y1,x2,y2) {
  const channels=[[],[],[]];
  for (let y=Math.floor(h*y1);y<h*y2;y++) {
    for (let x=Math.floor(w*x1);x<w*x2;x++) {
      const i=(y*w+x)*4;
      for (let c=0;c<3;c++) channels[c].push(data[i+c]);
    }
  }
  return channels.map(median);
}

const badges={Enhanced:[0,228,125], Deluxe:[52,148,230], Superior:[181,43,234],
  Prestige:[230,200,0], free:[176,232,5], Standard:[205,205,205]};
const tones={Enhanced:[28,33,35], Deluxe:[29,31,38], Superior:[31,29,38]};
function closest(rgb,palette,limit) {
  let best='';
  for (const [key,target] of Object.entries(palette)) {
    const d=Math.hypot(...rgb.map((v,i)=>v-target[i]));
    if (d<limit) { best=key; limit=d; }
  }
  return best;
}
export function rarity(cell) {
  const wide=cell.width>cell.height*1.5;
  const rgb=color(cell,.01,.01,wide ? .25 : .52,.26);
  const badge=closest(rgb,badges,85);
  if (badge!=='free') return {rar:badge,free:false};
  const bg=wide?color(cell,.76,.04,.96,.29):color(cell,.82,.77,.97,.96);
  // Some square skins fade to neutral grey on the right. Check the
  // tinted strip below the badge and above the × before asking the user.
  const strip=color(cell,.03,.34,wide ? .08 : .13,.65);
  const tint=closest(strip,{Enhanced:[25,50,44],Deluxe:[32,43,56],Superior:[45,31,55],Prestige:[53,49,31]},9);
  return {rar:closest(bg,tones,4) || tint,free:true};
}
