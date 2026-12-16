// 安装/还原链路自动化测试。使用临时目录构造假的 Devin host 环境，
// 不触碰真实 Devin 安装。运行: node --test tests/
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { installPack, restorePack, currentState, rollbackManifestPath } from '../src/install/index.mjs';
import { sha256 } from '../src/lib/fs.mjs';

const PATCHED_MARKER = 'devin-zh-translation.js';
const ORIGINAL_HOST = 'const gu=[{code:`ja`}];console.log("original host chunk");';
const PATCHED_HOST = `const gu=[{code:\`zh-CN\`},/* uses ${PATCHED_MARKER} */{code:\`ja\`}];console.log("original host chunk");`;

function makeEnv() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'devin-zh-test-'));
  const hostDir = path.join(root, 'host');
  const assetsDir = path.join(hostDir, 'assets');
  const distDir = path.join(root, 'dist');
  fs.mkdirSync(assetsDir, { recursive: true });
  fs.mkdirSync(distDir, { recursive: true });

  const hostChunk = path.join(assetsDir, 'chunk-entry-host-editor-mode-menu-abc123.js');
  fs.writeFileSync(hostChunk, ORIGINAL_HOST, 'utf8');

  fs.writeFileSync(path.join(distDir, 'host-chunk.patched.js'), PATCHED_HOST, 'utf8');
  fs.writeFileSync(path.join(distDir, 'devin-zh-translation.js'), 'export default {};', 'utf8');
  fs.writeFileSync(path.join(distDir, 'devin-zh-review.js'), 'export default {};', 'utf8');
  fs.writeFileSync(
    path.join(distDir, 'patch-plan.json'),
    JSON.stringify({
      locale: 'zh-CN',
      patchedChunkFile: 'host-chunk.patched.js',
      originalSha256: sha256(ORIGINAL_HOST),
    }),
    'utf8'
  );

  const target = { hostDir, assetsDir, hostChunk, version: '1.141.2-test' };
  return { root, hostDir, assetsDir, distDir, hostChunk, target };
}

function installYes(env) {
  return installPack({ target: env.target, distDir: env.distDir, yes: true });
}

test('dry-run 不写入任何文件', () => {
  const env = makeEnv();
  const res = installPack({ target: env.target, distDir: env.distDir, yes: false });
  assert.equal(res.dryRun, true);
  assert.ok(res.actions.length > 0);
  assert.equal(fs.readFileSync(env.hostChunk, 'utf8'), ORIGINAL_HOST);
  assert.equal(currentState(env.hostDir), null);
});

test('安装：备份原始文件、写入补丁、复制资源、写入清单（含 backupSha256）', () => {
  const env = makeEnv();
  installYes(env);

  const manifest = currentState(env.hostDir);
  assert.ok(manifest, '回滚清单应存在');
  assert.equal(fs.readFileSync(env.hostChunk, 'utf8'), PATCHED_HOST);
  assert.ok(fs.existsSync(manifest.backupFile), '备份文件应存在');
  assert.equal(fs.readFileSync(manifest.backupFile, 'utf8'), ORIGINAL_HOST, '备份必须是原始内容');
  assert.equal(manifest.backupSha256, sha256(ORIGINAL_HOST));
  for (const f of manifest.installedFiles) assert.ok(fs.existsSync(f), `资源应已复制: ${f}`);
});

test('还原：完整恢复原始字节并清理资源与清单', () => {
  const env = makeEnv();
  installYes(env);
  const res = restorePack({ target: env.target, yes: true });

  assert.equal(res.restored, true);
  assert.equal(fs.readFileSync(env.hostChunk, 'utf8'), ORIGINAL_HOST, 'host chunk 应恢复原始字节');
  assert.equal(currentState(env.hostDir), null, '回滚清单应已删除');
  assert.ok(!fs.existsSync(path.join(env.assetsDir, 'devin-zh-translation.js')));
  assert.ok(!fs.existsSync(path.join(env.assetsDir, 'devin-zh-review.js')));
});

test('还原 dry-run 不做任何修改', () => {
  const env = makeEnv();
  installYes(env);
  const res = restorePack({ target: env.target, yes: false });
  assert.equal(res.dryRun, true);
  assert.equal(fs.readFileSync(env.hostChunk, 'utf8'), PATCHED_HOST);
  assert.ok(currentState(env.hostDir));
});

test('备份丢失时还原必须中止：不删资源、不删清单、host 保持补丁版', () => {
  const env = makeEnv();
  installYes(env);
  const manifest = currentState(env.hostDir);
  fs.unlinkSync(manifest.backupFile); // 模拟备份丢失

  const res = restorePack({ target: env.target, yes: true });
  assert.equal(res.restored, false);
  assert.equal(res.fatal, true);
  assert.match(res.reason, /备份文件丢失/);

  // 关键断言：所有恢复材料必须原样保留
  assert.equal(fs.readFileSync(env.hostChunk, 'utf8'), PATCHED_HOST);
  assert.ok(currentState(env.hostDir), '回滚清单必须保留');
  assert.ok(fs.existsSync(path.join(env.assetsDir, 'devin-zh-translation.js')), '资源不得删除');
  assert.ok(fs.existsSync(path.join(env.assetsDir, 'devin-zh-review.js')), '资源不得删除');
});

test('备份损坏（sha256 不匹配）时还原必须中止', () => {
  const env = makeEnv();
  installYes(env);
  const manifest = currentState(env.hostDir);
  fs.writeFileSync(manifest.backupFile, 'corrupted content', 'utf8');

  const res = restorePack({ target: env.target, yes: true });
  assert.equal(res.restored, false);
  assert.equal(res.fatal, true);
  assert.match(res.reason, /sha256/);
  assert.equal(fs.readFileSync(env.hostChunk, 'utf8'), PATCHED_HOST);
  assert.ok(currentState(env.hostDir));
});

test('旧版清单（无 backupSha256）仍可正常还原', () => {
  const env = makeEnv();
  installYes(env);
  // 模拟旧版本生成的清单：没有 backupSha256 字段
  const mp = rollbackManifestPath(env.hostDir);
  const manifest = JSON.parse(fs.readFileSync(mp, 'utf8'));
  delete manifest.backupSha256;
  fs.writeFileSync(mp, JSON.stringify(manifest), 'utf8');

  const res = restorePack({ target: env.target, yes: true });
  assert.equal(res.restored, true);
  assert.equal(fs.readFileSync(env.hostChunk, 'utf8'), ORIGINAL_HOST);
});

test('重复安装幂等：备份不被补丁内容污染，还原仍得到原始字节', () => {
  const env = makeEnv();
  installYes(env);
  installYes(env); // 第二次安装：host 已是补丁版，备份必须保持原始

  const manifest = currentState(env.hostDir);
  assert.equal(fs.readFileSync(manifest.backupFile, 'utf8'), ORIGINAL_HOST, '备份不得被覆盖成补丁版');

  const res = restorePack({ target: env.target, yes: true });
  assert.equal(res.restored, true);
  assert.equal(fs.readFileSync(env.hostChunk, 'utf8'), ORIGINAL_HOST);
});

test('host 已是补丁版但备份丢失时，安装必须中止而不是用补丁覆盖备份', () => {
  const env = makeEnv();
  installYes(env);
  const manifest = currentState(env.hostDir);
  fs.unlinkSync(manifest.backupFile); // 备份丢失
  fs.unlinkSync(rollbackManifestPath(env.hostDir)); // 清单也丢了，用户直接重装

  assert.throws(() => installYes(env), /备份/);
  // host 不应被二次写入破坏（内容仍是原补丁）
  assert.equal(fs.readFileSync(env.hostChunk, 'utf8'), PATCHED_HOST);
});

test('备份被污染（内容是补丁版）时安装必须中止', () => {
  const env = makeEnv();
  installYes(env);
  // 手工还原 host 到原始状态，但把备份换成补丁内容（模拟早期 bug 污染）
  fs.writeFileSync(env.hostChunk, ORIGINAL_HOST, 'utf8');
  const manifest = currentState(env.hostDir);
  fs.writeFileSync(manifest.backupFile, PATCHED_HOST, 'utf8');

  assert.throws(() => installYes(env), /污染/);
});

test('host chunk 与构建时不一致且未打补丁：拒绝安装', () => {
  const env = makeEnv();
  fs.writeFileSync(env.hostChunk, 'some newer devin version content', 'utf8');
  assert.throws(() => installYes(env), /不一致/);
});

test('未安装过时还原给出友好提示且不改任何东西', () => {
  const env = makeEnv();
  const res = restorePack({ target: env.target, yes: true });
  assert.equal(res.restored, false);
  assert.match(res.reason, /没有找到回滚清单/);
  assert.equal(fs.readFileSync(env.hostChunk, 'utf8'), ORIGINAL_HOST);
});
