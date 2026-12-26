import {t, msg, english, getLang, localizeStatus} from '../i18n.js';
import {categoryIcons} from '../config.js';
import {finishLangSwitch} from './lang-glitch.js';

// Keep form controls, uploaded images and modal instances alive while changing language.
const bindings = new WeakMap();
export function live(node,update) {
  const callbacks = bindings.get(node) ?? [];
  callbacks.push(update);
  bindings.set(node,callbacks);
  update();
  return node;
}
export function translateTree(node) {
  for (const update of bindings.get(node) ?? []) update();
  for (const child of node.children) translateTree(child);
}
let changeLanguage, captureLanguageView;
export function languageControls(root,change,capture) {
  if (change) {
    changeLanguage=change;
    captureLanguageView=capture;
  }
  root.classList.add('language');
  root.setAttribute('role','group');
  root.setAttribute('aria-label',t('lang.label'));
  function languageButton(label,style,choice) {
    let pressed;
    const control=button(label,style,event=>{
      finishLangSwitch();
      // Keyboard and programmatic activation always take a fresh snapshot.
      const snapshot=event.detail ? pressed : undefined;
      pressed=undefined;
      changeLanguage(choice(),snapshot);
    });
    // Capture before browser focus/active styling or click handlers can move the page.
    control.onpointerdown=()=>{
      finishLangSwitch();
      pressed=captureLanguageView?.();
    };
    control.onpointercancel=()=>{ pressed=undefined; };
    control.onmousedown=e=>e.preventDefault();
    return control;
  }
  const choices = ['zh','en'].map(lang=>{
    const b=languageButton(lang==='zh'?t('lang.short'):'EN','lang-choice',()=>lang);
    b.lang=lang==='zh'?'zh-CN':'en';
    return b;
  });
  const flip=languageButton('','lang-flip',()=>english()?'zh':'en');
  root.replaceChildren(...choices,flip);
  live(root,()=>{
    choices.forEach((b,i)=>b.setAttribute('aria-pressed',String(getLang()===(i?'en':'zh'))));
    flip.lang=english()?'zh-CN':'en';
    flip.textContent=english()?t('lang.short'):'EN';
    flip.setAttribute('aria-label',t('lang.switch'));
  });
  return root;
}
export function originalLabel() {
  const tag=span('badge original',t('lang.original'));
  return live(tag,()=>tag.hidden=!english());
}
export function chineseEffect(text) {
  const section=el('details','chinese-effect');
  const body=el('p','effect',text);
  body.lang='zh-CN';
  section.append(el('summary','',t('lang.chinese')),body);
  return section;
}

export const $ = selector => document.querySelector(selector);
export function el(tag, cls, text) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (typeof text === 'function') {
    const label = document.createTextNode?.('');
    if (label) node.append(label);
    live(node,()=>{ (label ?? node).textContent=text(); });
  } else if (text !== undefined) node.textContent = text;
  return node;
}
export const span = (cls, text) => el('span', cls, text);
// 外部 SVG 作为透明度蒙版，图案保留源文件的 crispEdges，颜色继承所在控件。
export function categoryIcon(category) {
  const icon = span('category-icon');
  const file = new URL('../../assets/category-pixel/' + categoryIcons[category] + '.svg', import.meta.url);
  icon.style.setProperty('--pixel-icon','url("' + file.href + '")');
  icon.setAttribute('aria-hidden','true');
  return icon;
}
export function symbol(id) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns,'svg');
  const use = document.createElementNS(ns,'use');
  use.setAttribute('href','./assets/symbols.svg#' + id);
  svg.setAttribute('class','icon');
  svg.setAttribute('aria-hidden','true');
  svg.append(use);
  return svg;
}
export function button(label, cls, click, icon) {
  const b = el('button',cls,label);
  if (icon) b.prepend(symbol(icon));
  if (click) b.addEventListener('click',click);
  return b;
}
export function closeButton(click) {
  const b = button('', 'icon-btn',click,'close');
  live(b,()=>b.setAttribute('aria-label',t('common.close')));
  return b;
}

const toastBox = el('div','toast');
let timeout, remaining, started, paused, isError;
function dismiss() {
  clearTimeout(timeout);
  toastBox.remove();
}
function resume() {
  if (isError || !toastBox.isConnected || toastBox.matches(':focus-within') ||
    (matchMedia('(hover:hover)').matches && toastBox.matches(':hover'))) return;
  paused = false;
  clearTimeout(timeout);
  started = Date.now();
  timeout = setTimeout(() => {
    toastBox.classList.add('leaving');
    timeout = setTimeout(dismiss,150);
  }, remaining);
}
function pause() {
  if (isError || paused) return;
  paused = true;
  clearTimeout(timeout);
  remaining = Math.max(0,remaining - (Date.now() - started));
  started = Date.now();
}
toastBox.onmouseenter = () => { if (matchMedia('(hover:hover)').matches) pause(); };
toastBox.onmouseleave = resume;
toastBox.onfocusin = pause;
toastBox.onfocusout = () => queueMicrotask(resume);
export const topDialog = () => [...document.querySelectorAll('dialog[open]')].at(-1);

function placeToast() {
  const header=topDialog()?.querySelector('.sheet-head');
  if(header) header.after(toastBox);
  else document.body.append(toastBox);
}

export function toast(message, action, label = msg('common.undo'), error = false) {
  dismiss();
  isError=error;
  toastBox.className = 'toast' + (error ? ' error' : '');
  toastBox.setAttribute('role',error ? 'alert' : 'status');
  toastBox.replaceChildren(span('truncate',()=>{
    toastBox.title=typeof message==='function'?message():localizeStatus(message);
    return toastBox.title;
  }));
  if (action) toastBox.append(button(label,'ghost',() => { dismiss(); action(); }));
  placeToast();
  if(error) {
    toastBox.append(closeButton(dismiss));
    timeout=setTimeout(dismiss,6000);
    return;
  }
  remaining = action ? 6000 : 4000;
  paused = true;
  resume();
}

// 列表重绘后优先找回原 id。筛选移除该行时，聚焦同一位置的相邻行。
export function rememberFocus(opener) {
  const row = opener?.closest('li');
  const quick = opener?.closest('.quick');
  const index = row ? [...document.querySelectorAll('#results li')].indexOf(row) : -1;
  const action = opener?.dataset.action;
  const parent = topDialog();
  return () => {
    let target = opener?.isConnected && opener !== document.body ? opener : null;
    if (!target && row) {
      const rows = document.querySelectorAll('#results li');
      const replacement = $('#results [data-id="' + CSS.escape(row.dataset.id) + '"]')
        || rows[Math.min(index,rows.length - 1)];
      target = replacement?.querySelector(opener?.matches('.owned-toggle')?'.owned-toggle':'.open');
    } else if (!target && quick) {
      target=$('#results .quick')?.querySelector(opener.matches('.primary')?'.primary':'.open');
    } else if (!target && action) {
      target = (parent || $('#preview')).querySelector('[data-action="' + action + '"]');
    }
    (target || parent?.querySelector('button') || $('#query')).focus({preventScroll:true});
  };
}

let serial = 0;
export function modal(title, number, danger = false, opener = document.activeElement) {
  const restoreFocus = rememberFocus(opener);
  const page = document.scrollingElement;
  const dialog = el('dialog');
  const sheet = el('div','sheet' + (danger ? ' hazardous' : ''));
  const header = el('div','sheet-head');
  const heading = el('h2','',title);
  heading.id = 'dialog-' + (++serial);
  dialog.setAttribute('aria-labelledby',heading.id);
  dialog.setAttribute('role','dialog');
  dialog.setAttribute('aria-modal','true');
  const content = el('div','sheet-body');
  function close() {
    // A language switch can reposition the background list while this is open.
    const scrollTop = page.scrollTop;
    dialog.close();
    if (dialog.contains(toastBox)) {
      if(isError) dismiss();
      else { placeToast(); resume(); }
    }
    dialog.remove();
    restoreFocus();
    page.scrollTop = scrollTop;
  }
  header.append(span('mono',number),heading);
  if (changeLanguage) header.append(languageControls(span('')));
  header.append(closeButton(close));
  const status=span('sr lang-status');
  status.setAttribute('aria-live','polite');
  sheet.append(header,content,status);
  dialog.append(sheet);
  document.body.append(dialog);
  dialog.oncancel = event => { event.preventDefault(); close(); };
  dialog.onclick = e => { if (e.target === dialog) close(); };
  dialog.onkeydown = e => {
    if (e.key !== 'Tab') return;
    const targets = [...dialog.querySelectorAll('button:enabled, a[href], input:enabled, textarea:enabled, select, summary')]
      .filter(t => t.getClientRects().length);
    const first = targets[0], last = targets.at(-1);
    if (e.shiftKey && document.activeElement === first || !e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      (e.shiftKey ? last : first).focus();
    }
  };
  let touch;
  sheet.ontouchstart = e => { touch = content.scrollTop <= 0 || header.contains(e.target) ? e.touches[0] : null; };
  sheet.ontouchend = e => {
    const end = e.changedTouches[0];
    if (touch && end.clientY - touch.clientY > 72 && Math.abs(end.clientX - touch.clientX) < 64) close();
  };
  dialog.showModal();
  return { content, close };
}
