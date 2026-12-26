import {categories, code, rarities} from '../config.js';
import {reviewGroups} from '../search.js';
import {canAddSchema, hasSchema, manualSchema, manualReview, isGone, isUnobtainable} from '../store.js';
import {button, el, modal, span} from './common.js';

const suggestions = {unknown:'待确认', absent:'有证据不存在', present:'有证据存在'};
const groups = {...suggestions, absent:'建议不存在', manual:'已手动标记'};
const verdicts = {absent:'不存在或已移出掉落', confirmed:'有证据存在', info:'参考资料'};

// 详情与清单共享一次请求。失败后可以重试，重绘已加载的详情时保持同步布局。
export function reviewSource() {
  let entries, pending;
  return (root,display) => {
    function load() {
      if (entries) return display(entries);
      root.replaceChildren(el('p','muted','正在读取校对依据…'));
      pending ??= fetch(new URL('../../data/review.json',import.meta.url)).then(async res=>{
        if (!res.ok) throw Error();
        const data=await res.json();
        if (!data.items || Array.isArray(data.items)) throw Error();
        return entries=data.items;
      });
      pending.then(display,()=>{
        pending=undefined;
        root.replaceChildren(el('p','muted','校对依据暂时无法读取'),button('重试','secondary',load));
      });
    }
    load();
  };
}

function controls(root,item,state,actions,quick=false) {
  const added=manualSchema(state,item), gone=isGone(state,item), blocked=isUnobtainable(state,item);
  const status=gone?'游戏中不存在':blocked?'方案目前拿不到':added && quick?'已手动改为有方案':'';
  if (status || quick) root.append(span(quick?'muted':'review-status',status || '未标记'));
  function toggle(field,label,marked,cancel='取消标记') {
    const b=button(marked?cancel:label,'secondary review-toggle',()=>actions.markReview(item,field,!marked));
    b.dataset.action=field;
    b.setAttribute('aria-pressed',String(marked));
    root.append(b);
  }
  if (canAddSchema(item)) {
    toggle('gone','游戏中不存在',gone);
    toggle('hasSchema','有方案',added,'取消有方案');
  }
  if (hasSchema(state,item)) {
    toggle('unobtainable',quick?'方案目前拿不到':'标记为方案目前拿不到',blocked);
  }
  if (manualReview(state,item)) {
    const reset=button('恢复建议','secondary',()=>actions.markReview(item,'reset'));
    reset.dataset.action='reset';
    root.append(reset);
  }
}

function evidenceList(evidence,open) {
  const details=el('details','review-evidence');
  details.open=!!open;
  details.append(el('summary','','社区证据（'+evidence.length+'）'));
  for(const {verdict,date,note,url} of evidence) {
    const entry=el('div','review-source');
    entry.append(el('strong','',verdicts[verdict] || '参考资料'),span('muted',date || '日期未提供'),el('p','',note));
    const source=/^https?:\/\//i.test(url) && URL.canParse(url);
    // 实机确认的来源是文字说明，文中引用的社区页面仅作对照。
    if (!source) entry.append(span('muted',url || '未提供来源链接'));
    const href=source ? url : note.match(/https?:\/\/[^\s，。）」]+/i)?.[0];
    if (href && URL.canParse(href)) {
      const link=el('a','',(source?'查看来源':'文中链接')+' · '+new URL(href).hostname);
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
  const heading=el('h3','subhead','校对');
  const manual=manualReview(state,item);
  if (manual) heading.append(span('badge manual','手动'));
  const basis=el('div','review-basis');
  actions.review(basis,entries=>{
    const entry=entries[item.id];
    if (!entry) return basis.replaceChildren(el('p','muted','暂无校对依据'));
    const reasons=el('ul');
    for(const line of entry.basis) reasons.append(el('li','',line));
    basis.replaceChildren(el('strong','','建议 · '+suggestions[entry.suggest]),reasons);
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
  const name=state.names[item.id] || item.zh || item.en;
  open.append(span('mono',code(item.no,item.tier)),el('strong','',name),
    span('muted',[rarities[item.rar],categories[item.cat],suggestions[entry.suggest]].filter(Boolean).join(' · ')),
    span('review-abstract',entry.basis.join('；')));
  const control=el('div','review-control');
  controls(control,item,state,actions,true);
  row.append(open,control);
  return row;
}

export function reviewList(index,actions) {
  const {content:root}=modal('校对清单','');
  root.classList.add('review-list');
  const tools=el('div','review-tools'), scopes=el('div','review-scopes'), tabs=el('div','review-groups');
  const query=el('input','review-query'), rows=el('div','review-rows');
  query.type='search';
  query.placeholder='搜索名称、拼音或编号';
  query.setAttribute('aria-label','搜索校对清单');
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
      b.textContent=groups[k]+' '+list.length;
      b.setAttribute('aria-pressed',String(group===k));
      if(!list.length || (group && group!==k)) continue;
      const section=el('section');
      section.append(el('h3','subhead',b.textContent));
      for(const item of list) section.append(reviewRow(item,entries[item.id],actions.state(),actions));
      sections.push(section);
    }
    rows.replaceChildren(...(sections.length?sections:[el('p','empty','没有符合条件的物品')]));
    if(prior) {
      const row=rows.querySelector('[data-id="'+CSS.escape(prior.dataset.id)+'"]');
      (row?.querySelector('[data-action="'+active.dataset.action+'"]') || row?.querySelector('.review-toggle') || query)
        .focus({preventScroll:true});
    }
    root.scrollTop=top;
  }
  for(const [k,label] of Object.entries({schema:'有方案',item:'无方案',all:'全部'})) {
    const b=button(label,'secondary',()=>{scope=k;group='';refresh(true);});
    b.dataset.scope=k;
    scopes.append(b);
  }
  for(const [k,label] of Object.entries(groups)) {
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
