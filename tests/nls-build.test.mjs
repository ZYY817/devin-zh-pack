// NLS 补丁安全校验与 host chunk 补丁构建的自动化测试。
// 运行: node --test tests/
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { applyNlsTranslations, scanNlsFile } from '../src/nls/index.mjs';
import { patchHostChunkSource, buildZhRegistryEntry, discoverLoaderNames, patchDefaultLocale, patchLocalOnlyLocale } from '../src/build/index.mjs';

function tmpFile(content) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'devin-zh-nls-'));
  const file = path.join(dir, 'nls.messages.json');
  fs.writeFileSync(file, JSON.stringify(content), 'utf8');
  return { dir, file };
}

// ---------- NLS ----------

test('NLS：正常替换英文条目并保持数组长度', () => {
  const { file } = tmpFile(['File', 'Edit', 'View']);
  const r = applyNlsTranslations(file, { File: '文件', Edit: '编辑' });
  assert.equal(r.applied, 2);
  const arr = JSON.parse(fs.readFileSync(file, 'utf8'));
  assert.deepEqual(arr, ['文件', '编辑', 'View']);
});

test('NLS：占位符不一致的译文必须跳过', () => {
  const { file } = tmpFile(['Open {0} in {1}']);
  const r = applyNlsTranslations(file, { 'Open {0} in {1}': '打开 {0}' });
  assert.equal(r.applied, 0);
  assert.equal(r.skippedUnsafe, 1);
  assert.deepEqual(JSON.parse(fs.readFileSync(file, 'utf8')), ['Open {0} in {1}']);
});

test('NLS：&& 助记符丢失时跳过', () => {
  const { file } = tmpFile(['&&Save As']);
  const r = applyNlsTranslations(file, { '&&Save As': '另存为' });
  assert.equal(r.applied, 0);
  assert.equal(r.skippedUnsafe, 1);
});

test('NLS：含中文的条目不动', () => {
  const { file } = tmpFile(['文件 {0}']);
  const r = applyNlsTranslations(file, { '文件 {0}': '档案 {0}' });
  assert.equal(r.applied, 0);
});

test('NLS：幂等——重复应用不会重复计数也不会破坏内容', () => {
  const { file } = tmpFile(['File']);
  const dict = { File: '文件' };
  applyNlsTranslations(file, dict);
  const r2 = applyNlsTranslations(file, dict);
  assert.equal(r2.applied, 0);
  assert.deepEqual(JSON.parse(fs.readFileSync(file, 'utf8')), ['文件']);
});

test('NLS：备份首次写入后不被覆盖（保留真正的原文）', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'devin-zh-nlsbak-'));
  const backupDir = path.join(dir, 'backup');
  const cacheDir = path.join(dir, 'hash123');
  fs.mkdirSync(cacheDir, { recursive: true });
  const file = path.join(cacheDir, 'nls.messages.json');
  fs.writeFileSync(file, JSON.stringify(['File', 'Edit']), 'utf8');

  applyNlsTranslations(file, { File: '文件' }, { backupDir });
  // 第二轮模拟缓存被部分还原后又打了补丁——备份仍应是首轮的原文
  fs.writeFileSync(file, JSON.stringify(['文件', 'Edit']), 'utf8');
  applyNlsTranslations(file, { Edit: '编辑' }, { backupDir });

  const bak = JSON.parse(fs.readFileSync(path.join(backupDir, 'hash123-nls.messages.json'), 'utf8'));
  assert.deepEqual(bak, ['File', 'Edit'], '备份必须是最初的纯英文原文');
});

test('NLS scan：统计英文条目', () => {
  const { file } = tmpFile(['File', '文件', 'ab', 'Terminal Panel']);
  const s = scanNlsFile(file);
  assert.equal(s.total, 4);
  assert.equal(s.english, 2); // 'ab' 太短不计
});

// ---------- build / host chunk 补丁 ----------

test('补丁注入：条目插入到注册表数组头部', () => {
  const host = 'xx;gu=[{code:`ja`}];yy';
  const { patched, source } = patchHostChunkSource(host, '{code:`zh-CN`},');
  assert.equal(patched, true);
  assert.ok(source.startsWith('xx;gu=[{code:`zh-CN`},{code:`ja`}];yy'));
});

test('补丁注入幂等：已含标记时不再重复注入', () => {
  const host = 'xx;gu=[{code:`zh-CN`},/* devin-zh-translation.js */{code:`ja`}];yy';
  const { patched, source } = patchHostChunkSource(host, '{code:`zh-CN`},');
  assert.equal(patched, false);
  assert.equal(source, host);
});

test('补丁注入：找不到语言注册表时抛出错误', () => {
  assert.throws(() => patchHostChunkSource('no registry here', 'x,'), /语言注册表/);
});

test('注册表锚点动态发现：任意 minified 变量名都能定位', () => {
  // 真实 1.141.2 standalone chunk 的注册表变量是 $u 而不是 gu
  const host = 'a;$u=[{code:`en`,label:`English`},{code:`ja`}];b';
  const { patched, source } = patchHostChunkSource(host, '{code:`zh-CN`},');
  assert.equal(patched, true);
  assert.ok(source.includes('$u=[{code:`zh-CN`},{code:`en`'));
});

test('补丁注入：官方已含 zh-CN 时拒绝重复注册', () => {
  const host = 'a;$u=[{code:`zh-CN`},{code:`en`}];b';
  assert.throws(() => patchHostChunkSource(host, '{code:`zh-CN`},'), /官方支持中文/);
});

test('loader 名称发现：从 ja 懒加载模板提取 preloadFn/mapDeps', () => {
  const host = 'translation:()=>fu(()=>import(`./chunk-ja-aaa.js`).then(e=>e.default),__vite__mapDeps([0,1]),import.meta.url)';
  const names = discoverLoaderNames(host);
  assert.equal(names.preloadFn, 'fu');
  assert.equal(names.mapDeps, '__vite__mapDeps');
});

test('loader 名称发现：模板缺失时抛出错误而不是生成坏补丁', () => {
  assert.throws(() => discoverLoaderNames('nothing here'), /懒加载/);
});

test('注册表条目使用发现的 loader 名', () => {
  const entry = buildZhRegistryEntry({ preloadFn: 'fu', mapDeps: '__vite__mapDeps' });
  assert.match(entry, /code:`zh-CN`/);
  assert.match(entry, /devin-zh-translation\.js/);
  assert.match(entry, /devin-zh-review\.js/);
  assert.match(entry, /fu\(\(\)=>import/);
});

// ---------- 默认语言补丁 ----------

test('默认语言补丁：fallback 从 en 改为 zh-CN', () => {
  const host = 'function SB(){try{return localStorage.getItem(kB)||`en`}catch{return`en`}};MB=()=>{kB=`devin-language`}';
  const { patched, source } = patchDefaultLocale(host);
  assert.equal(patched, true);
  assert.ok(source.includes('localStorage.getItem(kB)||`zh-CN`'));
  assert.ok(!source.includes('||`en`'));
});

test('默认语言补丁：key 变量不匹配时拒绝（防止误补丁其他 getItem）', () => {
  const host = 'localStorage.getItem(xY)||`en`'; // xY 不是 devin-language 常量
  const { patched, reason } = patchDefaultLocale(host);
  assert.equal(patched, false);
  assert.equal(reason, 'key-var-mismatch');
});

test('默认语言补丁：模式不存在时安全跳过', () => {
  const { patched, reason } = patchDefaultLocale('nothing here');
  assert.equal(patched, false);
  assert.equal(reason, 'fallback-pattern-not-found');
});

test('默认语言补丁：模式不唯一时拒绝（防止误伤）', () => {
  const host = 'kB=`devin-language`;localStorage.getItem(kB)||`en`;xx;localStorage.getItem(kB)||`en`';
  const { patched, reason } = patchDefaultLocale(host);
  assert.equal(patched, false);
  assert.equal(reason, 'fallback-pattern-not-unique');
});


// ---------- 本地语言/服务器同步补丁 ----------

test('本地语言补丁：pseudo locale code 从 xxx 改为 zh-CN', () => {
  const host = 'CD={code:`xxx`,label:`XXX (Pseudo)`};function JS(e,t){ol(e),e!==CD.code&&t(e)}';
  const { patched, source } = patchLocalOnlyLocale(host);
  assert.equal(patched, true);
  assert.ok(source.includes('{code:`zh-CN`,label:`XXX (Pseudo)`}'));
  assert.ok(!source.includes('code:`xxx`'));
});

test('本地语言补丁：已补丁对象可幂等识别', () => {
  const host = 'CD={code:`zh-CN`,label:`XXX (Pseudo)`}';
  const r = patchLocalOnlyLocale(host);
  assert.equal(r.patched, true);
  assert.equal(r.alreadyPatched, true);
  assert.equal(r.source, host);
});

test('本地语言补丁：对象不存在或不唯一时安全拒绝', () => {
  assert.deepEqual(
    patchLocalOnlyLocale('nothing here'),
    { patched: false, source: 'nothing here', reason: 'pseudo-locale-object-not-found' },
  );
  const duplicated = '{code:`xxx`,label:`XXX (Pseudo)`};x={code:`xxx`,label:`XXX (Pseudo)`}';
  const r = patchLocalOnlyLocale(duplicated);
  assert.equal(r.patched, false);
  assert.equal(r.reason, 'pseudo-locale-object-not-unique');
});
