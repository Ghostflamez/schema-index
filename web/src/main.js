import {detect,useResources} from './api/index.js';
import {connect} from './api/account.js';
import {model} from './recognize/model.js';
import {migrate,migrationError,exclusive} from './migrations.js';
import {receive} from './transfer.js';
import {restoreView,scrollRestorer,updates} from './updates.js';
import { buildNameGroups, loadData } from './data.js';
import { isDefault } from './config.js';
import { countsForProgress, defaultFilters, indexItems, readFilters, search, statistics, toggleFilter, unavailable } from './search.js';
import { change, defaults, enterTarget, isLegacy, load, save, setGroupName, setImplant, setLegacy, setOwned,
  collectionFields, setReview, restoreReview, normalizeState } from './store.js';
import { $, el, span, button, toast, modal, rememberFocus, topDialog } from './ui/common.js';
import { detail, nameOf, renderResults, updateRows, retryIcons } from './ui/catalog.js';
import {offlineIcons} from './offline.js';
import { barcode, filtersPanel, meter, statsPanel, paper } from './ui/filters.js';
import { settingsPanel, editName } from './ui/settings.js';
import { editImplant } from './ui/implants.js';
import { reviewList, reviewSource } from './ui/review.js';
import { setupRecognition } from './ui/recognition.js';
import { batchOwned, searchGroups } from './recognize/review.js';
import { learn, saveSamples, deleteSamples } from './recognize/templates.js';

const systemLight = matchMedia('(prefers-color-scheme: light)');
const wide = matchMedia('(min-width: 1200px)');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const query = $('#query'), results = $('#results'), preview = $('#preview');
const savedView=restoreView();
const restoreScroll=scrollRestorer(savedView,preview);
let state = defaults();
const filterKey = 'schema-index:filters';
let filters;
try { filters = readFilters(JSON.parse(sessionStorage.getItem(filterKey))); }
catch { filters = defaultFilters(); }

function warn(message) {
  $('#warning').hidden = false;
  $('#warning').textContent = message;
}
function applySettings() {
  const {theme,searchAtBottom,view} = state.settings;
  document.documentElement.dataset.theme = theme === 'system' ? systemLight.matches ? 'light' : 'dark' : theme;
  document.body.classList.toggle('bottom',searchAtBottom);
  results.classList.toggle('grid',view === 'grid');
  for (const button of $('#views').children) button.setAttribute('aria-pressed',String(button.dataset.view === view));
}
const api=await detect();
let imported;
async function boot() {
  if(window.indexedDB) await exclusive(async()=>{
    await migrate();
    if(api.mode==='local') imported=await receive(api);
  });
  applySettings();
  systemLight.addEventListener('change',applySettings);
  useResources(api.mode);
  model.start(api);
}

function start(data) {
  const offline=offlineIcons(data.items,retryIcons);
  window.addEventListener?.('online',()=>retryIcons());
  model.setCatalog(data.items);
  const index = indexItems(data.items);
  const review = reviewSource();
  let checklist, revealGone = !!savedView?.revealGone;
  const nameGroups = buildNameGroups(data.items);
  const members = item => nameGroups.get(item.id) ?? [item];
  const lookup = new Map(data.items.map(i => [i.id,i]));
  const defaultItems = data.items.filter(isDefault);
  const defaultIds = new Set(defaultItems.map(item => item.id));
  const storage = load(undefined, defaultIds, lookup);
  state = storage.state;
  applySettings();
  if (storage.warning) warn(storage.warning);
  let reveal = false, revealUnavailable = false, selected, restoreRowFocus, mobileDetail, result, stats, progressOwned;
  if(savedView) {
    query.value=savedView.query;
    reveal=savedView.reveal;
    revealUnavailable=!!savedView.revealUnavailable;
    if(savedView.selected===null || lookup.has(savedView.selected)) selected=savedView.selected;
  }
  let writing=0;
  function trackWrite(task) {
    writing++;
    return task.finally(()=>writing--);
  }
  function changeFilter(key,value,cat) {
    filters = toggleFilter(filters,key,value,cat);
    filterChanged();
  }
  const refreshFilters = filtersPanel(changeFilter, defaultItems);
  const dashboard=paper(api.mode,changeFilter,reduced);

  function saveFilters() {
    try { sessionStorage.setItem(filterKey,JSON.stringify(filters)); }
    catch { warn('无法保存本次筛选条件'); }
  }
  function filterChanged() {
    saveFilters();
    searchChanged();
  }
  function resetFilters() {
    filters = defaultFilters();
    filterChanged();
  }
  function searchChanged() {
    reveal = false;
    revealUnavailable = false;
    revealGone = false;
    selected = undefined;
    restoreRowFocus = null;
    window.scrollTo(0,0);
    render();
  }
  function clearSearch() {
    query.value = '';
    searchChanged();
    query.focus({preventScroll:true});
  }

  function refreshStats() {
    stats = statistics(data.items,state);
    const {owned,total} = stats.all;
    const num = span('signal mono',owned);
    $('#count').replaceChildren(num,span('mono','/' + total));
    $('#stats').setAttribute('aria-label','拥有统计，已拥有 ' + owned + '，共 ' + total);
    progressOwned = Object.fromEntries(Object.entries(state.owned).filter(([id]) =>
      lookup.has(id) && countsForProgress(state,lookup.get(id))));
    $('.barcode').replaceChildren(barcode(progressOwned),span('',data.version));
    $('#mini').replaceChildren(meter(stats.all,'拥有进度'));
  }

  const account=connect(api,()=>state,next=>{
    next=normalizeState(next,lookup);
    if(storage.blocked || !save(next)) throw Error('无法保存清单');
    const visibilityChanged = next.settings.showUnavailable !== state.settings.showUnavailable ||
      next.settings.showGone !== state.settings.showGone;
    state=next;
    refreshStats();
    if (visibilityChanged) searchChanged();
    else render(undefined,true);
  },warn,dashboard.pending);
  function persist(next,backup) {
    if(account.readOnly?.() && collectionFields.some(p=>next[p]!==state[p])) {
      toast('清单只读，请到设置中登录或签署许可',null,'',true);
      return false;
    }
    if (storage.blocked || !save(next,backup)) {
      warn('无法保存，请检查浏览器的存储权限或剩余空间。');
      toast('无法保存，本次修改未生效',null,'',true);
      return false;
    }
    state = next;
    if(!account.readOnly?.()) account.track?.(next);
    return true;
  }
  function changeSetting(key,value) {
    if (!persist(change(state,'settings',key,value))) return false;
    applySettings();
    if (['showLegacy','showUnavailable','showGone'].includes(key)) searchChanged();
    return true;
  }
  function showPreview() {
    if (mobileDetail?.content.isConnected) {
      detail(mobileDetail.content,mobileDetail.item,state,actions);
    }
    if (!wide.matches) return;
    if (selected === undefined) selected = result.items[0]?.id;
    const item = lookup.get(selected);
    if (item) detail(preview,item,state,actions,closePreview);
    else preview.replaceChildren();
    results.querySelector('.selected')?.classList.remove('selected');
    if (item) results.querySelector('[data-id="' + CSS.escape(item.id) + '"]')?.classList.add('selected');
  }
  function closePreview() {
    selected = null;
    showPreview();
    if (restoreRowFocus) restoreRowFocus();
    else query.focus({preventScroll:true});
    restoreRowFocus = null;
  }
  function open(item,trigger) {
    if (wide.matches && !trigger?.closest('.review-list')) {
      selected = item.id;
      restoreRowFocus = rememberFocus(trigger);
      preview.scrollTop = 0;
      showPreview();
      preview.querySelector('button').focus({preventScroll:true});
    } else {
      const sheet = modal(isDefault(item) ? '武器详情' : '方案详情','SYS-01',false,trigger);
      mobileDetail = {content:sheet.content,item};
      detail(sheet.content,item,state,actions);
    }
  }
  function switchDetail(item,trigger) {
    const inSheet = mobileDetail?.content.isConnected;
    const root = inSheet ? mobileDetail.content : preview;
    const top = trigger.getBoundingClientRect().top;
    if (inSheet) mobileDetail.item = item;
    else {
      if (!restoreRowFocus) restoreRowFocus = rememberFocus(results.querySelector('.selected .open'));
      selected = item.id;
    }
    showPreview();
    // 聚焦前记下目标滚动位置，只补偿标题或标签换行造成的位移。
    const current = root.querySelector('[aria-current="true"]');
    const offset = current.getBoundingClientRect().top - top;
    const targetScroll = root.scrollTop + offset;
    current.focus({preventScroll:true});
    if (root.scrollTop !== targetScroll) root.scrollTop = targetScroll;
  }
  function updateFlag(item,field,value) {
    const next = field === 'owned' ? setOwned(state,item,value) : setLegacy(state,item,value);
    if (next === state || !persist(next)) return false;
    refreshStats();
    render([item]);
    return true;
  }
  function toggle(item) {
    const before = state.owned[item.id];
    const add = before === undefined;
    if (!updateFlag(item,'owned',add ? Date.now() : undefined)) return false;
    if (state.settings.vibrate) {
      try { navigator.vibrate?.(10); } catch { /* Vibration can be blocked by the browser. */ }
    }
    toast('OK // 已' + (add ? '标记' : '取消') + '「' + nameOf(item,state) + '」',
      () => updateFlag(item,'owned',before));
    return true;
  }
  const actions = {
    resetFilters, clearSearch, members, switchDetail, schemaBuild:data.schemaBuild,
    open, toggle, state: () => state, stats: () => stats, selected: () => wide.matches ? selected : null,
    reset() { query.value = ''; resetFilters(); query.focus(); },
    reveal() { reveal = true; render(); },
    revealUnavailable() { revealUnavailable = true; render(); },
    revealGone() { revealGone = true; render(); },
    review,
    markReview(item,field,value) {
      const before = state;
      const apply = next => {
        if (next===state || !persist(next)) return false;
        const root = mobileDetail?.content.isConnected ? mobileDetail.content : preview;
        const top = root.scrollTop;
        if (selected === item.id && !restoreRowFocus) restoreRowFocus = rememberFocus(results.querySelector('.selected .open'));
        refreshStats();
        render([item]);
        root.scrollTop = top;
        return true;
      };
      if (apply(setReview(state,item,value,field))) {
        toast('已更新校对记录 · ' + nameOf(item,state),()=>apply(restoreReview(state,item,before)));
      }
    },
    editImplant(item,trigger) {
      const root = trigger.closest('.sheet-body') || preview;
      const top = root.scrollTop;
      editImplant(item,state,trigger,value=>{
        if (!persist(setImplant(state,item,value))) return false;
        // 属性不参与列表搜索、分组或统计，无需重绘列表。
        showPreview();
        root.scrollTop = top;
        return true;
      });
    },
    edit(item,trigger) {
      const group = members(item);
      editName(item,group,state,trigger,value => {
        if (!persist(setGroupName(state,group,value))) return false;
        render(group);
        return true;
      });
    },
    legacy(item) {
      const before = isLegacy(state,item);
      if (updateFlag(item,'legacy',!before)) {
        toast(before ? 'OK // 已取消旧物品标记' : 'OK // 已标记为旧物品',()=>updateFlag(item,'legacy',before));
      }
    }
  };
  function render(changed,keepPosition=!!changed) {
    const previous = result;
    const page = document.scrollingElement;
    const scrollTop = page.scrollTop;
    if (!state.settings.showUnavailable && filters.sch.length) {
      filters.sch = [];
      saveFilters();
    }
    result = search(index,query.value,state,filters,reveal,revealUnavailable,revealGone);
    if (checklist?.root.isConnected) checklist.refresh();
    const sameRows = changed && result.items.length > 1 && previous.hidden === result.hidden &&
      previous.hiddenUnavailable === result.hiddenUnavailable &&
      previous.hiddenGone === result.hiddenGone &&
      previous.items.length === result.items.length && result.items.every((item,i) => previous.items[i] === item);
    const restoreFocus = changed && !sameRows && results.contains(document.activeElement)
      ? rememberFocus(document.activeElement) : null;
    $('#erase').hidden = !query.value;
    $('kbd').hidden = !!query.value;
    $('#found').textContent = '找到 ' + result.items.length + (result.items.some(i=>isDefault(i)||unavailable(i,state)) ? ' 个物品' : ' 个方案');
    if (!reduced.matches) $('#found').animate([{opacity:.55},{opacity:1}],{duration:150,easing:'steps(4)'});
    refreshFilters(filters,stats,state);
    dashboard.render(stats,statistics(result.items,state),progressOwned,filters);
    if (changed && !restoreRowFocus && selected && !result.items.includes(lookup.get(selected))) selected = undefined;
    showPreview();
    if (sameRows) updateRows(results,changed,state,query.value,stats,members);
    else renderResults(results,result,state,query.value,stats,actions,filters,keepPosition,restoreScroll);
    if (keepPosition) {
      restoreFocus?.();
      page.scrollTop = scrollTop;
    }
  }
  $('#version').textContent = 'SYMBIOSIS // ' + data.version;
  $('#erase').onclick = clearSearch;
  $('#clear').onclick = resetFilters;
  const recognizing=setupRecognition($('#recognize'),data.items,()=>state,(items,rows)=>{
    const stamp=Date.now();
    const additions=items.filter(item=>state.owned[item.id]===undefined);
    if (additions.length && !persist(batchOwned(state,additions,stamp))) return false;
    // An immediate undo may run before IndexedDB has allocated the batch keys.
    const saved=trackWrite(saveSamples(rows,stamp)).catch(()=>{
      if (additions.length) warn('训练样本保存失败，拥有记录已单独保存。');
      else toast('校正样本保存失败，请检查浏览器的存储权限或剩余空间。',null,'',true);
      return [];
    });
    const uploaded=account.upload && !account.readOnly() && trackWrite(saved.then(keys=>
      keys.length && !account.readOnly?.()?account.upload(rows,stamp):[])).catch(()=>{
      warn('样本上传排队失败，本机记录已保留。');
      return [];
    });
    trackWrite(learn(rows)).catch(()=>warn('无法保存识别模板。'));
    if (additions.length) {
      refreshStats();
      render(additions);
    }
    const message=additions.length?'OK // 已标记 '+additions.length+' 件方案'
      :'已提交 '+rows.length+' 条校正样本，未新增方案';
    toast(message,()=>{
      const undo=additions.filter(item=>state.owned[item.id]===stamp);
      if (undo.length) {
        if (!persist(batchOwned(state,undo))) return;
        refreshStats();
        render(undo);
      }
      if(uploaded) trackWrite(uploaded.then(ids=>ids.length && account.undo(ids))).catch(()=>warn('上传撤销排队失败。'));
      trackWrite(saved.then(keys=>keys.length && deleteSamples(keys))).catch(()=>warn('本次训练样本删除失败。'));
    });
    return true;
  },(text,scope)=>searchGroups(index,members,state,text,scope),account.watchPrivacy,
  value=>changeSetting('showOwnedCells',value));
  $('#stats').onclick = $('#summary').onclick = () => statsPanel(modal('拥有统计','SYS-00').content,stats);
  $('#settings').onclick = () => settingsPanel(data,lookup,defaultIds,()=>state,changeSetting,(next,backup,reset)=>{
    if (!persist(next,backup)) return false;
    applySettings();
    refreshStats();
    if (reset) actions.reset();
    else searchChanged();
    return true;
  },account,offline,()=>{
    const list=reviewList(index,actions);
    checklist=list;
    list.root.closest('dialog').addEventListener('close',()=>{
      if (checklist===list) checklist=undefined;
    },{once:true});
  });
  for (const b of $('#views').children) b.onclick = () => changeSetting('view',b.dataset.view);
  results.addEventListener('click',e=>{
    const row = e.target.closest('li');
    if (!row || e.target.closest('.default-label')) return;
    const item = lookup.get(row.dataset.id);
    if (e.target.closest('.owned-toggle')) toggle(item);
    else open(item,row.querySelector('.open'));
  });
  query.oninput = searchChanged;
  query.onkeydown = e => {
    if (e.key !== 'Enter' || e.isComposing || e.keyCode === 229 || e.repeat) return;
    e.preventDefault();
    const item = enterTarget(result.items,state);
    if (item && toggle(item)) clearSearch();
  };
  document.addEventListener('keydown',e=>{
    if (topDialog() || e.isComposing || e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      if (wide.matches && document.activeElement !== query && (preview.contains(document.activeElement) || restoreRowFocus && selected)) closePreview();
      else clearSearch();
    } else if (e.key === '/' && e.target !== query) {
      e.preventDefault();
      query.focus();
    }
  });
  wide.addEventListener('change',showPreview);
  refreshStats();
  render();
  if (state.settings.autofocus) query.focus({preventScroll:true});
  if(imported) warn(imported);
  updates({
    offline,
    busy:()=>({recognition:recognizing(),sync:account.busy?.(),upload:writing,model:model.status().checking}),
    view:()=>({query:query.value,reveal,revealUnavailable,revealGone,selected,scroll:window.scrollY,preview:preview.scrollTop}),
    notify:text=>toast(text),
    announce(version,notes) {
      const panel=el('details','update-notes');
      const title='已更新到 v'+version;
      if(notes) panel.append(el('summary','',title),el('p','',notes));
      else panel.textContent=title;
      panel.setAttribute('role','status');
      const y=window.scrollY;
      $('#warning').after(panel);
      if(savedView) window.scrollTo(0,y);
    }
  }).catch(()=>warn('离线缓存不可用'));
}

let ready=false;
try {await boot();ready=true;}
catch(error) {migrationError(error,document.querySelector('main'));}
if(ready) loadData().then(start).catch(error=>{
  console.error(error);
  results.replaceChildren(el('div','hazardous failure','数据加载失败'),button('重试','secondary',()=>location.reload()));
});
