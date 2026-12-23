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


export function googleClients5Provider() {
  const base = 'https://clients5.google.com/translate_a/t';
  const request = async (texts) => {
    const params = new URLSearchParams({ client: 'dict-chrome-ex', sl: 'en', tl: 'zh-CN' });
    for (const text of texts) params.append('q', text);
    const res = await fetch(`${base}?${params}`, {
      headers: { 'User-Agent': 'Mozilla/5.0' },
      signal: AbortSignal.timeout(30000),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status} @ google-clients5`);
    const data = await res.json();
    if (!Array.isArray(data)) throw new Error('google-clients5 返回结构异常');
    return data.map((item) => (typeof item === 'string' ? item : String(item?.[0] ?? '')));
  };
  const translateBatch = async (texts) => {
    if (!texts.length) return [];
    try {
      const out = await request(texts);
      if (out.length !== texts.length) throw new Error(`google-clients5 翻译数量不匹配: 输入 ${texts.length} 输出 ${out.length}`);
      return out;
    } catch (error) {
      // Very long batches can exceed the GET URL limit. Split them recursively
      // so one long batch does not degrade into one request per string here.
      if (texts.length > 1 && /HTTP (400|413|414)/.test(error.message)) {
        const mid = Math.ceil(texts.length / 2);
        return [
          ...(await translateBatch(texts.slice(0, mid))),
          ...(await translateBatch(texts.slice(mid))),
        ];
      }
      throw error;
    }
  };
  return { name: 'google-clients5', translate: translateBatch };
}

export function googleFreeProvider() {
  const base = 'https://translate.googleapis.com/translate_a/single';
  const translateJoined = async (joined) => {
    const params = new URLSearchParams({ client: 'gtx', sl: 'en', tl: 'zh-CN', dt: 't', q: joined });
    const res = await fetch(`${base}?${params}`, { signal: AbortSignal.timeout(30000) });
    if (!res.ok) throw new Error(`HTTP ${res.status} @ google-free`);
    const data = await res.json();
    if (!Array.isArray(data) || !Array.isArray(data[0])) throw new Error('google-free 返回结构异常');
    return data[0].map((seg) => (Array.isArray(seg) ? seg[0] || '' : '')).join('');
  };
  return {
    name: 'google-free',
    translate: async (texts) => {
      if (!texts.length) return [];
      if (texts.length === 1) return [await translateJoined(texts[0])];
      // The endpoint only honours the first repeated `q` parameter, so batch by
      // newline-joining into one request. Newlines inside source strings are
      // protected before the provider is called, making the split unambiguous.
      const joinedResult = await translateJoined(texts.join(String.fromCharCode(10)));
      const parts = joinedResult.split(String.fromCharCode(10));
      if (parts.length === texts.length) return parts;
      // If the service reflows a long batch, fall back to one request per string.
      const out = [];
      for (const text of texts) out.push(await translateJoined(text));
      return out;
    },
  };
}

export function myMemoryProvider() {
  const base = 'https://api.mymemory.translated.net/get';
  const translateJoined = async (joined) => {
    const params = new URLSearchParams({ q: joined, langpair: 'en|zh-CN' });
    const res = await fetch(`${base}?${params}`, { signal: AbortSignal.timeout(30000) });
    if (!res.ok) throw new Error(`HTTP ${res.status} @ mymemory`);
    const data = await res.json();
    const text = data?.responseData?.translatedText;
    if (!text || data?.quotaFinished) throw new Error(data?.responseDetails || 'mymemory 返回结构异常或配额已用尽');
    return text;
  };
  return {
    name: 'mymemory',
    translate: async (texts) => {
      if (!texts.length) return [];
      if (texts.length === 1) return [await translateJoined(texts[0])];
      const joinedResult = await translateJoined(texts.join(String.fromCharCode(10)));
      const parts = joinedResult.split(String.fromCharCode(10));
      if (parts.length === texts.length) return parts;
      const out = [];
      for (const text of texts) out.push(await translateJoined(text));
      return out;
    },
  };
}

export function fallbackProvider(providers) {
  return {
    name: `auto:${providers.map((p) => p.name).join('+')}`,
    translate: async (texts) => {
      let lastError = null;
      for (const provider of providers) {
        try {
          const out = await provider.translate(texts);
          if (out.length !== texts.length) throw new Error(`${provider.name} 翻译数量不匹配`);
          return out;
        } catch (error) {
          lastError = error;
        }
      }
      throw lastError || new Error('auto provider 无可用翻译服务');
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
    case 'auto': return fallbackProvider([googleClients5Provider(), googleFreeProvider(), myMemoryProvider()]);
    case 'google-clients5': return googleClients5Provider();
    case 'google-free': return googleFreeProvider();
    case 'mymemory': return myMemoryProvider();
    case 'libretranslate': return libreTranslateProvider(opts.endpoint, opts.apiKey);
    case 'openai': return openAiCompatibleProvider({
      baseUrl: opts.baseUrl || process.env.OPENAI_BASE_URL,
      apiKey: opts.apiKey || process.env.OPENAI_API_KEY,
      model: opts.model || process.env.OPENAI_MODEL,
      glossaryText: opts.glossaryText,
    });
    default:
      throw new Error(`未知翻译 provider: ${name}（可选 echo|auto|google-clients5|google-free|mymemory|libretranslate|openai）`);
  }
}

export { protectText, unprotectText };
