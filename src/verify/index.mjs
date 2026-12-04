import { flattenResources } from '../resources/index.mjs';
import { extractPlaceholders } from '../translate/protect.mjs';

const HTML_TAG_RE = /<\/?[A-Za-z][^>]*>/g;
const CJK_RE = /[一-鿿]/;

function sortedTags(text) {
  return (text.match(HTML_TAG_RE) || []).map((t) => t.replace(/\s+\S+=("[^"]*"|'[^']*'|\S+)/g, '')).sort();
}

export function validateResources(en, zh) {
  const enFlat = flattenResources(en);
  const zhFlat = flattenResources(zh);
  const missingKeys = [];
  const extraKeys = [];
  const placeholderMismatch = [];
  const tagMismatch = [];
  let translatedCount = 0;
  let untranslatedCount = 0;
  const untranslatedSamples = [];

  for (const key of Object.keys(enFlat)) {
    if (!(key in zhFlat)) { missingKeys.push(key); continue; }
    const en = enFlat[key];
    const target = zhFlat[key];
    if (typeof en !== 'string' || typeof target !== 'string') continue;
    const enPh = extractPlaceholders(en).join(',');
    const zhPh = extractPlaceholders(target).join(',');
    if (enPh !== zhPh) placeholderMismatch.push({ key, en: enPh, zh: zhPh });
    const enTags = sortedTags(en).join(',');
    const zhTags = sortedTags(target).join(',');
    if (enTags !== zhTags) tagMismatch.push({ key, en: enTags, zh: zhTags });
    if (CJK_RE.test(target)) translatedCount++;
    else if (en !== target || !/[A-Za-z]/.test(en)) { /* symbol-only strings are fine */ }
    else {
      untranslatedCount++;
      if (untranslatedSamples.length < 50) untranslatedSamples.push(key);
    }
  }
  for (const key of Object.keys(zhFlat)) if (!(key in enFlat)) extraKeys.push(key);

  const total = Object.keys(enFlat).filter((k) => typeof enFlat[k] === 'string').length;
  return {
    total,
    translatedCount,
    untranslatedCount,
    coverage: total ? translatedCount / total : 0,
    missingKeys,
    extraKeys,
    placeholderMismatch,
    tagMismatch,
    untranslatedSamples,
    ok: missingKeys.length === 0 && placeholderMismatch.length === 0 && tagMismatch.length === 0,
  };
}
