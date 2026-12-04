// 术语一致性巡检：同一英文原文在 i18n / NLS / DOM 词典中被译成不同中文的条目。
// 输出 work/consistency-report.json + 控制台摘要。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const V = path.join(ROOT, 'resources', 'versions', '1.141.2');

const flat = (o, p = '', out = {}) => {
  for (const [k, v] of Object.entries(o)) {
    if (typeof v === 'string') out[p ? `${p}.${k}` : k] = v;
    else if (v && typeof v === 'object') flat(v, p ? `${p}.${k}` : k, out);
  }
  return out;
};

const corpora = {};
for (const ns of ['translation', 'review']) {
  const en = flat(JSON.parse(fs.readFileSync(path.join(V, `en.${ns}.json`), 'utf8')));
  const zh = flat(JSON.parse(fs.readFileSync(path.join(V, `zh-CN.${ns}.json`), 'utf8')));
  corpora[`i18n.${ns}`] = Object.entries(en).map(([k, v]) => ({ src: `i18n.${ns}`, key: k, en: v, zh: zh[k] }));
}
if (fs.existsSync(path.join(ROOT, 'work', 'nls-translations.json'))) {
  const nls = JSON.parse(fs.readFileSync(path.join(ROOT, 'work', 'nls-translations.json'), 'utf8'));
  corpora.nls = Object.entries(nls).map(([en, zh]) => ({ src: 'nls', key: en, en, zh }));
}
const dom = JSON.parse(fs.readFileSync(path.join(ROOT, 'resources', 'dom-fallback.json'), 'utf8'));
corpora.dom = Object.entries(dom.entries).map(([en, zh]) => ({ src: 'dom', key: en, en, zh }));

const all = Object.values(corpora).flat();

// 1) 同一英文原文 → 不同中文
const byEn = new Map();
for (const r of all) {
  if (!r.zh || r.zh === r.en) continue;
  if (!byEn.has(r.en)) byEn.set(r.en, []);
  byEn.get(r.en).push(r);
}
const inconsistent = [];
for (const [en, rs] of byEn) {
  const zhs = new Set(rs.map((r) => r.zh));
  if (zhs.size > 1) inconsistent.push({ en, variants: rs.map((r) => ({ src: r.src, key: r.key, zh: r.zh })) });
}

// 2) 关键术语漂移：跟踪词在 zh 值中的多种译法
const TERMS = ['Issue', 'Ticket', 'Harness', 'Turn', 'Pill', 'Composer', 'Canvas', 'Artifact', 'Blueprint', 'Triage', 'Finding', 'Thread', 'Digest', 'Snapshot', 'Rollout', 'Guardrail', 'Playbook', 'Check-in', 'Worktree', 'Streak', 'Foothold', 'Outpost', 'Session', 'Workspace', 'Repository', 'Secret', 'Review', 'Agent'];
const drift = {};
for (const term of TERMS) {
  const re = new RegExp(`\\b${term}\\b`, 'i');
  const zhHits = new Map();
  for (const r of all) {
    if (!re.test(r.en) || !r.zh || r.zh === r.en) continue;
    // 收集该条目里的中文词（去掉产品名/占位符后的中文片段）
    const zh = r.zh;
    if (!zhHits.has(zh)) zhHits.set(zh, { count: 0, examples: [] });
    const rec = zhHits.get(zh);
    rec.count++;
    if (rec.examples.length < 3) rec.examples.push(r.key);
  }
  if (zhHits.size > 3) drift[term] = [...zhHits.entries()].sort((a, b) => b[1].count - a[1].count).slice(0, 8).map(([zh, v]) => ({ zh, count: v.count, examples: v.examples }));
}

const report = {
  totalPairs: all.length,
  sameEnDifferentZh: inconsistent.length,
  inconsistent: inconsistent.sort((a, b) => b.variants.length - a.variants.length),
  termDrift: drift,
};
fs.writeFileSync(path.join(ROOT, 'work', 'consistency-report.json'), JSON.stringify(report, null, 2));
console.log(`总条目 ${all.length} | 同英文不同中文 ${inconsistent.length} 组 | 术语漂移 ${Object.keys(drift).length} 词`);
for (const g of inconsistent.slice(0, 30)) {
  console.log(`\n「${g.en.slice(0, 60)}」`);
  for (const v of g.variants) console.log(`   ${v.src} ${v.key.slice(0, 50)} → ${v.zh}`);
}
