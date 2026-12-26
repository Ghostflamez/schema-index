import { t, percentText, labels, msg } from '../i18n.js';
import { shortCategory, groups, groupLabels, rarityColor, subcategories, subcategoryLabels } from '../config.js';
import { live, translateTree, el, span, categoryIcon, button, $ } from './common.js';
import { hasFilters, schemaLabels } from '../search.js';
import { isLegacy } from '../store.js';
import { prefersReducedMotion } from '../motion.js';

export function filtersPanel(change, defaultItems) {
  const root = $('#filters');
  const strip = el('div','filter-strip');
  root.append(strip);
  const choices = { status:labels('common',['all','owned','missing']), ...groups };
  function options(field,labels,cat) {
    const section = el('div','options ' + field);
    const title = () => cat ? subcategoryLabels[cat] : field === 'sch' ? t('filters.schema') : groupLabels[field];
    section.setAttribute('role','group');
    live(section,()=>section.setAttribute('aria-label',title() || t('filters.owned')));
    if (title()) section.append(el(cat ? 'h4' : 'h3','filter-title',title));
    for (const value of Object.keys(labels)) {
      const b = button('','chip',()=>change(field,value,cat));
      b.dataset.field = field;
      b.dataset.value = value;
      if (cat) b.dataset.cat = cat;
      const inner = span('chip-body');
      if (field === 'cat' || (field === 'status' && value === 'all')) inner.append(categoryIcon(value));
      if (field === 'rar') {
        const swatch = span('swatch');
        swatch.style.backgroundColor = rarityColor(value);
        inner.append(swatch);
      }
      inner.append(span('chip-label',()=>field==='cat'?shortCategory(value):labels[value]));
      if (field === 'cat' || field === 'sub') inner.append(span('qty mono'));
      b.append(inner);
      section.append(b);
    }
    return section;
  }
  for (const [field,labels] of Object.entries(choices)) strip.append(options(field,labels));
  const schemaOptions = options('sch',schemaLabels);
  const desktop = matchMedia('(min-width: 768px)');
  const panels = Object.entries(subcategories).map(([cat,labels])=>{
    const parent = strip.querySelector('[data-value="' + cat + '"]');
    const panel = options('sub',labels,cat);
    panel.id = 'subfilters-' + cat;
    return { cat, parent, panel };
  });
  // 同一组按钮在手机上独立横滑，在桌面上紧跟父类别。更新计数时不移动节点。
  function positionPanels() {
    let count = 0;
    for (const {parent,panel,active} of panels) {
      if (!active) {
        panel.remove();
        continue;
      }
      count++;
      if (desktop.matches) parent.after(panel);
      else root.append(panel);
    }
    document.documentElement.style.setProperty('--sub-rows',String(count));
  }
  desktop.addEventListener('change',positionPanels);
  const sync = () => {
    strip.classList.toggle('more',strip.scrollWidth > strip.clientWidth + strip.scrollLeft + 2);
  };
  strip.onscroll = sync;
  new ResizeObserver(sync).observe(strip);
  let language=document.documentElement.lang;
  return (filters,stats,state) => {
    if (language!==document.documentElement.lang) {
      language=document.documentElement.lang;
      translateTree(strip);
      translateTree(schemaOptions);
      for(const {panel} of panels) translateTree(panel);
      sync();
    }
    if (!state.settings.showUnavailable) schemaOptions.remove();
    else if (!schemaOptions.isConnected) strip.append(schemaOptions);
    let changed = false;
    for (const entry of panels) {
      const active = filters.cat.includes(entry.cat);
      if (active === entry.active) continue;
      entry.active = active;
      entry.parent.setAttribute('aria-expanded',String(active));
      if (!active) entry.panel.scrollLeft = 0;
      changed = true;
    }
    if (changed) positionPanels();
    for (const b of root.querySelectorAll('.chip')) {
      const {field,value,cat} = b.dataset;
      const pressed = field === 'status' ? filters.status === value
        : (field === 'sub' ? filters.sub[cat] : filters[field]).includes(value);
      b.setAttribute('aria-pressed',String(pressed));
      if (field === 'sub') b.querySelector('.qty').textContent = '[' + stats.sub[cat][value].total + ']';
      if (field === 'cat') {
        // 类别计数包含可浏览的默认武器，进度条只统计方案。
        const extra = filters.status !== 'all' ? 0 : defaultItems.filter(item => item.cat === value &&
          (state.settings.showLegacy || !isLegacy(state,item))).length;
        b.querySelector('.qty').textContent = '[' + (stats.cat[value].total + extra) + ']';
      }
    }
    $('#clear').hidden = !hasFilters(filters);
  };
}

function percent(pair) {
  return pair.total ? pair.owned / pair.total * 100 : 0;
}

export function barcode(owned) {
  let seed=2166136261;
  for(const ch of Object.keys(owned).sort().join('|')) seed=Math.imul(seed^ch.charCodeAt(0),16777619);
  const svg=tag=>document.createElementNS('http://www.w3.org/2000/svg',tag);
  const bars=svg('svg');
  bars.setAttribute('viewBox','0 0 128 20');
  bars.setAttribute('preserveAspectRatio','none');
  bars.setAttribute('aria-hidden','true');
  bars.setAttribute('shape-rendering','crispEdges');
  for(let x=0;x<128;) {
    seed=Math.imul(seed,1664525)+1013904223;
    const width=1+(seed>>>30);
    const rect=svg('rect');
    rect.setAttribute('x',x);
    rect.setAttribute('width',width);
    rect.setAttribute('height',20);
    bars.append(rect);
    x+=width+1+((seed>>>27)%3);
  }
  return bars;
}

const codes={weapon:'WPN',weapon_mod:'MOD',implant:'IMP',core:'CORE',backpack:'PACK',consumable:'CON',equipment:'EQP',key:'KEY'};
export function paper(mode,change) {
  const card=$('#summary'),machine=$('#machine');
  const status=span('record-state',mode==='static'?'LOCAL':'ON FILE');
  const title=span('paper-label',msg('filters.label'));
  const header=span('paper-head');
  header.append(title,status);
  const number=span('t-display paper-number'),total=span('paper-total'),rate=span('paper-rate');
  const values=span('paper-values');
  values.append(number,total,rate);
  const marks=span('paper-marks'),squares=span('paper-squares'),categories=span('paper-cats');
  const buttons=Object.entries(codes).map(([cat,code])=>{
    const b=button('','paper-cat',()=>change('cat',cat));
    b.dataset.cat=cat;
    const count=span('');
    b.append(span('',code),count);
    categories.append(b);
    return {b,cat,count};
  });
  machine.append(marks,squares,categories);
  $('#paper').onclick=e=>{if(!e.target.closest('button')) card.click();};
  let last,frame;
  return {
    pending(value) { status.textContent=mode==='static'?'LOCAL':value?'SYNC':'ON FILE'; },
    render(stats,filtered,ownedIds,filters) {
      const pair=filtered.all;
      total.textContent='/ '+pair.total;
      rate.textContent=percentText(percent(pair)/100);
      card.setAttribute('aria-label',t('filters.open')+pair.owned+' / '+pair.total);
      card.replaceChildren(header,values,meter(pair,t('filters.progress')));
      if(pair.owned!==last) {
        cancelAnimationFrame(frame);
        const previous=last??0;
        last=pair.owned;
        const start=performance.now();
        function decode(now) {
          const step=prefersReducedMotion()?7:Math.min(7,Math.floor(Math.max(0,now-start)/40));
          number.classList.toggle('decoding',step<7);
          number.textContent=step===7?last:Math.round(previous+(last-previous)*step/7);
          if(step<7) frame=requestAnimationFrame(decode);
        }
        if(previous===last) number.textContent=last;
        else decode(start);
      }
      marks.replaceChildren(barcode(ownedIds),span('','SCH-INDEX '+pair.owned+'/'+pair.total));
      squares.replaceChildren();
      for(const [key,label] of Object.entries(groups.rar)) {
        const ratio=filtered.rar[key],box=span('rar-square');
        box.style.setProperty('--share',percent(ratio)+'%');
        box.title=label+' · '+t('filters.ratio',ratio);
        box.setAttribute('role','img');
        box.setAttribute('aria-label',box.title);
        squares.append(box);
      }
      for(const {b,cat,count} of buttons) {
        const {owned,total}=stats.cat[cat];
        count.textContent=String(owned);
        b.title=shortCategory(cat)+' · '+t('filters.ratio',{owned,total});
        b.setAttribute('aria-label',t('filters.filter')+b.title);
        b.setAttribute('aria-pressed',String(filters.cat.includes(cat)));
      }
    }
  };
}
export function meter(pair,label,color) {
  const track = span('progress');
  track.setAttribute('role','progressbar');
  track.setAttribute('aria-label',label);
  track.setAttribute('aria-valuenow',pair.owned);
  track.setAttribute('aria-valuemax',pair.total);
  const fill = span('fill');
  fill.style.width = percent(pair) + '%';
  if (color) fill.style.background = color;
  track.append(fill);
  return track;
}

export function summary(pair) {
  const card = span('summary');
  const values = span('values');
  values.append(span('t-display',pair.owned),span('denominator t-display','/' + pair.total),
    span('percent mono',percentText(percent(pair)/100)));
  card.append(span('t-label','SYMBIOSIS // SCHEMAS'),values,meter(pair,t('filters.total')));
  return card;
}
export function statsPanel(root,stats) {
  live(root,()=>drawStats(root,stats));
}
function drawStats(root,stats) {
  root.replaceChildren(summary(stats.all));
  for (const [field, labels] of Object.entries(groups)) {
    root.append(el('h3','subhead',groupLabels[field]));
    for (const [value,label] of Object.entries(labels)) {
      if (field === 'tier' && value === 'default') continue;
      const pair = stats[field][value];
      const row = el('div','stat');
      const title = span('stat-label',label);
      if (field === 'cat') title.prepend(categoryIcon(value));
      row.append(title,meter(pair,label,field === 'rar' && rarityColor(value)),span('mono',pair.owned + '/' + pair.total));
      root.append(row);
      if (field !== 'cat' || !subcategories[value]) continue;
      for (const [sub,name] of Object.entries(subcategories[value])) {
        const progress = stats.sub[value][sub];
        const child = el('div','stat sub-stat');
        child.append(span('stat-label',name),meter(progress,subcategoryLabels[value] + ' · ' + name),
          span('mono',progress.owned + '/' + progress.total));
        root.append(child);
      }
    }
  }
}
