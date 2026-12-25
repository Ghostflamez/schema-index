import {categories,subcategories} from '../config.js';

const english={weapon:'Weapons',weapon_mod:'Weapon Mods',implant:'Implants',core:'Cores',
  backpack:'Backpacks',consumable:'Consumables',equipment:'Equipment',key:'Keys'};
export const titles=[];
for (const [key,label] of Object.entries(categories)) {
  titles.push({key,label,aliases:[label,english[key],english[key].replace(/s$/,'')]});
  for (const [sub,name] of Object.entries(subcategories[key] || {})) {
    const aliases=[name,sub];
    let title=name;
    if (key==='weapon_mod') {
      if (!name.endsWith('模组')) title+='模组';
      const words=[sub];
      if (sub==='muzzle') words.push('barrel');
      if (sub==='special') words.push('weapon-specific');
      for (const word of words) aliases.push(word,word+' Mods','Weapon '+word+' Mods','Weapon '+word);
    } else if (key==='implant') {
      title+='植入物';
      aliases.push(sub+' Implants',sub+' Implant',sub+'s Implants');
    } else {
      title+='外壳';
      aliases.push(name+'核心',name+'外壳核心',sub+' Cores',sub+' Shell');
    }
    titles.push({key:key+'/'+sub,label:title,aliases:[title,...aliases]});
  }
}

const clean=s=>s.toLowerCase().replace(/[^a-z0-9一-龥]/g,'');
function distance(a,b) {
  let row=Array.from({length:b.length+1},(_,i)=>i);
  for (let i=0;i<a.length;i++) {
    const next=[i+1];
    for (let j=0;j<b.length;j++)
      next.push(Math.min(row[j+1]+1,next[j]+1,row[j]+Number(a[i]!==b[j])));
    row=next;
  }
  return row[b.length];
}
export function titleScope(text) {
  const input=clean(text).slice(0,80);
  const ranked=titles.map(({key,aliases})=>{
    const score=Math.max(...aliases.map(clean).map(a=>1-distance(input,a)/Math.max(input.length,a.length)));
    return {key,score};
  }).sort((a,b)=>b.score-a.score);
  return ranked[0].score>=.72 && ranked[0].score-ranked[1].score>.025 ? ranked[0].key : '';
}
