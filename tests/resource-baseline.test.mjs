// 跨版本译文基线选择的自动化测试。
// 运行: node --test tests/
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { chooseResourceBaseline } from '../src/resources/baseline.mjs';

function writePair(root, version, ns = 'translation') {
  const dir = path.join(root, version);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, `en.${ns}.json`), '{}', 'utf8');
  fs.writeFileSync(path.join(dir, `zh-CN.${ns}.json`), '{}', 'utf8');
  return dir;
}

test('baseline：当前版本已有 en+zh-CN 资源时优先使用当前版本', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'devin-zh-baseline-'));
  const current = writePair(root, '1.149.1');
  writePair(root, '1.141.2');
  const r = chooseResourceBaseline(root, '1.149.1', 'translation');
  assert.equal(r.dir, current);
  assert.equal(r.reusedFrom, null);
});

test('baseline：新版本目录没有译文时复用最新旧版本资源', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'devin-zh-baseline-'));
  writePair(root, '1.141.2');
  const newest = writePair(root, '1.148.0');
  fs.mkdirSync(path.join(root, '1.149.1'), { recursive: true });
  const r = chooseResourceBaseline(root, '1.149.1', 'translation');
  assert.equal(r.dir, newest);
  assert.equal(r.reusedFrom, newest);
});

test('baseline：没有任何可复用资源时返回目标目录且不报错', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'devin-zh-baseline-'));
  const r = chooseResourceBaseline(root, '1.149.1', 'translation');
  assert.equal(r.dir, path.join(root, '1.149.1'));
  assert.equal(r.reusedFrom, null);
});
