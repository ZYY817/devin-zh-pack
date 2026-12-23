import fs from 'node:fs';
import path from 'node:path';
import { exists } from '../lib/fs.mjs';

function versionRank(name) {
  const nums = [...name.matchAll(/\d+/g)].map((m) => Number(m[0]));
  return [nums[0] || 0, nums[1] || 0, nums[2] || 0, nums[3] || 0];
}

function compareVersionNames(a, b) {
  const aa = versionRank(a);
  const bb = versionRank(b);
  for (let i = 0; i < aa.length; i++) {
    if (aa[i] !== bb[i]) return aa[i] - bb[i];
  }
  return a.localeCompare(b);
}

function hasResourcePair(dir, namespace) {
  return exists(path.join(dir, `en.${namespace}.json`)) && exists(path.join(dir, `zh-CN.${namespace}.json`));
}

// Choose the best existing resource pair to reuse when sync starts a new
// Devin version directory. Same-version files win; otherwise use the newest
// versioned pair available. The returned fallback is the target directory even
// when nothing exists yet, so callers can treat missing files uniformly.
export function chooseResourceBaseline(versionsDir, targetVersion, namespace) {
  const targetDir = path.join(versionsDir, targetVersion);
  if (hasResourcePair(targetDir, namespace)) return { dir: targetDir, reusedFrom: null };
  if (!exists(versionsDir)) return { dir: targetDir, reusedFrom: null };

  const candidates = fs.readdirSync(versionsDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && entry.name !== targetVersion)
    .map((entry) => path.join(versionsDir, entry.name))
    .filter((dir) => hasResourcePair(dir, namespace))
    .sort((a, b) => {
      const byVersion = compareVersionNames(path.basename(b), path.basename(a));
      if (byVersion !== 0) return byVersion;
      return fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs;
    });
  const dir = candidates[0] ?? targetDir;
  return { dir, reusedFrom: dir === targetDir ? null : dir };
}
