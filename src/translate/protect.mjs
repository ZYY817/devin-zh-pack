// Protect spans that must survive machine translation unchanged:
// i18next interpolations, HTML/component tags, URLs, inline code, shortcuts.
const PATTERNS = [
  /\{\{[^}]+\}\}/g,                 // {{count}}, {{name}}
  /\{\d+\}/g,                 // {0}, {1} positional placeholders
  /\$t\([^)]+\)/g,                  // $t(other.key)
  /<\/?[A-Za-z][^>]*>/g,            // <strong>, </code>, <0>
  /https?:\/\/[^\s"'<>)]+/g,        // URLs
  /`[^`\n]+`/g,                     // `inline code`
  /\b(?:Ctrl|Cmd|Alt|Shift|Meta|Option|Enter|Esc|Tab|Space|Delete|Backspace)(?:\+[A-Za-z0-9]+)+/gi, // Ctrl+Shift+P
  /[⌘⇧⌥⌃]/g,                       // mac shortcut symbols
  /\r\n|\r|\n/g,                 // multiline separators (kept opaque for batched providers)
];

export function protectText(text) {
  const tokens = [];
  let out = text;
  for (const pattern of PATTERNS) {
    out = out.replace(pattern, (match) => {
      const token = `⟦${tokens.length}⟧`;
      tokens.push(match);
      return token;
    });
  }
  return { text: out, tokens };
}

export function unprotectText(text, tokens) {
  let out = text;
  // Tokens can nest (e.g. `{{slug}}` inside backticks becomes `` `⟦1⟧` `` → ⟦5⟧).
  // Inner tokens always have smaller indices, so restore high→low so that a
  // restored outer token re-exposes its inner ⟦n⟧ for later passes.
  for (let i = tokens.length - 1; i >= 0; i--) {
    out = out.split(`⟦${i}⟧`).join(tokens[i]);
    // Some providers mangle the brackets; accept any bracket pair.
    out = out.replace(new RegExp(`(?:⟦|⟬|【|〔|\\[)\\s*${i}\\s*(?:⟧|⟭|】|〕|\\])`, 'g'), tokens[i]);
  }
  return out;
}

export function extractPlaceholders(text) {
  return (text.match(/\{\{[^}]+\}\}/g) || []).sort();
}
