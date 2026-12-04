import fs from 'node:fs';
import path from 'node:path';
import { exists, copyFileEnsured, writeJson, readJson, sha256 } from '../lib/fs.mjs';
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

// Install the zh-CN pack:
//  1. backup the original host chunk once (first install wins)
//  2. write the patched host chunk over it
//  3. copy the two zh-CN resource chunks into assets/
//  4. write a rollback manifest for `restore`
export function installPack({ target, distDir, yes = false }) {
  const plan = readJson(path.join(distDir, 'patch-plan.json'));
  const patchedSource = fs.readFileSync(path.join(distDir, plan.patchedChunkFile), 'utf8');
  const hostChunk = target.hostChunk;
  if (!hostChunk) throw new Error('未找到 host chunk');

  const originalSource = fs.readFileSync(hostChunk, 'utf8');
  if (sha256(originalSource) !== plan.originalSha256 && !originalSource.includes(PATCH_MARKER)) {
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
    installedFiles: [
      path.join(target.assetsDir, ZH_TRANSLATION_FILE),
      path.join(target.assetsDir, ZH_REVIEW_FILE),
    ],
  };

  const actions = [];
  if (!exists(backupFile)) actions.push(`备份 ${hostChunk} → ${backupFile}`);
  actions.push(`写入补丁后的 ${hostChunk}`);
  for (const f of manifest.installedFiles) actions.push(`复制资源 → ${f}`);
  actions.push(`写入回滚清单 ${rollbackManifestPath(target.hostDir)}`);

  if (!yes) {
    return { dryRun: true, actions, manifest };
  }

  if (!exists(backupFile)) copyFileEnsured(hostChunk, backupFile);
  fs.writeFileSync(hostChunk, patchedSource, 'utf8');
  copyFileEnsured(path.join(distDir, ZH_TRANSLATION_FILE), manifest.installedFiles[0]);
  copyFileEnsured(path.join(distDir, ZH_REVIEW_FILE), manifest.installedFiles[1]);
  writeJson(rollbackManifestPath(target.hostDir), manifest);
  return { dryRun: false, actions, manifest };
}

export function restorePack({ target, yes = false }) {
  const manifest = currentState(target.hostDir);
  if (!manifest) return { dryRun: !yes, restored: false, reason: '没有找到回滚清单，可能未安装过中文包' };
  const actions = [
    `还原 ${manifest.patchedFile} ← ${manifest.backupFile}`,
    ...manifest.installedFiles.map((f) => `删除 ${f}`),
    `删除 ${rollbackManifestPath(target.hostDir)}`,
  ];
  if (!yes) return { dryRun: true, actions, manifest };

  if (exists(manifest.backupFile)) fs.copyFileSync(manifest.backupFile, manifest.patchedFile);
  for (const f of manifest.installedFiles) if (exists(f)) fs.unlinkSync(f);
  fs.unlinkSync(rollbackManifestPath(target.hostDir));
  return { dryRun: false, restored: true, actions };
}
