import site from './site-config.js';
import labels from './labels.js';
import translations from './translations.js';

const locale = site.locale.toLowerCase();
const language = locale.split('-')[0];
const overrides = new Map(
  Object.entries(translations).map(([name, messages]) => [name.toLowerCase(), messages]),
);
const dictionaries = [
  [locale, overrides.get(locale)],
  [language, overrides.get(language)],
  ['en', labels],
];

/** Resolve each message independently. Substitutions are plain text, never markup. */
export function t(key, values = {}) {
  for (const [tag, messages] of dictionaries) {
    if (!messages || !Object.hasOwn(messages, key)) continue;
    let message = messages[key];
    if (message && typeof message === 'object' && Number.isFinite(values.count)) {
      const category = new Intl.PluralRules(tag).select(values.count);
      message = message[category] ?? message.other;
    }
    if (typeof message !== 'string' || !message.trim()) continue;
    return message.replace(/\{(\w+)\}/g, (token, name) =>
      Object.hasOwn(values, name) ? String(values[name]) : token,
    );
  }
  return key;
}

/** Fill the static widget shell before rendering its dynamic content. */
export function localizeWidget(widget) {
  for (const element of widget.querySelectorAll('[data-i18n]')) {
    element.textContent = t(element.dataset.i18n);
  }
  for (const element of widget.querySelectorAll('[data-i18n-aria-label]')) {
    element.setAttribute('aria-label', t(element.dataset.i18nAriaLabel));
  }
}
