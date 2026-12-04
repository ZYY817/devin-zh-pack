import fs from 'node:fs';
import path from 'node:path';
import { flattenResources, mapResourceStrings } from '../resources/index.mjs';
import { readJson, writeJson, exists } from '../lib/fs.mjs';
import { parseTinyYaml } from '../lib/tinyyaml.mjs';
import { CORE_DICTIONARY } from './dictionary.mjs';
import { protectText, unprotectText, extractPlaceholders } from './protect.mjs';
import { createProvider } from './providers.mjs';

export function loadGlossary(resourcesDir) {
  const file = path.join(resourcesDir, 'glossary.yml');
  if (!exists(file)) return { terms: {}, text: '' };
  const doc = parseTinyYaml(fs.readFileSync(file, 'utf8'));
  const terms = doc.terms || {};
  const text = Object.entries(terms).map(([en, zh]) => `${en} → ${zh}`).join('\n');
  return { terms, text };
}

export function loadOverrides(resourcesDir, namespace) {
  const file = path.join(resourcesDir, 'overrides.yml');
  if (!exists(file)) return {};
  const doc = parseTinyYaml(fs.readFileSync(file, 'utf8'));
  return doc[namespace] || {};
}

export function loadMemory(resourcesDir) {
  const file = path.join(resourcesDir, 'translation-memory.json');
  if (!exists(file)) return {};
  const doc = readJson(file);
  return doc.entries || {};
}

export function saveMemory(resourcesDir, entries) {
  // Never persist results that still contain un-restored protection tokens.
  const clean = {};
  for (const [k, v] of Object.entries(entries)) {
    if (typeof v === 'string' && !/⟦\d+⟧/.test(v)) clean[k] = v;
  }
  writeJson(path.join(resourcesDir, 'translation-memory.json'), {
    version: 1,
    locale: 'zh-CN',
    updatedAt: new Date().toISOString(),
    entries: clean,
  });
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export async function translateResources(source, {
  namespace = 'translation',
  providerName = 'echo',
  providerOpts = {},
  resourcesDir = 'resources',
  batchSize = 25,
  retries = 3,
  delayMs = 400,
  limit = null,
  onProgress = null,
}) {
  const flat = flattenResources(source);
  const overrides = loadOverrides(resourcesDir, namespace);
  const glossary = loadGlossary(resourcesDir);
  const memory = loadMemory(resourcesDir);

  const result = {};
  const pending = []; // {key, source, protected, tokens}
  const stats = { total: 0, override: 0, dictionary: 0, memory: 0, provider: 0, untranslated: 0 };

  let entries = Object.entries(flat);
  if (limit) entries = entries.slice(0, limit);
  stats.total = entries.length;

  for (const [key, en] of entries) {
    if (typeof en !== 'string') { result[key] = en; continue; }
    if (overrides[key]) { result[key] = overrides[key]; stats.override++; continue; }
    if (CORE_DICTIONARY[en]) { result[key] = CORE_DICTIONARY[en]; stats.dictionary++; continue; }
    if (memory[en] && !/⟦\d+⟧/.test(memory[en])) { result[key] = memory[en]; stats.memory++; continue; }
    if (memory[en]) delete memory[en];
    const { text, tokens } = protectText(en);
    pending.push({ key, source: en, protectedText: text, tokens });
  }

  if (pending.length && providerName !== 'none') {
    const provider = createProvider(providerName, { ...providerOpts, glossaryText: glossary.text });
    for (let i = 0; i < pending.length; i += batchSize) {
      const batch = pending.slice(i, i + batchSize);
      let translated = null;
      for (let attempt = 1; attempt <= retries; attempt++) {
        try {
          translated = await provider.translate(batch.map((b) => b.protectedText));
          break;
        } catch (err) {
          if (attempt === retries) {
            console.error(`批次 ${i}–${i + batch.length} 翻译失败(${provider.name}): ${err.message}`);
          } else {
            await sleep(delayMs * attempt * 2);
          }
        }
      }
      batch.forEach((item, j) => {
        const raw = translated?.[j];
        const zh = raw ? unprotectText(raw, item.tokens) : null;
        if (zh && zh.trim()) {
          result[item.key] = zh;
          memory[item.source] = zh;
          stats.provider++;
        } else {
          result[item.key] = item.source;
          stats.untranslated++;
        }
      });
      onProgress?.({ done: Math.min(i + batchSize, pending.length), pending: pending.length, stats });
      if (delayMs) await sleep(delayMs);
    }
  } else {
    for (const item of pending) { result[item.key] = item.source; stats.untranslated++; }
  }

  saveMemory(resourcesDir, memory);
  const translated = mapResourceStrings(source, (value, p) => (p in result ? result[p] : value));
  return { translated, stats };
}
