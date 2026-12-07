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

// Resolve minified export aliases: the host chunk ends with an `export { x as a, ... }` statement.
export function resolveHostExports(source) {
  const exportMatch = source.match(/export\s*\{([^}]+)\}\s*;?\s*$/);
  const map = {};
  if (exportMatch) {
    for (const part of exportMatch[1].split(',')) {
      const m = part.trim().match(/^([A-Za-z_$][\w$]*)\s+as\s+([A-Za-z_$][\w$]*)$/);
      if (m) map[m[1]] = m[2];
    }
  }
  return {
    map,
    initLocales: map._u || null,
    initI18n: map.Jd || null,
    i18n: map.at || null,
    languageList: map.gu || null,
    getLocale: map.XL || null,
    persistLocale: map.$L || null,
    initLocaleStorage: map.rR || null,
  };
}

export function inspectTarget(devinRoot = null) {
  const t = detectDevin(devinRoot);
  const exportsInfo = t.hostChunkSource ? resolveHostExports(t.hostChunkSource) : null;
  return { ...t, hostChunkSource: undefined, exportsInfo };
}
