import fs from 'node:fs';
import path from 'node:path';
import { exists, walkFiles } from '../lib/fs.mjs';

const HOST_REL = ['resources', 'app', 'out', 'vs', 'workbench', 'devin-webapp-host'];

export function candidateDevinRoots() {
  const local = process.env.LOCALAPPDATA ? path.join(process.env.LOCALAPPDATA, 'Programs', 'Devin') : null;
  const programFiles = process.env['ProgramFiles'] ? path.join(process.env['ProgramFiles'], 'Devin') : null;
  const programFilesX86 = process.env['ProgramFiles(x86)'] ? path.join(process.env['ProgramFiles(x86)'], 'Devin') : null;
  const roots = [local, programFiles, programFilesX86];
  // Devin 常被手工装到非系统盘根目录（如 D:\Devin、F:\Devin）。
  // 逐盘符探测固定路径，成本只有一次 exists 检查。
  if (process.platform === 'win32') {
    for (let c = 67; c <= 90; c++) { // C..Z
      const letter = String.fromCharCode(c);
      const candidate = `${letter}:/Devin`;
      if (exists(path.join(candidate, 'resources', 'app', 'package.json'))) roots.push(candidate);
    }
  }
  // 最后手段：正在运行的 Devin 进程路径（本工具常在被补丁的 Devin 里运行）。
  if (!roots.length && process.env.DEVIN_ROOT) roots.push(process.env.DEVIN_ROOT);
  return [...new Set(roots.filter(Boolean))];
}

export function resolveHostDir(devinRoot) {
  return path.join(devinRoot, ...HOST_REL);
}

export function detectDevin(rootOverride = null) {
  const roots = rootOverride ? [rootOverride] : candidateDevinRoots();
  for (const root of roots) {
    const appDir = path.join(root, 'resources', 'app');
    const pkgFile = path.join(appDir, 'package.json');
    const hostDir = resolveHostDir(root);
    const indexFile = path.join(hostDir, 'index.js');
    if (!exists(pkgFile) || !exists(indexFile)) continue;
    const pkg = JSON.parse(fs.readFileSync(pkgFile, 'utf8'));
    const assetsDir = path.join(hostDir, 'assets');
    const hostChunks = findHostChunks(assetsDir);
    const hostChunk = hostChunks[0] ?? null;
    return {
      devinRoot: root,
      appDir,
      version: pkg.version || null,
      hostDir,
      indexFile,
      assetsDir,
      hostChunk,
      hostChunks,
      hostChunkSource: hostChunk ? fs.readFileSync(hostChunk, 'utf8') : null,
    };
  }
  throw new Error(`未找到 Devin 安装目录。已尝试: ${roots.join(', ')}`);
}

// Find ALL chunks that carry the language registry. Most builds have exactly
// one, but some distributions may split modes across chunks — patching only
// the first would leave the other mode in English.
export function findHostChunks(assetsDir) {
  const preferred = walkFiles(assetsDir, (f) => /chunk-entry-host-.*\.js$/i.test(path.basename(f)));
  const candidates = preferred.length ? preferred : walkFiles(assetsDir, (f) => f.endsWith('.js'));
  const found = [];
  for (const file of candidates) {
    let text;
    try { text = fs.readFileSync(file, 'utf8'); } catch { continue; }
    if (text.includes('devin-language') && /=\[\{code:/.test(text) && /code:[`"']ja[`"']/.test(text)) found.push(file);
  }
  return found;
}

export function findHostChunk(assetsDir) {
  return findHostChunks(assetsDir)[0] ?? null;
}

function findFunctionNameBefore(source, index) {
  const at = source.lastIndexOf('function ', index);
  if (at < 0) return null;
  const match = /^function\s+([A-Za-z_$][\w$]*)\(/.exec(source.slice(at, at + 200));
  return match?.[1] ?? null;
}

function findRegistryInitializer(source, assignIndex) {
  return findFunctionNameBefore(source, assignIndex);
}

// Resolve minified export aliases: the host chunk ends with an `export { x as a, ... }` statement.
// Locale internals are discovered structurally because both the minified names
// and exported aliases change between standalone builds.
export function resolveHostExports(source) {
  const exportMatch = source.match(/export\s*\{([^}]+)\}\s*;?\s*$/);
  const map = {};
  if (exportMatch) {
    for (const part of exportMatch[1].split(',')) {
      const m = part.trim().match(/^([A-Za-z_$][\w$]*)\s+as\s+([A-Za-z_$][\w$]*)$/);
      if (m) map[m[1]] = m[2];
    }
  }

  let languageListVar = null;
  let registryInitializer = null;
  const lazyRegistryRe = /([A-Za-z_$][\w$]*)=([A-Za-z_$][\w$]*),\s*([A-Za-z_$][\w$]*)=([A-Za-z_$][\w$]*),\s*([A-Za-z_$][\w$]*)=\[(?:\{code:[\s\S]{0,1500}?)??\{code:[`"']en[`"'],label:[`"']English[`"']\}/;
  const lazyMatch = lazyRegistryRe.exec(source);
  if (lazyMatch) {
    languageListVar = lazyMatch[5];
    registryInitializer = findRegistryInitializer(source, lazyMatch.index);
  } else {
    const legacyRe = /(?:^|[,;])([A-Za-z_$][\w$]*)=\[(?:\{code:[\s\S]{0,1500}?)??\{code:[`"']en[`"'],label:[`"']English[`"']\}/;
    const legacyMatch = legacyRe.exec(source);
    if (legacyMatch) languageListVar = legacyMatch[1];
  }

  const defaultLocaleRe = /function\s+([A-Za-z_$][\w$]*)\(\)\{try\{return localStorage\.getItem\([^)]+\)\|\|`(?:en|zh-CN)`\}catch\{return`(?:en|zh-CN)`\}\}/;
  const defaultLocaleMatch = defaultLocaleRe.exec(source);
  const defaultLocaleFn = defaultLocaleMatch?.[1] ?? null;
  let getLocaleFn = null;
  if (defaultLocaleFn) {
    const getLocaleNeedle = `??${defaultLocaleFn}()`;
    const getLocaleAt = source.indexOf(getLocaleNeedle);
    if (getLocaleAt >= 0) getLocaleFn = findFunctionNameBefore(source, getLocaleAt);
  }
  const persistLocaleFn = /function\s+([A-Za-z_$][\w$]*)\(e\)\{try\{localStorage\.setItem\(/.exec(source)?.[1] ?? null;

  return {
    map,
    initLocales: (registryInitializer && map[registryInitializer]) || map._u || map.Mf || null,
    initI18n: map.Jd || map.Mf || null,
    i18n: map.at || map.ut || null,
    languageList: (languageListVar && map[languageListVar]) || map.gu || map.Tf || null,
    getLocale: (getLocaleFn && map[getLocaleFn]) || (defaultLocaleFn && map[defaultLocaleFn]) || map.XL || map.TB || null,
    persistLocale: (persistLocaleFn && map[persistLocaleFn]) || map.$L || map.FB || null,
    initLocaleStorage: map.rR || map.MB || null,
  };
}

export function inspectTarget(devinRoot = null) {
  const t = detectDevin(devinRoot);
  const exportsInfo = t.hostChunkSource ? resolveHostExports(t.hostChunkSource) : null;
  return { ...t, hostChunkSource: undefined, exportsInfo };
}
