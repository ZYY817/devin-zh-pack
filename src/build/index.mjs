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

// Make a fresh install default to zh-CN when the user has not explicitly
// chosen a language. The exact minified shape is small and stable across the
// observed standalone builds; if it changes, leave the default untouched.
export function patchFallbackLocaleSource(hostSource) {
  const english = '||`en`}catch{return`en`}}';
  const chinese = `||\`${ZH_LOCALE}\`}catch{return\`${ZH_LOCALE}\`}}`;
  if (!hostSource.includes(english)) return { patched: false, source: hostSource };
  return { patched: true, source: hostSource.replace(english, chinese) };
}

// Insert `{code:zh-CN, ...},` into the language registry. Older builds expose
// a direct `gu=[` array; newer standalone builds lazy-initialize the array and
// assign it inside a memoized function. The stable anchor in both layouts is
// the built-in English entry.
export function patchHostChunkSource(hostSource, entry) {
  const withFallback = (source, patched) => {
    const fallback = patchFallbackLocaleSource(source);
    return { patched, source: fallback.source, defaultLocalePatched: fallback.patched };
  };
  if (hostSource.includes(PATCH_MARKER)) {
    return withFallback(hostSource, false);
  }
  const legacyIdx = hostSource.indexOf('gu=[');
  if (legacyIdx >= 0) {
    const at = legacyIdx + 'gu=['.length;
    const source = hostSource.slice(0, at) + entry + hostSource.slice(at);
    return withFallback(source, true);
  }
  const englishEntryRe = /\{code:[`"']en[`"'],label:[`"']English[`"']\},/;
  const match = englishEntryRe.exec(hostSource);
  if (!match) throw new Error('在 host chunk 中找不到语言注册表（gu=[ 或 English 语言项）');
  const at = match.index + match[0].length;
  const source = hostSource.slice(0, at) + entry + hostSource.slice(at);
  return withFallback(source, true);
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
  const { patched, source: patchedSource, defaultLocalePatched } = patchHostChunkSource(hostSource, entry);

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

  const plan = {
    generatedAt: new Date().toISOString(),
    locale: ZH_LOCALE,
    needsPatch: patched,
    defaultLocalePatched,
    loaderNames: names,
    files: [ZH_TRANSLATION_FILE, ZH_REVIEW_FILE],
    patchedChunkFile: 'host-chunk.patched.js',
    originalSha256: sha256(hostSource),
    patchedSha256: sha256(patchedSource),
  };
  writeJson(path.join(outDir, 'patch-plan.json'), plan);
  return { plan, patchedSource };
}
