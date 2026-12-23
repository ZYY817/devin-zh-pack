import fs from 'node:fs';
import path from 'node:path';
import { detectDevin } from '../detect/index.mjs';
import { writeJson } from '../lib/fs.mjs';
import { flattenResources } from '../resources/index.mjs';

// Evaluate a top-level function declaration from the minified bundle inside a
// `with(env)` sandbox. Any identifier the bundle scope would normally provide
// (memoizers like `e`, helpers, imported values) is resolved through a Proxy:
// known globals pass through, `e(fn)` executes the thunk, and everything else
// resolves to a permissive generic stub. The resource builders are pure object
// literals, so no real module code with side effects ever runs.
export function evaluateBundleFunction(source, functionName, resultVar = null) {
  const marker = `function ${functionName}()`;
  const start = source.indexOf(marker);
  if (start < 0) throw new Error(`在 bundle 中找不到函数 ${functionName}`);
  const braceStart = source.indexOf('{', start + marker.length - 1);
  let depth = 0;
  let end = -1;
  for (let i = braceStart; i < source.length; i++) {
    const ch = source[i];
    if (ch === '{') depth++;
    else if (ch === '}') {
      depth--;
      if (depth === 0) { end = i + 1; break; }
    }
  }
  if (end < 0) throw new Error(`无法解析函数 ${functionName} 的边界`);
  const code = source.slice(start, end);
  const { env, store } = makeSandboxEnv();
  // eslint-disable-next-line no-new-func
  const result = new Function('env', `with(env){ ${code}; return ${functionName}(); }`)(env);
  // The builders assign the resource tree to module-level vars (`sl`, `au`)
  // instead of returning it; fall back to the captured variable.
  if (result !== undefined) return result;
  if (resultVar && store.has(resultVar)) return store.get(resultVar);
  return result;
}

function makeSandboxEnv() {
  const store = new Map();
  const generic = new Proxy(function genericStub() {}, {
    get: (t, k) => (k === Symbol.toPrimitive ? () => '' : generic),
    apply: () => generic,
    construct: () => ({}),
    has: () => true,
  });
  // Devin's `e` helper is a lazy memoizer: `cl = e(thunk)` keeps `cl` callable
  // and evaluates `thunk` on first invocation.
  store.set('e', (fn) => {
    let done = false;
    let value;
    return () => {
      if (!done) { value = typeof fn === 'function' ? fn() : fn; done = true; }
      return value;
    };
  });
  return {
    store,
    env: new Proxy(Object.create(null), {
    has: () => true,
    get: (target, key) => {
      if (key === Symbol.unscopables) return undefined;
      if (store.has(key)) return store.get(key);
      if (typeof key === 'string' && key in globalThis) return globalThis[key];
      return generic;
    },
    set: (target, key, value) => { store.set(key, value); return true; },
    }),
  };
}

function escapeRegExp(text) {
  const specials = new Set([...'^$.|?*+()[]{}', String.fromCharCode(92)]);
  return [...text].map((ch) => specials.has(ch) ? `\\${ch}` : ch).join('');
}

// Newer standalone host chunks lazy-initialize the locale registry:
//   Zu=Hl,Qu=Vu,$u=[{code:`en`...]
// where Hl/Vu are assembled inside memoized resource-builder functions.
// Discover those minified names instead of depending on a fixed build hash.
export function discoverLazyResourceBuilders(source) {
  const registryRe = /([A-Za-z_$][\w$]*)=([A-Za-z_$][\w$]*),\s*([A-Za-z_$][\w$]*)=([A-Za-z_$][\w$]*),\s*([A-Za-z_$][\w$]*)=\[(?:\{code:[\s\S]{0,1500}?)??\{code:[`"']en[`"'],label:[`"']English[`"']\}/;
  const match = registryRe.exec(source);
  if (!match) return null;
  const translationVar = match[2];
  const reviewVar = match[4];
  return {
    translation: { functionName: findLazyInitializer(source, translationVar), resultVar: translationVar },
    review: { functionName: findLazyInitializer(source, reviewVar), resultVar: reviewVar },
  };
}

function findLazyInitializer(source, resultVar) {
  const assignRe = new RegExp(`(^|[^A-Za-z0-9_$])${escapeRegExp(resultVar)}\\s*=\\s*\\{`);
  const assignMatch = assignRe.exec(source);
  if (!assignMatch) throw new Error(`在 bundle 中找不到资源变量 ${resultVar} 的对象赋值`);
  const prefix = source.slice(0, assignMatch.index);
  const fnRe = /function\s+([A-Za-z_$][\w$]*)\(\)\{return\(\1=e\(\(\(\)=>\{/g;
  let last = null;
  let match;
  while ((match = fnRe.exec(prefix))) last = match;
  if (!last) throw new Error(`在 bundle 中找不到资源变量 ${resultVar} 的 lazy 初始化函数`);
  return last[1];
}

export function extractEnglish(devinRoot = null) {
  const target = detectDevin(devinRoot);
  if (!target.hostChunkSource) throw new Error('未找到包含 i18n 资源的 host chunk');
  const lazyBuilders = discoverLazyResourceBuilders(target.hostChunkSource);
  const translationSpec = lazyBuilders?.translation ?? { functionName: 'cl', resultVar: 'sl' };
  const reviewSpec = lazyBuilders?.review ?? { functionName: 'ou', resultVar: 'au' };
  const translation = evaluateBundleFunction(target.hostChunkSource, translationSpec.functionName, translationSpec.resultVar);
  const review = evaluateBundleFunction(target.hostChunkSource, reviewSpec.functionName, reviewSpec.resultVar);
  return { target: { ...target, hostChunkSource: undefined }, translation, review };
}

export function extractToDir(devinRoot, outDir) {
  const { target, translation, review } = extractEnglish(devinRoot);
  const versionDir = path.join(outDir, target.version || 'unknown');
  writeJson(path.join(versionDir, 'en.translation.json'), translation);
  writeJson(path.join(versionDir, 'en.review.json'), review);
  writeJson(path.join(versionDir, 'manifest.json'), {
    devinVersion: target.version,
    devinRoot: target.devinRoot,
    hostChunk: target.hostChunk ? path.basename(target.hostChunk) : null,
    extractedAt: new Date().toISOString(),
    translationStringCount: Object.keys(flattenResources(translation)).length,
    reviewStringCount: Object.keys(flattenResources(review)).length,
  });
  return { versionDir, target, translation, review };
}
