import { flattenResources } from '../resources/index.mjs';

export function diffResources(previous, next) {
  const a = flattenResources(previous || {});
  const b = flattenResources(next || {});
  const added = [];
  const changed = [];
  const removed = [];
  for (const [key, value] of Object.entries(b)) {
    if (!(key in a)) added.push(key);
    else if (a[key] !== value) changed.push(key);
  }
  for (const key of Object.keys(a)) if (!(key in b)) removed.push(key);
  return { added, changed, removed };
}
