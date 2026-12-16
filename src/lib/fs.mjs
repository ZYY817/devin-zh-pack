import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

export function exists(file) {
  try { fs.accessSync(file); return true; } catch { return false; }
}

export function readJson(file, fallback = undefined) {
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

export function writeJson(file, value) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, `${JSON.stringify(value, null, 2)}\n`, 'utf8');
}

export function sha256(value) {
  return crypto.createHash('sha256').update(value).digest('hex');
}

export function walkFiles(dir, predicate = () => true) {
  const out = [];
  if (!exists(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walkFiles(full, predicate));
    else if (entry.isFile() && predicate(full)) out.push(full);
  }
  return out;
}

export function copyFileEnsured(from, to) {
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.copyFileSync(from, to);
}

// Write via a temp file + rename so a crash mid-write never leaves a
// truncated target. Falls back to a direct write if rename is not possible
// (e.g. cross-device or locking edge cases).
export function writeFileAtomic(file, content) {
  const tmp = path.join(
    path.dirname(file),
    `.tmp-${process.pid}-${Date.now()}-${path.basename(file)}`
  );
  try {
    fs.writeFileSync(tmp, content, 'utf8');
    fs.renameSync(tmp, file);
  } catch (err) {
    try { if (exists(tmp)) fs.unlinkSync(tmp); } catch { /* ignore */ }
    if (err.code === 'EPERM' || err.code === 'EEXIST' || err.code === 'EXDEV') {
      fs.writeFileSync(file, content, 'utf8');
      return;
    }
    throw err;
  }
}

export function nowIso() {
  return new Date().toISOString();
}

export function toPosix(file) {
  return file.split(String.fromCharCode(92)).join('/');
}
