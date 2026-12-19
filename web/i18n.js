// Interface language. The choice is kept in this browser; player names, IDs and tier names are never translated.

import en from './lang/en.js';

// Each language under its own name, as the menu shows it.
export const LANGUAGES = {en: 'English', ja: '日本語', ko: '한국어'};
const KEY = 'lang';

export let lang = 'en';
let catalog = en,
  plurals = new Intl.PluralRules('en'),
  requested = 'en';

// A saved choice, else the first browser language we have (region ignored), else English.
export function pickLanguage(saved, preferred = []) {
  if (Object.hasOwn(LANGUAGES, saved ?? '')) return saved;
  for (const tag of preferred ?? []) {
    const base = tag.toLowerCase().split('-')[0];
    if (Object.hasOwn(LANGUAGES, base)) return base;
  }
  return 'en';
}

// A message is a string, or plural forms keyed by Intl.PluralRules category; `count` chooses the form.
const choose = (message, count, rules) =>
  typeof message === 'string' ? message : (message[rules.select(count)] ?? message.other);

// Splits a message around its {placeholders}, filling each from `values`. Values may be DOM nodes.
const fill = (text, values = {}) =>
  text
    .split(/\{(\w+)\}/)
    .map((part, i) => (i % 2 ? (values[part] ?? `{${part}}`) : part))
    .filter(part => part !== '');

export const format = (message, values = {}, rules = plurals) =>
  fill(choose(message, values.count, rules), values).join('');

const message = key => catalog[key] ?? en[key];
export const t = (key, values) => format(message(key), values);
// For messages that wrap an element, such as a bold number: the pieces to append, in reading order.
export const tParts = (key, values) => fill(choose(message(key), values.count, plurals), values);

// Switches to a language once its catalog has loaded. Resolves false if a later request replaced this one.
export async function useLanguage(code) {
  requested = code;
  const next = code === 'en' ? en : (await import(`./lang/${code}.js`)).default;
  if (requested !== code) return false;
  catalog = next;
  lang = code;
  plurals = new Intl.PluralRules(code);
  return true;
}

export function savedLanguage() {
  let saved = null;
  try {
    saved = localStorage.getItem(KEY);
  } catch {
    /* storage blocked: use the browser's languages */
  }
  return pickLanguage(saved, navigator.languages);
}

export function saveLanguage(code) {
  try {
    localStorage.setItem(KEY, code);
  } catch {
    /* private mode: the choice lasts for this visit */
  }
}

// Text written in index.html: data-i18n="key" sets the text, data-i18n-attr="attribute:key …" sets attributes.
export function translatePage() {
  document.documentElement.lang = lang;
  for (const node of document.querySelectorAll('[data-i18n]')) node.textContent = t(node.dataset.i18n);
  for (const node of document.querySelectorAll('[data-i18n-attr]')) {
    for (const pair of node.dataset.i18nAttr.split(' ')) {
      const [attribute, key] = pair.split(':');
      node.setAttribute(attribute, t(key));
    }
  }
}
