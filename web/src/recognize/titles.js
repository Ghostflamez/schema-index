import {categories,subcategories,groupTitle} from '../config.js';
import {t,english} from '../i18n.js';

export const titles=[];
for (const key of Object.keys(categories)) {
  const label=t('categories.'+key,undefined,'zh');
  const full=t('categories.'+key,undefined,'en');
  titles.push({key,get label(){return categories[key];},aliases:[label,full,full.replace(/s$/,'')]});
  for (const sub of Object.keys(subcategories[key] || {})) {
    const name=groupTitle(key,sub,'zh');
    const full=groupTitle(key,sub,'en');
    const aliases=[name,sub,full];
    let title=name;
    if (key==='weapon_mod') {
      if (!name.endsWith('模组')) title+='模组';
      const words=[sub];
      if (sub==='muzzle') words.push('barrel');
      if (sub==='special') {
        words.push('weapon-specific','buttstock','stock');
        aliases.push('武器枪托模组','枪托模组');
      }
      for (const word of words) aliases.push(word,word+' Mods','Weapon '+word+' Mods','Weapon '+word);
    } else if (key==='implant') {
      title+='植入物';
      aliases.push(sub+' Implants',sub+' Implant',sub+'s Implants');
    } else {
      title+='外壳';
      aliases.push(name+'核心',name+'外壳核心',sub+' Cores',sub+' Shell');
    }
    titles.push({key:key+'/'+sub,get label(){return english()?full:title;},aliases:[title,...aliases]});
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
