import zh from './i18n/zh.js';
import en from './i18n/en.js';

const dictionaries = {zh,en};
const listeners = new Set();
let language = 'zh';
export const getLang = () => language;
export const english = () => language === 'en';
export const locale = () => english() ? 'en-US' : 'zh-CN';
export const resolveLang = (choice,languages=globalThis.navigator?.languages ?? []) =>
  choice === 'zh' || choice === 'en' ? choice : languages.some(code=>/^zh/i.test(code)) ? 'zh' : 'en';

export function setLang(choice) {
  const next = resolveLang(choice);
  if (next === language) return;
  language = next;
  for (const update of listeners) update(next);
}
export function onLangChange(update) {
  listeners.add(update);
  return () => listeners.delete(update);
}
export function t(key,params,lang=language) {
  const value = dictionaries[lang][key];
  if (value === undefined) throw Error('Missing translation: '+key);
  return typeof value === 'function' ? value(params) : value;
}
export const msg = (key,params) => () => t(key,params);
export function labels(prefix,keys) {
  const table = {};
  for (const key of keys) Object.defineProperty(table,key,{
    enumerable:true, get:()=>t(prefix+'.'+(key || 'unknown'))
  });
  return table;
}
export function dateText(date,withTime=false) {
  const value=new Date(date);
  if (!Number.isFinite(value.getTime())) return String(date);
  // Calendar dates from sources have no time zone. Preserve month-only precision.
  const monthOnly=/^\d{4}-\d{2}$/.test(date);
  return new Intl.DateTimeFormat(locale(),{
    year:'numeric',month:monthOnly?'long':'numeric',day:monthOnly?undefined:'numeric',
    ...(withTime ? {hour:'numeric',minute:'numeric',second:'numeric'} : {timeZone:'UTC'})
  }).format(value);
}
export const percentText = (n,digits=0) => new Intl.NumberFormat(locale(),{
  style:'percent',minimumFractionDigits:digits,maximumFractionDigits:digits
}).format(n);

// A scan can span several language changes. Translate only known status messages,
// keeping the progress counters, URLs and third-party errors intact.
export function localizeStatus(text) {
  if (!text) return text;
  const previous=english()?zh:en;
  for (const key of Object.keys(previous)) {
    if (!/^(model|error|store|updates|account|app|settings|scan|common)\./.test(key)) continue;
    const label=previous[key];
    if (typeof label==='string' && (text===label || (label.endsWith(' · ') && text.startsWith(label))))
      return t(key)+text.slice(label.length);
  }
  return text;
}
