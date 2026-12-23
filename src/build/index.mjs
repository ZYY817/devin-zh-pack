import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readJson, writeJson, sha256, exists } from '../lib/fs.mjs';
import { flattenResources } from '../resources/index.mjs';

export const ZH_LOCALE = 'zh-CN';
export const ZH_TRANSLATION_FILE = 'devin-zh-translation.js';
export const ZH_REVIEW_FILE = 'devin-zh-review.js';
export const PATCH_MARKER = 'devin-zh-translation.js';

// The minified names of the vite preload helper (`fu`) and `__vite__mapDeps`
// change between Devin versions, so discover them from an existing locale
// entry instead of hardcoding.
export function discoverLoaderNames(hostSource) {
  const m = hostSource.match(
    /translation:\(\)=>([A-Za-z_$][\w$]*)\(\(\)=>import\(`\.\/chunk-(?:ja|de|pt|es)-[^`]+`\)\.then\(e=>e\.default\),(__vite__mapDeps)\(\[\d+,1\]\),import\.meta\.url\)/
  );
  if (!m) throw new Error('无法在 host chunk 中识别语言懒加载模板（fu/__vite__mapDeps）');
  return { preloadFn: m[1], mapDeps: m[2] };
}

export function buildZhRegistryEntry({ preloadFn, mapDeps }) {
  const loader = (file) =>
    `()=>${preloadFn}(()=>import(\`./${file}\`).then(e=>e.default),${mapDeps}([]),import.meta.url)`;
  return `{code:\`${ZH_LOCALE}\`,label:\`简体中文\`,translation:${loader(ZH_TRANSLATION_FILE)},review:${loader(ZH_REVIEW_FILE)}},`;
}

// Discover the minified variable name of the language registry array
// (`<var>=[{code:...`). The name changes between Devin builds (gu, $u, …),
// so it must never be hardcoded.
export function discoverRegistryAnchor(hostSource) {
  const m = hostSource.match(/([A-Za-z_$][\w$]*)=\[\{code:/);
  if (!m) throw new Error('在 host chunk 中找不到语言注册表（动态锚点 <var>=[{code:）');
  return { varName: m[1], insertAt: m.index + m[1].length + 2 };
}

// Insert `{code:zh-CN, ...},` at the head of the language registry array.
export function patchHostChunkSource(hostSource, entry) {
  if (hostSource.includes(PATCH_MARKER)) {
    return { patched: false, source: hostSource };
  }
  // Devin 官方若哪天原生提供 zh-CN，不得重复注册。
  if (hostSource.includes('code:`zh-CN`')) {
    throw new Error('host chunk 已包含 zh-CN 注册项（Devin 可能已官方支持中文）——无需补丁，请直接还原并使用官方语言');
  }
  const { insertAt } = discoverRegistryAnchor(hostSource);
  const source = hostSource.slice(0, insertAt) + entry + hostSource.slice(insertAt);
  return { patched: true, source };
}

// The webview's localStorage is ephemeral in practice: a manually-set
// devin-language does not survive a Devin restart, so the UI silently
// falls back to English. Patch the locale getter's fallback default to
// zh-CN. Users can still override with any locale via localStorage —
// an explicitly stored value always wins over the fallback.
// The minified local var holding the storage key is discovered dynamically.
export function patchDefaultLocale(source) {
  const m = source.match(/localStorage\.getItem\(([A-Za-z_$][\w$]*)\)\|\|`en`/);
  if (!m) return { patched: false, source, reason: 'fallback-pattern-not-found' };
  const v = m[1];
  if (!source.includes(`${v}=\`devin-language\``)) {
    return { patched: false, source, reason: 'key-var-mismatch' };
  }
  const needle = `localStorage.getItem(${v})||\`en\``;
  if (source.indexOf(needle) !== source.lastIndexOf(needle)) {
    return { patched: false, source, reason: 'fallback-pattern-not-unique' };
  }
  return {
    patched: true,
    source: source.replace(needle, `localStorage.getItem(${v})||\`zh-CN\``),
  };
}

// zh-CN is a client-side pack locale, not one of Devin's server-supported
// language enum values. The stock language picker both writes localStorage and
// PUTs the choice to /users/ui-language; for zh-CN that server write fails and
// the app shows displayLanguage.saveFailed, then the server value (for example
// zh-TW) wins again on the next initialization.
//
// Devin already has a local-only escape hatch for exactly this class of locale:
// the pseudo locale object CD. Language persistence deliberately skips the
// server mutation when code === CD.code, and the initialization hook treats
// CD.code as a local override with priority over the server value. Production
// builds never enable pseudo localization, so repurposing that object does not
// remove any user-facing feature. Patch CD.code from xxx to zh-CN, making the
// pack locale local-only instead of server-synchronized.
export function patchLocalOnlyLocale(source) {
  const pseudoRe = /\{code:`xxx`,label:`XXX \(Pseudo\)`\}/g;
  const matches = [...source.matchAll(pseudoRe)];
  if (matches.length === 0) {
    if (source.includes('{code:`zh-CN`,label:`XXX (Pseudo)`}')) {
      return { patched: true, source, alreadyPatched: true };
    }
    return { patched: false, source, reason: 'pseudo-locale-object-not-found' };
  }
  if (matches.length !== 1) {
    return { patched: false, source, reason: 'pseudo-locale-object-not-unique' };
  }
  const original = matches[0][0];
  const replacement = original.replace('code:`xxx`', `code:\`${ZH_LOCALE}\``);
  return {
    patched: true,
    source: source.slice(0, matches[0].index) + replacement + source.slice(matches[0].index + original.length),
  };
}

export function emitResourceChunk(resources) {
  return `export default ${JSON.stringify(resources)};\n`;
}

// The zh-CN translation chunk also carries the DOM-fallback runtime (module
// side effects) so it activates automatically when i18next loads the pack.
export function emitTranslationChunk(resources, domDict, runtimeSource) {
  const dictJson = JSON.stringify(domDict || {});
  const runtime = runtimeSource.replaceAll('__DOM_DICT__', () => dictJson);
  if (runtime.includes('__DOM_DICT__')) throw new Error('DOM 词典占位符未被替换');
  return `export default ${JSON.stringify(resources)};\n${runtime}\n`;
}

// Build the full install payload into outDir.
export function buildPackage({ versionDir, hostSource, outDir, resourcesDir = 'resources' }) {
  const translationFile = path.join(versionDir, 'zh-CN.translation.json');
  const reviewFile = path.join(versionDir, 'zh-CN.review.json');
  if (!exists(translationFile) || !exists(reviewFile)) {
    throw new Error(`缺少中文资源文件，请先运行 translate: ${versionDir}`);
  }
  const translation = readJson(translationFile);
  const review = readJson(reviewFile);
  const names = discoverLoaderNames(hostSource);
  const entry = buildZhRegistryEntry(names);
  const { patched, source: entryPatched } = patchHostChunkSource(hostSource, entry);
  // Second patch layer: zh-CN becomes the fallback default locale so the UI
  // survives restarts without manual localStorage setup.
  const localePatch = patchDefaultLocale(entryPatched);
  // Third patch layer: keep zh-CN client-local so the server language enum
  // cannot reject it or overwrite it with an officially supported locale.
  const localOnlyPatch = patchLocalOnlyLocale(localePatch.source);
  const patchedSource = localOnlyPatch.source;

  const domDictFile = path.join(resourcesDir, 'dom-fallback.json');
  const runtimeFile = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'runtime', 'dom-fallback.js');
  const domDictRaw = exists(domDictFile) ? readJson(domDictFile) : {};
  // Auto-derive DOM pairs from the i18n corpus: any UI string that renders
  // through a non-i18next path (server data, hardcoded workbench DOM) still
  // gets translated if it matches a known string. Curated entries win.
  const enFile = path.join(versionDir, 'en.translation.json');
  const derived = {};
  if (exists(enFile)) {
    const enFlat = flattenResources(readJson(enFile));
    const zhFlat = flattenResources(translation);
    const seen = {};
    const ambiguous = new Set();
    for (const k of Object.keys(enFlat)) {
      const e = enFlat[k];
      const z = zhFlat[k];
      if (typeof e !== 'string' || typeof z !== 'string' || z === e) continue;
      if (e.length < 2 || e.length > 80 || /[{}<>]/.test(e) || /[{}<>]/.test(z)) continue;
      if (!/[A-Za-z]/.test(e)) continue;
      // One English string mapping to multiple Chinese values across keys is
      // context-ambiguous (Plan=套餐 vs 计划) — exclude from derivation and
      // let the missing-collector + curated entries decide per context.
      if (seen[e] !== undefined && seen[e] !== z) { ambiguous.add(e); continue; }
      seen[e] = z;
      derived[e] = z;
    }
    for (const e of ambiguous) delete derived[e];
  }
  // Curated entries become the trusted tier (allowed inside soft-skipped
  // UI containers); auto-derived pairs stay behind the skip checks.
  const curated = domDictRaw.entries || {};
  for (const e of Object.keys(curated)) delete derived[e];
  const domDict = {
    e: derived,
    a: domDictRaw.annotate || {},
    p: domDictRaw.patterns || [],
    t: curated,
  };
  const runtimeSource = fs.readFileSync(runtimeFile, 'utf8');

  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, ZH_TRANSLATION_FILE), emitTranslationChunk(translation, domDict, runtimeSource), 'utf8');
  // Review chunk gets the runtime too: if the review UI lives in a separate
  // document, its DOM fallback activates there; the __devinZh flag prevents
  // double observers when both chunks load in the same document.
  fs.writeFileSync(path.join(outDir, ZH_REVIEW_FILE), emitTranslationChunk(review, domDict, runtimeSource), 'utf8');
  fs.writeFileSync(path.join(outDir, 'host-chunk.patched.js'), patchedSource, 'utf8');

  if (!localePatch.patched) {
    console.warn(`  警告：默认语言补丁未应用（${localePatch.reason}）——重启后界面可能回退英文`);
  }
  if (!localOnlyPatch.patched) {
    console.warn(`  警告：本地语言补丁未应用（${localOnlyPatch.reason}）——切换简体中文时可能提示服务器保存失败`);
  }
  const plan = {
    generatedAt: new Date().toISOString(),
    locale: ZH_LOCALE,
    needsPatch: patched,
    defaultLocalePatched: localePatch.patched,
    localOnlyLocalePatched: localOnlyPatch.patched,
    loaderNames: names,
    files: [ZH_TRANSLATION_FILE, ZH_REVIEW_FILE],
    patchedChunkFile: 'host-chunk.patched.js',
    originalSha256: sha256(hostSource),
    patchedSha256: sha256(patchedSource),
  };
  writeJson(path.join(outDir, 'patch-plan.json'), plan);
  return { plan, patchedSource };
}
