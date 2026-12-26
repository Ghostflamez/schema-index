import { t, english, dateText, msg } from '../i18n.js';
import { originalLabel, live, button, el, modal, span } from './common.js';
import { categories, code, rarities } from '../config.js';
import { reviewGroups } from '../search.js';
import { canAddSchema, hasSchema, manualSchema, manualReview, isGone, isUnobtainable } from '../store.js';
import translations from '../i18n/review.js';

const basisLines = entry => english()?entry.basis.map(line=>translations.lines[line]):entry.basis;
const suggestions = () => ({unknown:t('review.unknown'), absent:t('review.absent'), present:t('review.present')});
const groups = () => ({...suggestions(), absent:t('review.suggestAbsent'), manual:t('review.manual')});
const verdicts = () => english()?translations.verdicts:{absent:t('review.removed'), confirmed:t('review.present'), info:t('review.info')};

// 详情与清单共享一次请求。失败后可以重试，重绘已加载的详情时保持同步布局。
export function reviewSource() {
  let entries, pending;
  return (root,display) => {
    function load() {
      if (entries) return display(entries);
      root.replaceChildren(el('p','muted',msg('review.loading')));
      pending ??= fetch(new URL('../../data/review.json',import.meta.url)).then(async res=>{
        if (!res.ok) throw Error();
        const data=await res.json();
        if (!data.items || Array.isArray(data.items)) throw Error();
        return entries=data.items;
      });
      pending.then(display,()=>{
        pending=undefined;
        root.replaceChildren(el('p','muted',msg('review.failure')),button(msg('common.retry'),'secondary',load));
      });
    }
    load();
  };
}

function controls(root,item,state,actions,quick=false) {
  const added=manualSchema(state,item), gone=isGone(state,item), blocked=isUnobtainable(state,item);
  const status=gone?t('common.gone'):blocked?t('common.unobtainable'):added && quick?t('common.added'):'';
  if (status || quick) root.append(span(quick?'muted':'review-status',status || t('review.unmarked')));
  function toggle(field,label,marked,cancel=t('review.undo')) {
    const b=button(marked?cancel:label,'secondary review-toggle',()=>actions.markReview(item,field,!marked));
    b.dataset.action=field;
    b.setAttribute('aria-pressed',String(marked));
    root.append(b);
  }
  if (canAddSchema(item)) {
    toggle('gone',t('common.gone'),gone);
    toggle('hasSchema',t('common.schema'),added,t('review.undoSchema'));
  }
  if (hasSchema(state,item)) {
    toggle('unobtainable',quick?t('common.unobtainable'):t('review.mark'),blocked);
  }
  if (manualReview(state,item)) {
    const reset=button(t('review.reset'),'secondary',()=>actions.markReview(item,'reset'));
    reset.dataset.action='reset';
    root.append(reset);
  }
}

function evidenceList(evidence,open) {
  const details=el('details','review-evidence');
  details.open=!!open;
  details.append(el('summary','',t('review.evidence',evidence.length)));
  for(const {verdict,date,note,url} of evidence) {
    const entry=el('div','review-source');
    const memo=el('p','',note);
    memo.lang='zh-CN';
    entry.append(el('strong','',verdicts()[verdict] || t('review.info')),
      span('muted',date?dateText(date):t('review.noDate')),originalLabel(),memo);
    const source=/^https?:\/\//i.test(url) && URL.canParse(url);
    // 实机确认的来源是文字说明，文中引用的社区页面仅作对照。
    if (!source) entry.append(span('muted',url || t('review.noLink')));
    const href=source ? url : note.match(/https?:\/\/[^\s，。）」]+/i)?.[0];
    if (href && URL.canParse(href)) {
      const link=el('a','',(source?t('review.source'):t('review.link'))+' · '+new URL(href).hostname);
      link.href=href;
      link.target='_blank';
      link.rel='noopener noreferrer';
      entry.append(link);
    }
    details.append(entry);
  }
  return details;
}

export function reviewSection(item,state,actions,expanded) {
  const root=el('section','review-section');
  root.dataset.id=item.id;
  const heading=el('h3','subhead',t('review.review'));
  const manual=manualReview(state,item);
  if (manual) heading.append(span('badge manual',t('common.manual')));
  const basis=el('div','review-basis');
  actions.review(basis,entries=>{
    const entry=entries[item.id];
    if (!entry) return basis.replaceChildren(el('p','muted',t('review.empty')));
    const reasons=el('ul');
    for(const line of basisLines(entry)) reasons.append(el('li','',line));
    basis.replaceChildren(el('strong','',t('review.suggest')+suggestions()[entry.suggest]),reasons);
    if (entry.evidence?.length) basis.append(evidenceList(entry.evidence,expanded));
  });
  root.append(heading,basis);
  controls(root,item,state,actions);
  return root;
}

function reviewRow(item,entry,state,actions) {
  const row=el('div','review-row');
  row.dataset.id=item.id;
  const open=button('','review-open',e=>actions.open(item,e.currentTarget));
  const name=english()?item.en:state.names[item.id] || item.zh || item.en;
  open.append(span('mono',code(item.no,item.tier)),el('strong','',name),
    span('muted',[rarities[item.rar],categories[item.cat],!english() && suggestions()[entry.suggest]].filter(Boolean).join(' · ')),
    span('review-abstract',basisLines(entry).join(english()?'. ':'；')));
  const control=el('div','review-control');
  controls(control,item,state,actions,true);
  row.append(open,control);
  return row;
}

export function reviewList(index,actions) {
  const {content:root}=modal(msg('app.review'),'');
  root.classList.add('review-list');
  const tools=el('div','review-tools'), scopes=el('div','review-scopes'), tabs=el('div','review-groups');
  const query=el('input','review-query'), rows=el('div','review-rows');
  query.type='search';
  live(query,()=>{
    query.placeholder=t('review.placeholder');
    query.setAttribute('aria-label',t('review.search'));
  });
  let scope='item', group='', entries;
  function refresh(reset=false) {
    if (!entries) return;
    const top=reset?0:root.scrollTop;
    const active=document.activeElement;
    const prior=active?.closest('.review-row');
    const buckets=reviewGroups(index,entries,actions.state(),scope,query.value);
    for (const b of scopes.children) b.setAttribute('aria-pressed',String(b.dataset.scope===scope));
    const sections=[];
    for(const b of tabs.children) {
      const k=b.dataset.group, list=buckets[k];
      b.textContent=groups()[k]+' '+list.length;
      b.setAttribute('aria-pressed',String(group===k));
      if(!list.length || (group && group!==k)) continue;
      const section=el('section');
      section.append(el('h3','subhead',b.textContent));
      for(const item of list) section.append(reviewRow(item,entries[item.id],actions.state(),actions));
      sections.push(section);
    }
    rows.replaceChildren(...(sections.length?sections:[el('p','empty',t('review.noMatch'))]));
    if(prior) {
      const row=rows.querySelector('[data-id="'+CSS.escape(prior.dataset.id)+'"]');
      const target=active.matches('.review-open')?'.review-open':'[data-action="'+active.dataset.action+'"]';
      (row?.querySelector(target) || row?.querySelector('.review-toggle') || query)
        .focus({preventScroll:true});
    }
    root.scrollTop=top;
  }
  for(const k of ['schema','item','all']) {
    const b=button(msg('common.'+ (k==='item'?'none':k)),'secondary',()=>{scope=k;group='';refresh(true);});
    b.dataset.scope=k;
    scopes.append(b);
  }
  for(const [k,label] of Object.entries(groups())) {
    const b=button(label,'secondary',()=>{group=group===k?'':k;refresh(true);});
    b.dataset.group=k;
    tabs.append(b);
  }
  query.oninput=()=>refresh(true);
  tools.append(scopes,query,tabs);
  root.append(tools,rows);
  actions.review(rows,data=>{entries=data;refresh();});
  return {root,refresh};
}
