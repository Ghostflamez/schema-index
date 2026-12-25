import {isDefault,subcategoryKey} from '../config.js';

// Conservative PRD thresholds. Many 3D mods share nearly identical meshes.
export const limits={score:.85,margin:.25,learned:.9};
const side=48, plane=side*side;
const unit=a=>{
  let sum=0;
  for (const v of a) sum+=v*v;
  if (sum) {
    const scale=1/Math.sqrt(sum);
    for (let i=0;i<a.length;i++) a[i]*=scale;
  }
  return a;
};
const masked=(x,y,w,h)=>x<w*.32 && y>h*.7 || y<h*.31 && x<w*(w>h*1.5 ? .48 : .72);
const intensity=(data,k)=>(data[k]+data[k+1]+data[k+2])/3*data[k+3]/255;
const background=edge=>edge.sort((a,b)=>a-b)[edge.length>>1];

// Preserve the full cell outline for training, including dark object details.
export function trainingCrop({width:w,height:h,data},free=false) {
  const edge=[];
  for (let y=Math.ceil(h*.31);y<h;y++) for (let x=Math.floor(w*.94);x<w;x++)
    edge.push(intensity(data,(y*w+x)*4));
  const bg=Math.round(background(edge)??0);
  const pixels=new Uint8Array(64*64).fill(bg);
  const scale=Math.max(w,h)/64;
  const samples=Math.ceil(scale);
  for (let y=0;y<64;y++) for (let x=0;x<64;x++) {
    let sum=0;
    for (let a=0;a<samples;a++) for (let b=0;b<samples;b++) {
      const u=Math.floor(w/2+(x-32+(a+.5)/samples)*scale);
      const v=Math.floor(h/2+(y-32+(b+.5)/samples)*scale);
      // The free banner reaches the right edge on square slots.
      const banner=free && w<=h*1.5 && v<h*.31;
      sum+=u<0 || u>=w || v<0 || v>=h || banner || masked(u,v,w,h) ? bg : intensity(data,(v*w+u)*4);
    }
    pixels[y*64+x]=Math.round(sum/(samples*samples));
  }
  return pixels;
}

export function feature({width:w,height:h,data}) {
  const wide=w>h*1.5;
  const gray=new Float32Array(w*h), edge=[];
  for (let y=0;y<h;y++) for (let x=0;x<w;x++) {
    const i=y*w+x, k=i*4;
    const r=data[k],g=data[k+1],b=data[k+2];
    const v=intensity(data,k);
    if (x>w*.94) edge.push(v);
    if (masked(x,y,w,h)) continue;
    if (Math.max(r,g,b)-Math.min(r,g,b)<Math.max(32,v*.32)) gray[i]=v;
  }
  const bg=background(edge);
  // Limit the crop to the object, excluding the shared base of implant cases.
  const floor=Math.max(wide?95:55,bg+20);
  let left=w,right=0,top=h,bottom=0;
  for (let y=0;y<h;y++) for (let x=0;x<w;x++) {
    const i=y*w+x;
    gray[i]=Math.max(0,gray[i]-floor);
    if (wide && (x<w*.38 || x>w*.62 || y<h*.27 || y>=h*.701)) gray[i]=0;
    if (!wide && (x<w*.1 || x>w*.91 || y<h*.21 || y>h*.94)) gray[i]=0;
    if (gray[i]>18) {
      left=Math.min(left,x);right=Math.max(right,x);
      top=Math.min(top,y);bottom=Math.max(bottom,y);
    }
  }
  const vector=new Float32Array(2*plane);
  if (right<=left || bottom<=top) return vector;
  const size=wide?h/96:Math.max(right-left+1,bottom-top+1)/44;
  const cx=wide?w/2:(left+right+1)/2, cy=wide?h/2:(top+bottom+1)/2;
  // Supersampling gives comparable results for small icons and high-DPI shots.
  const samples=Math.ceil(size*2);
  for (let y=1;y<side-1;y++) for (let x=1;x<side-1;x++) {
    let sum=0;
    for (let a=0;a<samples;a++) for (let b=0;b<samples;b++) {
      const px=cx+size*(x-side/2+(a+.5)/samples)-.5;
      const py=cy+size*(y-side/2+(b+.5)/samples)-.5;
      const u=Math.floor(px),v=Math.floor(py),i=v*w+u;
      const dx=px-u,dy=py-v;
      if (u>=0 && u<w-1 && v>=0 && v<h-1)
        sum+=(1-dy)*((1-dx)*gray[i]+dx*gray[i+1])+dy*((1-dx)*gray[i+w]+dx*gray[i+w+1]);
    }
    vector[y*side+x]=sum;
  }
  for (let i=side;i<plane-side;i++)
    vector[plane+i]=Math.hypot(vector[i-1]-vector[i+1],vector[i-side]-vector[i+side]);
  unit(vector.subarray(0,plane));
  unit(vector.subarray(plane));
  return unit(vector);
}

export function similarity(a,b) {
  let sum=0;
  for (let i=0;i<a.length;i++) sum+=a[i]*b[i];
  return Math.min(1,sum);
}
export function quantize(vector) {
  let max=0;
  for (const v of vector) max=Math.max(max,v);
  return Uint8Array.from(vector,v=>Math.round(v*255/(max||1)));
}
export const unpack=bytes=>unit(Float32Array.from(bytes));

export function itemScope(item) {
  const sub=subcategoryKey(item);
  return sub ? item.cat+'/'+sub : item.cat;
}

export function inScope(item,scope) {
  return !scope || scope===item.cat || scope===itemScope(item);
}

// Each candidate is one kind, even if several rarity variants have icons.
export function match(cell,library,scope,templates=[]) {
  const candidates=library.filter(entry=>scope?inScope(entry.item,scope):entry.wide===cell.wide);
  const byId=templates.length?new Map(candidates.map(({item})=>[item.id,item])):null;
  let learned;
  for (const t of templates) {
    const item=byId.get(t.id);
    if (!item || cell.rar && item.rar && (t.observed??item.rar)!==cell.rar) continue;
    const score=similarity(cell.vector,t.vector);
    if (score>=limits.learned && (!learned || score>=learned.score)) learned={item,score};
  }
  if (learned) return {
    choices:[{...learned,variants:[learned.item]}],item:learned.item,
    score:learned.score,margin:null,high:true,learned:true
  };
  const kinds=new Map();
  for (const {item,vector} of candidates) {
    const key=item.en.trim();
    if (!kinds.has(key)) kinds.set(key,{variants:[],score:-1});
    const group=kinds.get(key);
    group.variants.push(item);
    if (vector) group.score=Math.max(group.score,similarity(cell.vector,vector));
  }
  const ranked=[...kinds.values()].filter(g=>g.score>=0).sort((a,b)=>b.score-a.score);
  for (const g of ranked) {
    g.item=g.variants.find(i=>i.rar===cell.rar) || g.variants.find(isDefault);
  }
  let thresholds=limits,agree=true,modelVersion,missingGroups;
  if(cell.model) {
    const {vec,gallery,fusion}=cell.model;
    const scores=new Map();
    for(const ref of gallery) {
      // The manual candidates already account for scope, slot shape and decoded icons.
      const name=ref.en.trim();
      const group=kinds.get(name);
      if(!group || group.score<0) continue;
      scores.set(name,Math.max(scores.get(name)??-Infinity,similarity(vec,ref.vec)));
    }
    // Never rank raw icon scores alongside fused scores for a subset of the groups.
    if(scores.size!==ranked.length) {
      missingGroups=ranked.map(g=>g.variants[0].en.trim()).filter(name=>!scores.has(name));
    } else if(ranked.length) {
      modelVersion=cell.model.version;
      const manual=ranked[0];
      const w=fusion.weight??.5;
      let best=-Infinity,winner;
      for(const group of ranked) {
        const cosine=scores.get(group.variants[0].en.trim());
        if(cosine>best) { best=cosine;winner=group; }
        group.score=w*cosine+(1-w)*group.score;
      }
      ranked.sort((a,b)=>b.score-a.score);
      agree=manual===winner && winner===ranked[0];
      thresholds={score:fusion.high??limits.score,margin:fusion.margin??limits.margin};
    }
  }
  const top=ranked[0], score=top?.score??0, margin=score-(ranked[1]?.score??0);
  const high=!!top?.item && agree && score>=thresholds.score && margin>=thresholds.margin;
  return {choices:ranked.slice(0,3),item:top?.item,score,margin,high,learned:false,
    ...(modelVersion?{modelVersion}:{}),...(missingGroups?{missingGroups}:{})};
}
