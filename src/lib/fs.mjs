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

export function nowIso() {
  return new Date().toISOString();
}

export function toPosix(file) {
  return file.split(String.fromCharCode(92)).join('/');
}
