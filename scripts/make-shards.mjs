// Split unique source strings into shards for parallel (subagent) translation.
// Input: resources/versions/<ver>/en.<ns>.json
// Output: work/shards/<ns>/shard-NNN.json  — a flat {path: english} map of the
//         first occurrence keys... actually: array of unique source texts with
//         an id, plus work/shards/<ns>/keymap.json mapping flatKey -> shard text id.
import fs from 'node:fs';
import path from 'node:path';
import { flattenResources } from '../src/resources/index.mjs';

const [version = '1.141.2', sizeArg = '650'] = process.argv.slice(2);
const SHARD_SIZE = Number(sizeArg);
const root = path.resolve('resources/versions', version);

for (const ns of ['translation', 'review']) {
  const en = JSON.parse(fs.readFileSync(path.join(root, `en.${ns}.json`), 'utf8'));
  const flat = flattenResources(en);
  const textToId = new Map();
  const texts = [];
  const keymap = {};
  for (const [key, value] of Object.entries(flat)) {
    if (typeof value !== 'string') continue;
    if (!textToId.has(value)) { textToId.set(value, texts.length); texts.push(value); }
    keymap[key] = textToId.get(value);
  }
  const outDir = path.join('work/shards', ns);
  fs.mkdirSync(outDir, { recursive: true });
  const shardCount = Math.ceil(texts.length / SHARD_SIZE);
  for (let s = 0; s < shardCount; s++) {
    const entries = {};
    for (let i = s * SHARD_SIZE; i < Math.min((s + 1) * SHARD_SIZE, texts.length); i++) entries[i] = texts[i];
    fs.writeFileSync(path.join(outDir, `shard-${String(s).padStart(3, '0')}.json`), JSON.stringify(entries, null, 1), 'utf8');
  }
  fs.writeFileSync(path.join(outDir, 'keymap.json'), JSON.stringify(keymap), 'utf8');
  console.log(`${ns}: ${Object.keys(flat).length} keys, ${texts.length} unique texts, ${shardCount} shards`);
}
