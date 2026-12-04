// Minimal YAML subset parser for this project's own resource files:
// `key: value` pairs, nested `section:` maps, `{}` empty maps, # comments.
// Not a general YAML parser — only what glossary.yml / overrides.yml use.
export function parseTinyYaml(text) {
  const root = {};
  const stack = [{ indent: -1, obj: root }];
  for (const raw of text.split(/\r?\n/)) {
    if (!raw.trim() || raw.trim().startsWith('#')) continue;
    const indent = raw.length - raw.trimStart().length;
    const line = raw.trim();
    const m = line.match(/^([^:]+):\s*(.*)$/);
    if (!m) continue;
    const key = m[1].trim().replace(/^["']|["']$/g, '');
    let value = m[2].trim();
    while (stack.length > 1 && indent <= stack[stack.length - 1].indent) stack.pop();
    const parent = stack[stack.length - 1].obj;
    if (value === '' || value === '{}') {
      const child = {};
      parent[key] = child;
      if (value === '') stack.push({ indent, obj: child });
    } else {
      if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
        value = value.slice(1, -1);
      }
      parent[key] = value;
    }
  }
  return root;
}
