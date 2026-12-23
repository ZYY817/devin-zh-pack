import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { loadMemory, saveMemory } from '../src/translate/index.mjs';

function tmpResources() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'devin-zh-memory-'));
}

test('翻译记忆：读取时清除历史条目中的零宽控制字符', () => {
  const dir = tmpResources();
  fs.writeFileSync(path.join(dir, 'translation-memory.json'), JSON.stringify({
    version: 1,
    locale: 'zh-CN',
    entries: { 'Shrink width': '减小\u200B\u200C\uFEFF\u2060宽度' },
  }), 'utf8');
  assert.equal(loadMemory(dir)['Shrink width'], '减小宽度');
});

test('翻译记忆：保存时清除零宽控制字符并继续丢弃保护标记残留', () => {
  const dir = tmpResources();
  saveMemory(dir, {
    'Press Tab': '按 T\u200Bab',
    broken: '坏 ⟦0⟧ 译文',
  });
  const doc = JSON.parse(fs.readFileSync(path.join(dir, 'translation-memory.json'), 'utf8'));
  assert.equal(doc.entries['Press Tab'], '按 Tab');
  assert.equal('broken' in doc.entries, false);
});
