import { groups, groupLabels, rarityColor } from '../config.js';
import { hasFilters } from '../search.js';
import { isLegacy } from '../store.js';
import { el, span, categoryIcon, button, $ } from './common.js';

export function filtersPanel(change, defaultItems) {
  const root = $('#filters');
  const choices = { status:{ all:'全部',owned:'已拥有',missing:'未拥有' }, ...groups };
  for (const [field,labels] of Object.entries(choices)) {
    const section = el('div','options ' + field);
    section.setAttribute('role','group');
    section.setAttribute('aria-label',groupLabels[field] || '拥有状态');
    if (field !== 'status') section.append(el('h3','filter-title',groupLabels[field]));
    for (const [value,text] of Object.entries(labels)) {
      const b = button('','chip',()=>change(field,value));
      b.dataset.field = field;
      b.dataset.value = value;
      const inner = span('chip-body');
      if (field === 'cat' || (field === 'status' && value === 'all')) inner.append(categoryIcon(value));
      if (field === 'rar') {
        const swatch = span('swatch');
        swatch.style.backgroundColor = rarityColor(value);
        inner.append(swatch);
      }
      inner.append(span('',text));
      if (field === 'cat') inner.append(span('qty mono'));
      b.append(inner);
      section.append(b);
    }
    root.append(section);
  }
  const sync = () => {
    root.classList.toggle('more',root.scrollWidth > root.clientWidth + root.scrollLeft + 2);
  };
  root.onscroll = sync;
  new ResizeObserver(sync).observe(root);
  return (filters,stats,state) => {
    for (const b of root.querySelectorAll('.chip')) {
      const {field,value} = b.dataset;
      const pressed = field === 'status' ? filters.status === value : filters[field].includes(value);
      b.setAttribute('aria-pressed',String(pressed));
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
    }
  }
}
