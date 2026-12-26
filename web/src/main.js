import { t, msg, getLang, setLang, resolveLang, localizeStatus } from './i18n.js';
import { languageControls, translateTree, originalLabel, live, $, el, span, button, toast, modal,
  rememberFocus, topDialog } from './ui/common.js';
import { detect, useResources } from './api/index.js';
import { connect } from './api/account.js';
import { model } from './recognize/model.js';
import { migrate, migrationError, exclusive } from './migrations.js';
import { receive } from './transfer.js';
import { restoreView, scrollRestorer, updates } from './updates.js';
import { buildNameGroups, loadData } from './data.js';
import { isDefault } from './config.js';
import { countsForProgress, defaultFilters, indexItems, readFilters, search, statistics, toggleFilter,
  unavailable } from './search.js';
import { change, defaults, enterTarget, isLegacy, load, save, setGroupName, setImplant, setLegacy, setOwned,
  collectionFields, setReview, restoreReview, normalizeState, key as storageKey } from './store.js';
import { detail, nameOf, renderResults, updateRows, retryIcons } from './ui/catalog.js';
import { offlineIcons } from './offline.js';
import { languageScroll, languageSnapshot } from './ui/scroll-anchor.js';
import { switchLang, finishLangSwitch } from './ui/lang-glitch.js';
import { applyMotionSetting, motionQuery, prefersReducedMotion } from './motion.js';
import { barcode, filtersPanel, meter, statsPanel, paper } from './ui/filters.js';
import { settingsPanel, editName } from './ui/settings.js';
import { editImplant } from './ui/implants.js';
import { reviewList, reviewSource } from './ui/review.js';
import { setupRecognition } from './ui/recognition.js';
import { batchOwned, searchGroups } from './recognize/review.js';
import { learn, saveSamples, deleteSamples } from './recognize/templates.js';

const systemLight = matchMedia('(prefers-color-scheme: light)');
const wide = matchMedia('(min-width: 1200px)');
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
function translateShell() {
  document.documentElement.lang = getLang()==='zh'?'zh-CN':'en';
  document.title = t('app.title');
  for (const node of document.querySelectorAll('[data-i18n]')) node.textContent=t(node.dataset.i18n);
  for (const node of document.querySelectorAll('[data-aria]')) {
    if (node.id!=='recognize' || !node.title) node.setAttribute('aria-label',t(node.dataset.aria));
  }
  query.placeholder=t('app.placeholder');
}
function applySettings() {
  applyMotionSetting(state.settings.reduceMotion);
  if (prefersReducedMotion()) finishLangSwitch();
  const {theme,searchAtBottom,view} = state.settings;
  document.documentElement.dataset.theme = theme === 'system' ? systemLight.matches ? 'light' : 'dark' : theme;
  document.body.classList.toggle('bottom',searchAtBottom);
  results.classList.toggle('grid',view === 'grid');
  for (const button of $('#views').children) button.setAttribute('aria-pressed',String(button.dataset.view === view));
}
try {
  const settings=JSON.parse(localStorage.getItem(storageKey))?.settings;
  state.settings.lang=settings?.lang ?? 'auto';
  state.settings.reduceMotion=settings?.reduceMotion ?? 'system';
} catch {}
applyMotionSetting(state.settings.reduceMotion);
setLang(state.settings.lang);
translateShell();
const api=await detect();
let imported;
async function boot() {
  if(window.indexedDB) await exclusive(async()=>{
    await migrate();
    if(api.features.migration) imported=await receive(api);
  });
  applySettings();
  translateShell();
  systemLight.addEventListener('change',applySettings);
  matchMedia(motionQuery).addEventListener('change',applySettings);
  useResources(api.mode,undefined,api.vendor);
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
  setLang(state.settings.lang);
  applySettings();
  translateShell();
  if (storage.warning || imported) warn([imported,localizeStatus(storage.warning)].filter(Boolean).join(' · '));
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
  const dashboard=paper(api.mode,changeFilter);

  function saveFilters() {
    try { sessionStorage.setItem(filterKey,JSON.stringify(filters)); }
    catch { warn(t('app.filtersFailed')); }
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
    $('#stats').setAttribute('aria-label',t('app.statsLabel',{owned,total}));
    progressOwned = Object.fromEntries(Object.entries(state.owned).filter(([id]) =>
      lookup.has(id) && countsForProgress(state,lookup.get(id))));
    $('.barcode').replaceChildren(barcode(progressOwned),span('',data.version));
    $('#mini').replaceChildren(meter(stats.all,t('app.ratio')));
  }

  const preservePosition=languageScroll(results,preview);
  const language=languageControls($('#language'),(value,snapshot)=>changeLanguage(value,true,snapshot),
    ()=>languageSnapshot(results,preview));
  const account=connect(api,()=>state,next=>{
    next=normalizeState(next,lookup);
    if(storage.blocked || !save(next)) throw Error(t('app.saveFailed'));
    const visibilityChanged = next.settings.showUnavailable !== state.settings.showUnavailable ||
      next.settings.showGone !== state.settings.showGone;
    state=next;
    refreshStats();
    if (visibilityChanged) searchChanged();
    else render(undefined,true);
  },warn,dashboard.pending);
  function persist(next,backup) {
    if(account.readOnly?.() && collectionFields.some(p=>next[p]!==state[p])) {
      toast(t('app.readOnly'),null,'',true);
      return false;
    }
    if (storage.blocked || !save(next,backup)) {
      warn(t('app.noStorage'));
      toast(t('app.notSaved'),null,'',true);
      return false;
    }
    state = next;
    if(!account.readOnly?.()) account.track?.(next);
    return true;
  }
  function changeSetting(key,value) {
    if (key==='lang') return changeLanguage(value,true);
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
      const sheet = modal(isDefault(item) ? msg('app.weapon') : msg('app.detail'),'SYS-01',false,trigger);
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
    toast(()=>t('app.toggle',{add,name:nameOf(item,state)}),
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
        toast(()=>t('app.reviewed') + nameOf(item,state),()=>apply(restoreReview(state,item,before)));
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
        toast(before ? t('app.unlegacy') : t('app.legacy'),()=>updateFlag(item,'legacy',before));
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
    $('#found').textContent = t('app.found',{size:result.items.length,items:result.items.some(i=>isDefault(i)||unavailable(i,state))});
    if (!prefersReducedMotion()) $('#found').animate([{opacity:.55},{opacity:1}],{duration:150,easing:'steps(4)'});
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
      if (additions.length) warn(t('app.sampleFailure'));
      else toast(t('app.correctionFailure'),null,'',true);
      return [];
    });
    const uploaded=account.upload && !account.readOnly() && trackWrite(saved.then(keys=>
      keys.length && !account.readOnly?.()?account.upload(rows,stamp):[])).catch(()=>{
      warn(t('app.uploadFailure'));
      return [];
    });
    trackWrite(learn(rows)).catch(()=>warn(t('app.templateFailure')));
    if (additions.length) {
      refreshStats();
      render(additions);
    }
    const message=additions.length?msg('app.added',additions.length):msg('app.corrected',rows.length);
    toast(message,()=>{
      const undo=additions.filter(item=>state.owned[item.id]===stamp);
      if (undo.length) {
        if (!persist(batchOwned(state,undo))) return;
        refreshStats();
        render(undo);
      }
      if(uploaded) trackWrite(uploaded.then(ids=>ids.length && account.undo(ids))).catch(()=>warn(t('app.undoFailure')));
      trackWrite(saved.then(keys=>keys.length && deleteSamples(keys))).catch(()=>warn(t('app.deleteFailure')));
    });
    return true;
  },(text,scope)=>searchGroups(index,members,state,text,scope),account.watchPrivacy,
  value=>changeSetting('showOwnedCells',value));
  $('#stats').onclick = $('#summary').onclick = () => statsPanel(modal(msg('app.progress'),'SYS-00').content,stats);
  $('#settings').onclick = () => settingsPanel(data,lookup,defaultIds,()=>state,changeSetting,(next,backup,reset)=>{
    if (!persist(next,backup)) return false;
    applySettings();
    changeLanguage(next.settings.lang);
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
  function changeLanguage(value,saveChoice=false,snapshot) {
    finishLangSwitch();
    const savePreference=()=>!saveChoice || persist(change(state,'settings','lang',value));
    // Auto and an explicit choice can resolve to the same language.
    if (resolveLang(value)===getLang()) {
      if (!savePreference()) return false;
      const select=$('.language-select');
      if (select) select.value=value;
      return true;
    }
    // Snapshot before saving or notifying any translation listeners. Both may
    // move the list or an open pane before the main redraw even starts.
    snapshot ??= languageSnapshot(results,preview);
    if (!savePreference()) return false;
    switchLang(value,{
      commit:apply=>preservePosition(()=>{
        const focus=document.activeElement;
        const restore=results.contains(focus)?rememberFocus(focus):null;
        apply();
        redrawLanguage();
        restore?.();
      },snapshot),
      announce(text) {
        const status=topDialog()?.querySelector('.lang-status');
        if (status) status.textContent=text;
        else $('#found').append(span('sr',text));
      }
    });
    return true;
  }
  function redrawLanguage() {
    translateShell();
    account.refreshPrivacy();
    translateTree(language);
    const warning=$('#warning');
    if(!warning.hidden) warning.textContent=warning.textContent.split(' · ').map(localizeStatus).join(' · ');
    const toastBox=$('.toast');
    if (toastBox && !toastBox.closest('dialog')) translateTree(toastBox);
    for(const sheet of document.querySelectorAll('dialog[open]')) translateTree(sheet);
    for(const node of document.querySelectorAll('.update-notes')) translateTree(node);
    translateTree($('#summary'));
    refreshStats();
    render(undefined,true);
  }
  window.addEventListener?.('languagechange',()=>changeLanguage(state.settings.lang));
  refreshStats();
  render();
  if (state.settings.autofocus) query.focus({preventScroll:true});
  updates({
    offline,
    busy:()=>({recognition:recognizing(),sync:account.busy?.(),upload:writing,model:model.status().checking}),
    view:()=>({query:query.value,reveal,revealUnavailable,revealGone,selected,scroll:window.scrollY,preview:preview.scrollTop}),
    notify:text=>toast(text),
    announce(version,notes) {
      const panel=el('details','update-notes');
      const title=()=>t('app.updated')+version;
      if(notes) panel.append(el('summary','',title),originalLabel(),el('p','',notes));
      else live(panel,()=>panel.textContent=title());
      panel.setAttribute('role','status');
      const y=window.scrollY;
      $('#warning').after(panel);
      if(savedView) window.scrollTo(0,y);
    }
  }).catch(()=>warn(t('app.offline')));
}

let ready=false;
try {await boot();ready=true;}
catch(error) {migrationError(error,document.querySelector('main'));}
if(ready) loadData().then(start).catch(error=>{
  console.error(error);
  results.replaceChildren(el('div','hazardous failure',t('common.fail')),button(t('common.retry'),'secondary',()=>location.reload()));
});
