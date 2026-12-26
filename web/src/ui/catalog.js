import { t, english } from '../i18n.js';
import { groupTitle, categories, subcategories, subcategoryKey, subcategoryLabels, code, descriptions,
  isDefault, rarities, rarityColor, tiers } from '../config.js';
import { originalLabel, chineseEffect, el, span, symbol, categoryIcon, button, closeButton } from './common.js';
import { prefersReducedMotion } from '../motion.js';
import { resources } from '../api/index.js';
import { hasFilters, highlights, normalize, schemaGroup, schemaLabels, unavailable } from '../search.js';
import { isLegacy, isGone, manualReview, manualSchema } from '../store.js';
import { reviewSection } from './review.js';
import { appendImplant } from './implants.js';

export const nameOf = (item,state) => english() ? item.en : state.names[item.id] || item.zh || item.en;
const failed=new WeakMap();
export function retryIcons(urls) {
  for(const box of document.querySelectorAll('.fallback')) {
    const entry=failed.get(box);
    if(entry && (!urls || urls.has(new URL(entry.path,document.baseURI).href))) entry.retry();
  }
}
export function art(item) {
  const box = span('art');
  const fallback = () => {
    box.classList.add('fallback');
    box.title=t('catalog.icon');
    box.replaceChildren(categoryIcon(item.cat));
    if(item.icon) failed.set(box,{path:item.icon,retry:load});
  };
  function load() {
    const retry=failed.delete(box);
    const img = el('img');
    img.alt = '';
    if(!retry) img.loading = 'lazy';
    img.onerror = fallback;
    if(retry) img.onload=()=>{
      box.classList.remove('fallback');
      box.title='';
      box.replaceChildren(img);
    };
    img.src = item.icon;
    if(!retry) box.append(img);
  }
  if(item.icon) load();
  else fallback();
  return box;
}
function mark(parent, text, query, english = false) {
  if (english) parent.lang = 'en';
  let offset = 0;
  if (query) {
    for (const [start,end] of highlights(text,query,english)) {
      if (start > offset) parent.append(span('',text.slice(offset,start)));
      if (end > offset) parent.append(el('mark','',text.slice(Math.max(offset,start),end)));
      offset = Math.max(offset,end);
    }
  }
  parent.append(span('',text.slice(offset)));
  return parent;
}
function labels(item,state) {
  const tags = [];
  if (!english() && state.names[item.id]) tags.push(span('badge',t('common.custom')));
  else if (!english() && !item.zh) tags.push(span('badge',t('catalog.untranslated')));
  if (isLegacy(state,item)) tags.push(span('badge',t('catalog.legacy')));
  if (manualSchema(state,item)) tags.push(span('badge availability',t('common.schema')));
  if (unavailable(item,state)) tags.push(span('badge availability',schemaLabels[schemaGroup(item,state)]));
  if (isGone(state,item)) tags.push(span('badge gone',t('catalog.gone')));
  if (manualReview(state,item)) tags.push(span('badge manual',t('common.manual')));
  return tags;
}
function tier(item) {
  return span('tier ' + item.tier, (item.tier === 'confirmed' ? '✓ ' : '') + tiers[item.tier]);
}
function decorate(node,item,state) {
  node.style.setProperty('--rarity',rarityColor(item.rar));
  node.classList.toggle('legacy',isLegacy(state,item));
  node.classList.toggle('unavailable',unavailable(item,state) || isGone(state,item));
}
function identity(item,state,query) {
  const name = nameOf(item,state);
  const copy = span('identity');
  const title = span('title');
  const number = code(item.no,item.tier);
  const numberQuery = normalize(query).match(isDefault(item) ? /^def0*(\d+)$/ : /^(?:sch)?0*(\d+)$/);
  const numberText = numberQuery && Number(numberQuery[1]) === item.no ? String(item.no) : query;
  const no = mark(span('number mono'),number,normalize(query) === normalize(number) ? query : numberText);
  title.append(mark(span('name truncate'),name,query,name === item.en),...labels(item,state),no);
  const meta = span('meta');
  if (!english()) meta.append(mark(span('english truncate'),item.en,query,true));
  meta.append(
    span('rarity',rarities[item.rar]),span('category',categories[item.cat]));
  if (!english() && !isDefault(item)) meta.append(tier(item));
  copy.append(title,meta);
  return copy;
}
function updateOwned(row,item,state) {
  if (isDefault(item)) return;
  const owned = Object.hasOwn(state.owned,item.id);
  const toggle = row.querySelector('.owned-toggle');
  const name = nameOf(item,state);
  row.classList.toggle('owned',owned);
  toggle.setAttribute('aria-pressed',String(owned));
  toggle.setAttribute('aria-label',owned ? t('catalog.unmark') + name : t('catalog.mark',name));
  toggle.lastChild.textContent = owned ? t('common.owned') : t('common.missing');
}
function variants(row,group,state) {
  if(group.length<2) return;
  const track=span('rar-track');
  track.setAttribute('aria-hidden','true');
  for(const item of group) {
    const owned=Object.hasOwn(state.owned,item.id);
    const cell=span(owned?'lit':'');
    cell.style.setProperty('--cell',rarityColor(item.rar));
    cell.title=rarities[item.rar]+' · '+(owned?t('common.owned'):t('common.missing'));
    track.append(cell);
  }
  row.querySelector('.identity').append(track);
}
function rowOf(item,state,query,group) {
  const row = el('li','item');
  row.dataset.id = item.id;
  decorate(row,item,state);
  const open = button('','open');
  open.append(art(item),identity(item,state,query));
  open.title = english() ? item.en : nameOf(item,state) + ' · ' + item.en;
  if (isDefault(item)) {
    row.classList.add('default-item');
    row.append(open,span('default-label',tiers.default));
    return row;
  }
  const toggle = button('','owned-toggle');
  const box = span('box');
  box.append(symbol('check'));
  toggle.append(box,span('state-label'));
  row.append(open,toggle);
  updateOwned(row,item,state);
  variants(row,group,state);
  return row;
}
function quick(item,state,query,actions,previous) {
  const unlocked = isDefault(item);
  const owned = !unlocked && Object.hasOwn(state.owned,item.id);
  const panel = el('div','quick' + (unlocked ? ' default-item' : owned ? ' owned' : ''));
  panel.dataset.quick=item.id;
  if(owned && previous?.dataset.quick===item.id && !previous.matches('.owned')) panel.classList.add('revealed');
  decorate(panel,item,state);
  const title = el('div','quick-status');
  if (unlocked) title.append(span('t-display','DEFAULT'),span('',t('catalog.unlocked')));
  else title.append(span('t-display',owned ? 'OWNED' : 'MISSING'),span('',owned ? t('common.owned') : t('common.missing')));
  const open = button('','open',e => actions.open(item,e.currentTarget));
  open.append(art(item),identity(item,state,query));
  panel.append(title,open);
  if (!unlocked && !owned) panel.append(button(t('common.mark'),'primary',()=>actions.toggle(item),'plus'));
  return panel;
}

function bandCount(cat,stats) {
  return t('filters.ratio',stats.cat[cat]);
}

function band(h,cat,stats) {
  const number=String(Object.keys(categories).indexOf(cat)+1).padStart(2,'0');
  h.title=categories[cat];
  h.replaceChildren(span('band-no',number),categoryIcon(cat),span('band-name',categories[cat]),
    span('band-stripes'),span('band-count',bandCount(cat,stats)));
}

function subgroupTitle(heading,cat,sub,stats) {
  const {owned,total} = stats.sub[cat][sub];
  heading.title=groupTitle(cat,sub);
  heading.replaceChildren(span('subgroup-name',heading.title),
    span('subgroup-count',' · '+t('filters.ratio',{owned,total})));
}

// 保留原有行和按钮，避免改名、切换状态时丢失焦点与滚动锚点。
export function updateRows(root,changed,state,query,stats,members) {
  const affected=new Set();
  for (const item of changed) {
    for(const other of members(item)) affected.add(other);
    const row = root.querySelector('[data-id="' + CSS.escape(item.id) + '"]');
    if (!row) continue;
    decorate(row,item,state);
    const open = row.querySelector('.open');
    open.querySelector('.identity').replaceWith(identity(item,state,query));
    open.title = english() ? item.en : nameOf(item,state) + ' · ' + item.en;
    updateOwned(row,item,state);
  }
  for(const item of affected) {
    const row=root.querySelector('[data-id="'+CSS.escape(item.id)+'"]');
    if(!row) continue;
    row.querySelector('.rar-track')?.remove();
    variants(row,members(item),state);
  }
  for (const h of root.querySelectorAll('.group-title')) h.querySelector('.band-count').textContent =
    bandCount(h.dataset.cat,stats);
  for (const h of root.querySelectorAll('.subgroup-title')) {
    subgroupTitle(h,h.dataset.cat,h.dataset.sub,stats);
  }
}

let frame,observer;
export function renderResults(root,result,state,query,stats,actions,filters,keepPosition = false,onComplete) {
  cancelAnimationFrame(frame);
  observer?.disconnect();
  if(typeof IntersectionObserver!=='undefined' && !prefersReducedMotion()) {
    observer=new IntersectionObserver((entries,watch)=>{
      for(const entry of entries) if(entry.isIntersecting) {
        entry.target.classList.add('sweep');
        watch.unobserve(entry.target);
      }
    });
  }
  const { items, hidden, hiddenUnavailable } = result;
  // 删除节点会使页面暂时变矮。先记录原渲染范围，确保首批覆盖之前的视口。
  const firstBatch = keepPosition ? Math.max(24,root.querySelectorAll('li').length) : 24;
  const previous=items.length===1 && root.querySelector('.quick');
  root.replaceChildren();
  if (items.length === 1) root.append(quick(items[0],state,query,actions,previous));
  if (!items.length) {
    const empty = el('div','empty');
    if (filters.status === 'owned' && !stats.all.owned && !query && !hidden) {
      empty.append(el('strong','t-display','0/' + stats.all.total),el('p','',t('catalog.start')),
        button(t('catalog.begin'),'primary',actions.reset));
    } else {
      empty.append(el('strong','mono','NO MATCH // 0'),el('p','',query ? t('catalog.noResult',query) : t('catalog.empty')),
        el('p','muted',t('catalog.try')));
      if (hasFilters(filters)) empty.append(button(t('app.filters'),'secondary',actions.resetFilters));
      else if (query) empty.append(button(t('app.clear'),'secondary',actions.clearSearch));
    }
    root.append(empty);
  }
  // Build the visible portion immediately. A new keystroke cancels unfinished batches.
  let i = 0, last, lastSub, group, list;
  function batch() {
    const end = Math.min(items.length,i + (i ? 60 : firstBatch));
    for (; i < end; i++) {
      const item = items[i];
      if (last !== item.cat) {
        last = item.cat;
        group = el('section','group');
        const h = el('h3','group-title');
        band(h,last,actions.stats());
        observer?.observe(h);
        h.dataset.cat = last;
        group.append(h);
        root.append(group);
        list = null;
      }
      const sub = subcategoryKey(item);
      if (!list || sub !== lastSub) {
        lastSub = sub;
        list = el('ul');
        if (sub) {
          const section = el('section','subgroup');
          const heading = el('h4','subgroup-title');
          subgroupTitle(heading,last,sub,actions.stats());
          heading.dataset.cat = last;
          heading.dataset.sub = sub;
          section.append(heading,list);
          group.append(section);
        } else group.append(list);
      }
      const row = rowOf(item,actions.state(),query,actions.members(item));
      if (item.id === actions.selected()) row.classList.add('selected');
      list.append(row);
    }
    if (i < items.length) frame = requestAnimationFrame(batch);
    else {
      if (hidden) root.append(button(t('catalog.hiddenOld',hidden),'secondary reveal',actions.reveal));
      if (hiddenUnavailable) root.append(button(t('catalog.hidden',hiddenUnavailable),
        'secondary reveal reveal-unavailable',actions.revealUnavailable));
      if (result.hiddenGone) root.append(button(t('catalog.hiddenGone',result.hiddenGone),
        'secondary reveal reveal-gone',actions.revealGone));
      onComplete?.();
    }
  }
  batch();
}

export function detail(root,item,state,actions,close) {
  const panel = el('article','detail');
  decorate(panel,item,state);
  const head = el('div','detail-head');
  head.append(span('mono',code(item.no,item.tier)),tier(item));
  if (close) {
    const dismiss=closeButton(close);
    dismiss.dataset.action='close';
    head.append(dismiss);
  }
  const visual = el('div','visual');
  visual.dataset.visual=item.id;
  if(!isDefault(item) && !Object.hasOwn(state.owned,item.id)) visual.classList.add('unowned');
  else if(root.querySelector('.unowned')?.dataset.visual===item.id) visual.classList.add('revealed');
  visual.append(art(item));
  const info = el('div','info');
  const title = el('h2','detail-title');
  const name=nameOf(item,state);
  if (name === item.en) title.lang = 'en';
  title.append(span('detail-name',name),...labels(item,state));
  const subtitle = span('english',english() ? state.names[item.id] || item.zh : item.en);
  subtitle.lang = english() ? 'zh-CN' : 'en';
  if (english() && state.names[item.id]) subtitle.append(originalLabel());
  const type = el('div','type');
  const key = subcategoryKey(item);
  const sub = key ? subcategories[item.cat][key] + (!english() && item.cat === 'core' ? subcategoryLabels.core : '')
    : item.id==='weapon-v17-flamethrower' ? t('weapon.flamethrower')
    : english() ? item.sub : item.type_zh || item.sub;
  const category = span('type-category',categories[item.cat] + (sub ? ' · ' + sub : ''));
  category.prepend(categoryIcon(item.cat));
  type.append(span('rarity',rarities[item.rar]),category);
  info.append(title,subtitle,type);
  if (isDefault(item)) {
    info.append(el('p','default-note',descriptions.default));
  } else {
    const owned = Object.hasOwn(state.owned,item.id);
    if (isGone(state,item)) info.append(el('p','default-note',t('catalog.notCounted')));
    if (item.sch_reason) {
      info.append(el('p','schema-reason',english()?item.sch_reason_en:item.sch_reason),el('p','muted',t('catalog.build') + actions.schemaBuild));
      if (manualSchema(state,item)) info.append(el('p','default-note',t('common.added')));
      else if (owned) info.append(el('p','default-note',t('catalog.retained')));
    }
    const changeOwned = button(owned ? t('catalog.remove') : t('common.mark'),owned ? 'secondary' : 'primary',
      () => actions.toggle(item),owned ? 'check' : 'plus');
    changeOwned.dataset.action = 'own';
    info.append(changeOwned);
  }
  const tools = el('div','pair');
  const old = isLegacy(state,item);
  const legacy = button(old ? t('catalog.removeLegacy') : t('catalog.setLegacy'),'secondary',()=>actions.legacy(item),'archive');
  legacy.dataset.action = 'old';
  const edit = button(t('common.edit'),'secondary',e=>actions.edit(item,e.currentTarget),'edit');
  edit.dataset.action = 'edit';
  tools.append(legacy,edit);
  info.append(tools);
  const members = actions.members(item);
  if (members.length > 1) {
    const links = el('div','variants');
    for (const member of members) {
      const current = member.id === item.id;
      const owned = Object.hasOwn(state.owned,member.id);
      const link = button('','variant',current ? null : e=>actions.switchDetail(member,e.currentTarget));
      link.dataset.action='variant-'+member.no;
      // 鼠标按下（含触摸合成的鼠标事件）会先于 click 聚焦旧按钮，可能带动详情滚动。
      link.onmousedown = e => { if (e.button === 0) e.preventDefault(); };
      if (current) link.setAttribute('aria-current','true');
      const swatch = span('swatch');
      swatch.style.backgroundColor = rarityColor(member.rar);
      link.append(swatch,span('',rarities[member.rar]),span(owned ? 'signal' : 'muted',owned ? t('catalog.check') : t('common.missing')));
      links.append(link);
    }
    info.append(el('h3','subhead',t('catalog.variants')),links);
  }
  if (item.cat === 'implant') {
    appendImplant(info,item,state,nameOf(item,state),actions);
  } else if (item.eff_zh || item.eff_en) {
    info.append(el('h3','subhead',t('catalog.effect')));
    if (!english() && item.eff_zh) info.append(el('p','effect',item.eff_zh));
    if (item.eff_en) {
      const effect = el('p',english()?'effect':'muted effect',item.eff_en);
      effect.lang = 'en';
      info.append(effect);
    }
  }
  if (english() && item.cat!=='implant' && item.eff_zh) info.append(chineseEffect(item.eff_zh));
  if (!isDefault(item)) info.append(el('h3','subhead',t('catalog.tier')),el('p','muted',descriptions[item.tier]));
  if (item.conf === 'medium' || item.conf === 'low') info.append(el('p','caution',t('catalog.uncertain')));
  const sources = el('details','sources');
  sources.append(el('summary','',t('catalog.sources',item.src.length)));
  for (const url of item.src) {
    if (!/^https?:\/\//i.test(url)) {
      sources.append(el('p','muted',url));
      continue;
    }
    const a = el('a','',new URL(url).hostname);
    if(resources.mode!=='local') a.href = url;
    a.title = url;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    a.append(symbol('arrow'));
    sources.append(a);
  }
  info.append(sources);
  if (item.sch && actions.review) {
    const prior = root.querySelector('.review-section');
    info.append(reviewSection(item,state,actions,prior?.dataset.id===item.id && prior.querySelector('details')?.open));
  }
  panel.append(head,visual,info);
  const active = root.contains(document.activeElement) && document.activeElement.dataset.action;
  const expanded = root.querySelector('.sources')?.open;
  const chinese = root.querySelector('.chinese-effect')?.open && root.querySelector('.visual')?.dataset.visual===item.id;
  root.replaceChildren(panel);
  if (active) panel.querySelector('[data-action="' + active + '"]')?.focus({preventScroll:true});
  if (expanded) sources.open = true;
  if (chinese && panel.querySelector('.chinese-effect')) panel.querySelector('.chinese-effect').open=true;
}
