import { sha256 } from '../lib/fs.mjs';

export function flattenResources(value, prefix = '', out = {}) {
  if (typeof value === 'string') {
    out[prefix] = value;
    return out;
  }
  if (Array.isArray(value)) {
    value.forEach((item, index) => flattenResources(item, `${prefix}[${index}]`, out));
    return out;
  }
  if (value && typeof value === 'object') {
    for (const [key, child] of Object.entries(value)) {
      flattenResources(child, prefix ? `${prefix}.${key}` : key, out);
    }
    return out;
  }
  if (prefix) out[prefix] = value;
  return out;
}

export function mapResourceStrings(value, mapper, path = '') {
  if (typeof value === 'string') return mapper(value, path);
  if (Array.isArray(value)) {
    return value.map((item, index) => mapResourceStrings(item, mapper, `${path}[${index}]`));
  }
  if (value && typeof value === 'object') {
    const out = {};
    for (const [key, child] of Object.entries(value)) {
      out[key] = mapResourceStrings(child, mapper, path ? `${path}.${key}` : key);
    }
    return out;
  }
  return value;
}

export function countStrings(value) {
  return Object.keys(flattenResources(value)).filter((key) => typeof flattenResources(value)[key] === 'string').length;
}

export function stableHash(value) {
  return sha256(JSON.stringify(value, Object.keys(value).sort()));
}

export function sourceFingerprint(text) {
  return sha256(text);
}
