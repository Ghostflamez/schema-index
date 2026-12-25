import { categoryIcons } from '../config.js';

export const $ = selector => document.querySelector(selector);
export function el(tag, cls, text) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text !== undefined) node.textContent = text;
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
  b.setAttribute('aria-label','关闭');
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

export function toast(message, action, label = '撤销', error = false) {
  dismiss();
  isError=error;
  toastBox.className = 'toast' + (error ? ' error' : '');
  toastBox.setAttribute('role',error ? 'alert' : 'status');
  toastBox.replaceChildren(span('truncate',message));
  toastBox.title = message;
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
  const index = row ? [...document.querySelectorAll('#results li')].indexOf(row) : -1;
  const action = opener?.dataset.action;
  const parent = topDialog();
  return () => {
    let target = opener?.isConnected && opener !== document.body ? opener : null;
    if (!target && row) {
      const rows = document.querySelectorAll('#results li');
      const replacement = $('#results [data-id="' + CSS.escape(row.dataset.id) + '"]')
        || rows[Math.min(index,rows.length - 1)];
      target = replacement?.querySelector('.open');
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
  const scrollTop = page.scrollTop;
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
    dialog.close();
    if (dialog.contains(toastBox)) {
      if(isError) dismiss();
      else { placeToast(); resume(); }
    }
    dialog.remove();
    restoreFocus();
    page.scrollTop = scrollTop;
  }
  header.append(span('mono',number),heading,closeButton(close));
  sheet.append(header,content);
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
