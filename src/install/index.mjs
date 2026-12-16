import fs from 'node:fs';
import path from 'node:path';
import { exists, copyFileEnsured, writeJson, readJson, sha256, writeFileAtomic } from '../lib/fs.mjs';
import { PATCH_MARKER, ZH_TRANSLATION_FILE, ZH_REVIEW_FILE } from '../build/index.mjs';

const STATE_DIR = '.devin-zh';
const ROLLBACK_FILE = 'rollback.json';

export function rollbackManifestPath(hostDir) {
  return path.join(hostDir, STATE_DIR, ROLLBACK_FILE);
}

export function currentState(hostDir) {
  const file = rollbackManifestPath(hostDir);
  return exists(file) ? readJson(file) : null;
}

// Install the zh-CN pack. Write order is failure-aware:
//  1. backup the original host chunk once (first install wins)
//  2. copy the two zh-CN resource chunks into assets/
//  3. atomically write the patched host chunk (LAST mutation of Devin files —
//     if anything above fails, the install is simply absent, not half-broken)
//  4. write the rollback manifest
// The manifest records backupSha256 so restore can verify backup integrity.
export function installPack({ target, distDir, yes = false }) {
  const plan = readJson(path.join(distDir, 'patch-plan.json'));
  const patchedSource = fs.readFileSync(path.join(distDir, plan.patchedChunkFile), 'utf8');
  const hostChunk = target.hostChunk;
  if (!hostChunk) throw new Error('未找到 host chunk');

  const originalSource = fs.readFileSync(hostChunk, 'utf8');
  const alreadyPatched = originalSource.includes(PATCH_MARKER);
  if (sha256(originalSource) !== plan.originalSha256 && !alreadyPatched) {
    throw new Error(
      'host chunk 内容与构建时不一致（Devin 可能已更新）。请重新运行 extract → translate → build。'
    );
  }

  const stateDir = path.join(target.hostDir, STATE_DIR);
  const backupFile = path.join(stateDir, `backup-${path.basename(hostChunk)}`);
  const manifest = {
    installedAt: new Date().toISOString(),
    devinVersion: target.version,
    locale: plan.locale,
    patchedFile: hostChunk,
    backupFile,
    backupSha256: alreadyPatched && exists(backupFile)
      ? sha256(fs.readFileSync(backupFile, 'utf8'))
      : sha256(originalSource),
    installedFiles: [
      path.join(target.assetsDir, ZH_TRANSLATION_FILE),
      path.join(target.assetsDir, ZH_REVIEW_FILE),
    ],
  };

  const actions = [];
  if (!exists(backupFile)) actions.push(`备份 ${hostChunk} → ${backupFile}`);
  for (const f of manifest.installedFiles) actions.push(`复制资源 → ${f}`);
  actions.push(`写入补丁后的 ${hostChunk}`);
  actions.push(`写入回滚清单 ${rollbackManifestPath(target.hostDir)}`);

  // 备份安全校验在 dry-run 之前执行：dry-run 也应暴露致命问题。
  // 重装时 host chunk 已是补丁版，绝不能用它覆盖原始备份——否则备份丢失后无法还原。
  if (!exists(backupFile) && alreadyPatched) {
    throw new Error(
      'host chunk 已是补丁版但找不到原始备份。为避免备份被污染，已中止安装。\n' +
      '请先还原 Devin（重装 Devin 或恢复原始 host chunk）后再安装。'
    );
  }
  if (exists(backupFile)) {
    // 备份不能本身是补丁版（早期版本 bug 或手工误操作可能污染备份）。
    const backupSource = fs.readFileSync(backupFile, 'utf8');
    if (backupSource.includes(PATCH_MARKER)) {
      throw new Error(
        `备份文件 ${backupFile} 内容是补丁版而非原始版（备份已污染）。\n` +
        '为避免永久丢失原始 host chunk，已中止安装。请手工恢复原始文件后重试。'
      );
    }
  }

  if (!yes) {
    return { dryRun: true, actions, manifest };
  }

  if (!exists(backupFile)) copyFileEnsured(hostChunk, backupFile);

  copyFileEnsured(path.join(distDir, ZH_TRANSLATION_FILE), manifest.installedFiles[0]);
  copyFileEnsured(path.join(distDir, ZH_REVIEW_FILE), manifest.installedFiles[1]);
  writeFileAtomic(hostChunk, patchedSource);
  writeJson(rollbackManifestPath(target.hostDir), manifest);
  return { dryRun: false, actions, manifest };
}

// Restore the original host chunk. Safety rules:
//  - backup missing/corrupted → abort WITHOUT deleting resources or manifest,
//    so the user keeps every recovery artifact and can retry
//  - restore the patched file FIRST; only after it is back in place do we
//    remove the resource chunks and the rollback manifest
export function restorePack({ target, yes = false }) {
  const manifest = currentState(target.hostDir);
  if (!manifest) return { dryRun: !yes, restored: false, reason: '没有找到回滚清单，可能未安装过中文包' };

  const backupMissing = !exists(manifest.backupFile);
  let backupCorrupt = false;
  if (!backupMissing && manifest.backupSha256) {
    const actual = sha256(fs.readFileSync(manifest.backupFile, 'utf8'));
    backupCorrupt = actual !== manifest.backupSha256;
  }

  if (backupMissing || backupCorrupt) {
    const reason = backupMissing
      ? `备份文件丢失: ${manifest.backupFile}。无法安全还原——已保留全部补丁文件与回滚清单，未做任何修改。\n` +
        '恢复方法：重装同版本 Devin 找回原始 host chunk，或把备份放回原位后重试。'
      : `备份文件校验失败（sha256 不匹配）: ${manifest.backupFile}。文件可能已损坏或被污染，已中止还原，未做任何修改。`;
    return { dryRun: !yes, restored: false, fatal: true, reason, actions: [], manifest };
  }

  const actions = [
    `还原 ${manifest.patchedFile} ← ${manifest.backupFile}`,
    ...manifest.installedFiles.map((f) => `删除 ${f}`),
    `删除 ${rollbackManifestPath(target.hostDir)}`,
  ];
  if (!yes) return { dryRun: true, actions, manifest };

  fs.copyFileSync(manifest.backupFile, manifest.patchedFile);
  // 只有原始文件确实写回去了，才允许清理资源与清单。
  for (const f of manifest.installedFiles) if (exists(f)) fs.unlinkSync(f);
  fs.unlinkSync(rollbackManifestPath(target.hostDir));
  return { dryRun: false, restored: true, actions };
}
