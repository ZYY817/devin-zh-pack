// Merge work/out/<ns>/shard-*.json (id -> zh) back into zh-CN.<ns>.json.
// Validates: every id translated, placeholders {{x}} and HTML tags preserved.
// Existing zh-CN values containing CJK (dictionary/overrides/manual) win.
import fs from 'node:fs';
import path from 'node:path';
import { flattenResources, mapResourceStrings } from '../src/resources/index.mjs';

const [version = '1.141.2'] = process.argv.slice(2);
const root = path.resolve('resources/versions', version);
const ph = (s) => (String(s).match(/\{\{[^}]+\}\}/g) || []).sort().join(',');
const tags = (s) => (String(s).match(/<\/?[A-Za-z][^>]*>/g) || []).sort().join(',');
const CJK = /[一-鿿]/;

const report = {};
for (const ns of ['translation', 'review']) {
  const en = JSON.parse(fs.readFileSync(path.join(root, `en.${ns}.json`), 'utf8'));
  const flat = flattenResources(en);
  const keymap = JSON.parse(fs.readFileSync(path.join('work/shards', ns, 'keymap.json'), 'utf8'));
  const shardDir = path.join('work/shards', ns);
  const outDir = path.join('work/out', ns);
  const zhById = {};
  const problems = [];
  const missingShards = [];
  for (const f of fs.readdirSync(shardDir).filter((x) => x.startsWith('shard-'))) {
    const outFile = path.join(outDir, f);
    if (!fs.existsSync(outFile)) { missingShards.push(f); continue; }
    const src = JSON.parse(fs.readFileSync(path.join(shardDir, f), 'utf8'));
    let out;
    try { out = JSON.parse(fs.readFileSync(outFile, 'utf8')); }
    catch (e) { problems.push(`${f}: JSON 解析失败 ${e.message}`); continue; }
    for (const [id, enText] of Object.entries(src)) {
      const zh = out[id];
      if (typeof zh !== 'string' || !zh.trim()) { problems.push(`${f}:${id} 缺失译文`); continue; }
      if (ph(enText) !== ph(zh)) problems.push(`${f}:${id} 占位符不匹配 en=${ph(enText)} zh=${ph(zh)}`);
      if (tags(enText) !== tags(zh)) problems.push(`${f}:${id} 标签不匹配 en=${tags(enText)} zh=${tags(zh)}`);
      zhById[id] = zh;
    }
  }
  const zhFile = path.join(root, `zh-CN.${ns}.json`);
  const existing = fs.existsSync(zhFile) ? flattenResources(JSON.parse(fs.readFileSync(zhFile, 'utf8'))) : {};
  const merged = mapResourceStrings(en, (v, p) => {
    const cur = existing[p];
    if (typeof cur === 'string' && CJK.test(cur)) return cur;
    const id = keymap[p];
    return id !== undefined && zhById[id] ? zhById[id] : v;
  });
  fs.writeFileSync(zhFile, `${JSON.stringify(merged, null, 2)}\n`, 'utf8');
  const mergedFlat = flattenResources(merged);
  const translatedCount = Object.values(mergedFlat).filter((v) => typeof v === 'string' && CJK.test(v)).length;
  report[ns] = { translatedCount, total: Object.keys(mergedFlat).length, missingShards, problemCount: problems.length, problems: problems.slice(0, 60) };
}
fs.writeFileSync('work/merge-report.json', JSON.stringify(report, null, 2), 'utf8');
console.log(JSON.stringify(report, (k, v) => (k === 'problems' ? `[${v.length} 条, 见 work/merge-report.json]` : v), 2));
