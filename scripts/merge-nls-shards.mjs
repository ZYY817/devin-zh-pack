// 合并 work/out/nls/shard-*.json 翻译结果为 work/nls-translations.json
// 校验：与 work/nls-uniq.json 的 key 集合一致；{n} 占位符与 && 助记符保留。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT_DIR = path.join(ROOT, 'work', 'out', 'nls');
const UNIQ = JSON.parse(fs.readFileSync(path.join(ROOT, 'work', 'nls-uniq.json'), 'utf8'));
const uniqSet = new Set(UNIQ);

const merged = {};
const problems = [];
let shardCount = 0, translatedCount = 0, echoedCount = 0;

for (const f of fs.readdirSync(OUT_DIR).filter((x) => x.startsWith('shard-') && x.endsWith('.json')).sort()) {
  shardCount++;
  const obj = JSON.parse(fs.readFileSync(path.join(OUT_DIR, f), 'utf8'));
  for (const [en, zh] of Object.entries(obj)) {
    if (!uniqSet.has(en)) { problems.push(`${f}: extra key ${en.slice(0, 60)}`); continue; }
    if (typeof zh !== 'string' || !zh) { problems.push(`${f}: empty value for ${en.slice(0, 60)}`); continue; }
    if (en in merged) { problems.push(`${f}: duplicate key ${en.slice(0, 60)}`); continue; }
    const ph = (t) => (t.match(/\{\d+\}/g) || []).sort().join('|');
    if (ph(en) !== ph(zh)) { problems.push(`${f}: placeholder mismatch ${en.slice(0, 60)}`); continue; }
    if (/&&\w?/.test(en) && !/&&\w?/.test(zh)) { problems.push(`${f}: mnemonic lost ${en.slice(0, 60)}`); continue; }
    merged[en] = zh;
    if (zh === en) echoedCount++; else translatedCount++;
  }
}

const missing = UNIQ.filter((s) => !(s in merged));
fs.writeFileSync(path.join(ROOT, 'work', 'nls-translations.json'), JSON.stringify(merged));
const report = { shardCount, merged: Object.keys(merged).length, translatedCount, echoedCount, missing: missing.length, missingSample: missing.slice(0, 20), problems };
fs.writeFileSync(path.join(ROOT, 'work', 'nls-merge-report.json'), JSON.stringify(report, null, 2));
console.log(`分片 ${shardCount} | 合并 ${Object.keys(merged).length}/${UNIQ.length} | 已译 ${translatedCount} 回显 ${echoedCount} | 缺失 ${missing.length} | 问题 ${problems.length}`);
if (problems.length) console.log(problems.slice(0, 15).join('\n'));
if (missing.length) console.log('缺失示例:', missing.slice(0, 10));
