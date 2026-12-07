// DOM 兜底运行时核心替换逻辑的自动化测试。
// replaceInRaw 不直接导出——从运行时代码中提取函数体在沙盒里评估。
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const runtimeFile = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)), '..', 'src', 'runtime', 'dom-fallback.js'
);
const source = fs.readFileSync(runtimeFile, 'utf8');

function extractFn(name) {
  const marker = `function ${name}(`;
  const start = source.indexOf(marker);
  assert.ok(start >= 0, `运行时应包含 ${name}`);
  const braceStart = source.indexOf('{', start);
  let depth = 0;
  let end = -1;
  for (let i = braceStart; i < source.length; i++) {
    if (source[i] === '{') depth++;
    else if (source[i] === '}') { depth--; if (depth === 0) { end = i + 1; break; } }
  }
  return source.slice(start, end);
}

const escapeRe = new Function(`${extractFn('escapeRe')}; return escapeRe;`)();
const replaceInRaw = new Function(
  `${extractFn('escapeRe')}\n${extractFn('replaceInRaw')}; return replaceInRaw;`
)();

test('replaceInRaw：常规子串替换并保留原文前后空白', () => {
  assert.equal(
    replaceInRaw('  Save file now  ', 'Save file now', '立即保存文件'),
    '  立即保存文件  '
  );
});

test('replaceInRaw：原文含不规则空白时仍能替换（历史 bug）', () => {
  const out = replaceInRaw('  Save   file\t\tnow ', 'Save file now', '立即保存文件');
  assert.ok(out !== null, '不应返回 null');
  assert.ok(out.includes('立即保存文件'));
  assert.ok(!/save/i.test(out));
});

test('replaceInRaw：译文含美元符号时原样输出（不再需要转义）', () => {
  assert.equal(
    replaceInRaw('Cost report', 'Cost report', '费用 $100 报告'),
    '费用 $100 报告'
  );
});

test('replaceInRaw：文本含正则特殊字符 ( ) [ ] 时按字面匹配', () => {
  assert.equal(
    replaceInRaw('Open (beta) [v2]', 'Open (beta) [v2]', '打开（测试）'),
    '打开（测试）'
  );
});

test('replaceInRaw：无法匹配时返回 null 而不是破坏原文', () => {
  assert.equal(replaceInRaw('nothing here', 'Save file', '保存'), null);
});

test('escapeRe：所有正则元字符都被转义', () => {
  const escaped = escapeRe('a.b*c+d?e^f$g{h}(i)[j]|k\\l');
  assert.equal(escaped, 'a\\.b\\*c\\+d\\?e\\^f\\$g\\{h\\}\\(i\\)\\[j\\]\\|k\\\\l');
});

test('运行时语法有效且不残留 safeRep', () => {
  assert.ok(!source.includes('safeRep'), 'safeRep 应已被完全移除');
  assert.ok(source.includes('replaceInRaw'));
});
