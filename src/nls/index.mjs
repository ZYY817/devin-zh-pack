// NLS 层补丁：Devin Desktop 的 VS Code 外壳（菜单/对话框/编辑器/终端等）
// 走 _VSCODE_NLS_MESSAGES，运行时消费的是 clp 缓存里的 nls.messages.json
// （由已安装的 zh-hans 语言包 + out/nls.metadata.json 生成）。
// 本模块把缓存数组中仍为英文的条目原地替换为中文。
// 缓存在 Devin 升级 / 损坏标记后会重建 —— 因此补丁设计为可重放。
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { exists, sha256, writeJson } from '../lib/fs.mjs';

const CLP_DIR = path.join(os.homedir(), 'AppData', 'Roaming', 'Devin', 'clp');
const BACKUP_DIR = path.join(os.homedir(), 'AppData', 'Roaming', 'Devin', 'clp', '.devin-zh-backup');

// 找到所有生效的 clp 缓存 nls.messages.json
export function findNlsCaches(clpDir = CLP_DIR) {
  const found = [];
  if (!exists(clpDir)) return found;
  for (const localeDir of fs.readdirSync(clpDir)) {
    const ld = path.join(clpDir, localeDir);
    if (!fs.statSync(ld).isDirectory()) continue;
    for (const hashDir of fs.readdirSync(ld)) {
      const f = path.join(ld, hashDir, 'nls.messages.json');
      if (exists(f)) found.push({ locale: localeDir, file: f });
    }
  }
  return found;
}

// 统计数组中仍为英文的条目（供诊断）
export function scanNlsFile(file) {
  const arr = JSON.parse(fs.readFileSync(file, 'utf8'));
  const hasHan = (s) => /[一-鿿]/.test(s);
  const english = arr.filter((s) => typeof s === 'string' && s.length > 2 && /[A-Za-z]{3,}/.test(s) && !hasHan(s));
  return { total: arr.length, english: english.length, file };
}

// 应用译文词典：dict = { 英文原文: 中文 }
// 只替换仍与英文原文一致的条目（已是中文/其他语言的不动），保持数组长度与下标。
// 保护：{0}/{1} 占位符数量必须一致；&& 助记符必须保留。
export function applyNlsTranslations(file, dict, { backupDir = BACKUP_DIR } = {}) {
  const raw = fs.readFileSync(file, 'utf8');
  const arr = JSON.parse(raw);
  const hasHan = (s) => /[一-鿿]/.test(s);
  const stats = { applied: 0, skippedMismatch: 0, skippedUnsafe: 0 };

  for (let i = 0; i < arr.length; i++) {
    const s = arr[i];
    if (typeof s !== 'string' || hasHan(s)) continue;
    const zh = dict[s];
    if (!zh) continue;
    // 安全校验：{n} 占位符集合一致
    const ph = (t) => (t.match(/\{\d+\}/g) || []).sort().join('|');
    if (ph(s) !== ph(zh)) { stats.skippedUnsafe++; continue; }
    // 安全校验：原文含 && 助记符时译文必须也含
    if (/&&\w?/.test(s) && !/&&\w?/.test(zh)) { stats.skippedUnsafe++; continue; }
    arr[i] = zh;
    stats.applied++;
  }

  if (stats.applied > 0) {
    fs.mkdirSync(backupDir, { recursive: true });
    const bak = path.join(backupDir, `${path.basename(path.dirname(file))}-nls.messages.json`);
    if (!exists(bak)) fs.copyFileSync(file, bak);
    fs.writeFileSync(file, JSON.stringify(arr), 'utf8');
  }
  return { file, shaBefore: sha256(raw), ...stats };
}
