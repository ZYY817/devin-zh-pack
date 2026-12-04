import { protectText, unprotectText } from './protect.mjs';

// Provider contract: translate(protectedTexts: string[]) => string[]
// Protection/unprotection is handled by the caller so providers only ever see
// opaque ⟦n⟧ tokens.

async function postJson(url, body, headers = {}, timeoutMs = 60000) {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} ${res.statusText} @ ${url}`);
  return res.json();
}

export function echoProvider() {
  return { name: 'echo', translate: async (texts) => texts };
}

export function libreTranslateProvider(endpoint, apiKey = null) {
  if (!endpoint) throw new Error('libretranslate provider 需要 --endpoint，例如 http://127.0.0.1:5000');
  const url = `${endpoint.replace(/\/$/, '')}/translate`;
  return {
    name: `libretranslate:${endpoint}`,
    translate: async (texts) => {
      const body = { q: texts, source: 'en', target: 'zh', format: 'text' };
      if (apiKey) body.api_key = apiKey;
      const data = await postJson(url, body);
      const out = data.translatedText;
      return Array.isArray(out) ? out : [out];
    },
  };
}

export function googleFreeProvider() {
  const base = 'https://translate.googleapis.com/translate_a/single';
  return {
    name: 'google-free',
    translate: async (texts) => {
      const params = new URLSearchParams({ client: 'gtx', sl: 'en', tl: 'zh-CN', dt: 't' });
      for (const t of texts) params.append('q', t);
      const res = await fetch(`${base}?${params}`, { signal: AbortSignal.timeout(30000) });
      if (!res.ok) throw new Error(`HTTP ${res.status} @ google-free`);
      const data = await res.json();
      if (!Array.isArray(data) || !Array.isArray(data[0])) return texts;
      if (Array.isArray(data[0][0])) {
        return data.map((entry) => (Array.isArray(entry) ? entry.map((seg) => seg[0] || '').join('') : ''));
      }
      return [data[0].map((seg) => seg[0] || '').join('')];
    },
  };
}

export function openAiCompatibleProvider({ baseUrl, apiKey, model, glossaryText = '' }) {
  if (!baseUrl || !apiKey || !model) {
    throw new Error('openai provider 需要 --base-url、--api-key(或 OPENAI_API_KEY)、--model');
  }
  const url = `${baseUrl.replace(/\/$/, '')}/chat/completions`;
  const system = [
    '你是 Devin IDE 的资深界面本地化翻译，负责把英文 UI 文案翻译成简体中文（zh-CN）。',
    '规则：',
    '1. 输入是 JSON 数组，每个元素是一条英文 UI 文案；输出必须是等长的 JSON 数组字符串。',
    '2. 形如 ⟦0⟧ 的标记是占位符，必须原样保留在译文中，位置可调整。',
    '3. 只输出 JSON 数组，不要输出解释。',
    glossaryText ? `4. 术语表（必须遵守）：\n${glossaryText}` : '',
  ].filter(Boolean).join('\n');
  return {
    name: `openai:${model}@${baseUrl}`,
    translate: async (texts) => {
      const data = await postJson(url, {
        model,
        temperature: 0.1,
        messages: [
          { role: 'system', content: system },
          { role: 'user', content: JSON.stringify(texts) },
        ],
      }, { Authorization: `Bearer ${apiKey}` }, 120000);
      const content = data.choices?.[0]?.message?.content || '';
      const m = content.match(/\[[\s\S]*\]/);
      if (!m) throw new Error('openai provider 返回内容不含 JSON 数组');
      const arr = JSON.parse(m[0]);
      if (arr.length !== texts.length) {
        throw new Error(`翻译数量不匹配: 输入 ${texts.length} 输出 ${arr.length}`);
      }
      return arr.map(String);
    },
  };
}

export function createProvider(name, opts) {
  switch (name) {
    case 'echo': return echoProvider();
    case 'google-free': return googleFreeProvider();
    case 'libretranslate': return libreTranslateProvider(opts.endpoint, opts.apiKey);
    case 'openai': return openAiCompatibleProvider({
      baseUrl: opts.baseUrl || process.env.OPENAI_BASE_URL,
      apiKey: opts.apiKey || process.env.OPENAI_API_KEY,
      model: opts.model || process.env.OPENAI_MODEL,
      glossaryText: opts.glossaryText,
    });
    default:
      throw new Error(`未知翻译 provider: ${name}（可选 echo|google-free|libretranslate|openai）`);
  }
}

export { protectText, unprotectText };
