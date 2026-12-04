// Apply resources/overrides.yml entries onto zh-CN.<ns>.json (highest priority).
import fs from 'node:fs';
import path from 'node:path';
import { flattenResources, mapResourceStrings } from '../src/resources/index.mjs';
import { parseTinyYaml } from '../src/lib/tinyyaml.mjs';

const [version = '1.141.2'] = process.argv.slice(2);
const root = path.resolve('resources/versions', version);
const doc = parseTinyYaml(fs.readFileSync('resources/overrides.yml', 'utf8'));
for (const ns of ['translation', 'review']) {
  const overrides = doc[ns] || {};
  if (!Object.keys(overrides).length) continue;
  const f = path.join(root, `zh-CN.${ns}.json`);
  const zh = JSON.parse(fs.readFileSync(f, 'utf8'));
  let applied = 0;
  const out = mapResourceStrings(zh, (v, p) => (p in overrides ? (applied++, overrides[p]) : v));
  fs.writeFileSync(f, `${JSON.stringify(out, null, 2)}\n`, 'utf8');
  console.log(`${ns}: applied ${applied}/${Object.keys(overrides).length} overrides`);
}
