import { groups, groupLabels, rarityColor, subcategories, subcategoryLabels } from '../config.js';
import { hasFilters } from '../search.js';
import { isLegacy } from '../store.js';
import { el, span, categoryIcon, button, $ } from './common.js';

export function filtersPanel(change, defaultItems) {
  const root = $('#filters');
  const strip = el('div','filter-strip');
  root.append(strip);
  const choices = { status:{ all:'全部',owned:'已拥有',missing:'未拥有' }, ...groups };
  function options(field,labels,cat) {
    const section = el('div','options ' + field);
    const title = cat ? subcategoryLabels[cat] : groupLabels[field];
    section.setAttribute('role','group');
    section.setAttribute('aria-label',title || '拥有状态');
    if (title) section.append(el(cat ? 'h4' : 'h3','filter-title',title));
    for (const [value,text] of Object.entries(labels)) {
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
      inner.append(span('',text));
      if (field === 'cat' || field === 'sub') inner.append(span('qty mono'));
      b.append(inner);
      section.append(b);
    }
    return section;
  }
  for (const [field,labels] of Object.entries(choices)) strip.append(options(field,labels));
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
  return (filters,stats,state) => {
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
    span('percent mono',Math.round(percent(pair)) + '%'));
  card.append(span('t-label','SYMBIOSIS // SCHEMAS'),values,meter(pair,'总进度'));
  return card;
}
export function statsPanel(root,stats) {
  root.append(summary(stats.all));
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
