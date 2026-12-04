# resources

可长期维护的翻译资产。

| 文件 / 目录 | 说明 |
|---|---|
| `glossary.yml` | 术语表，保证同一英文概念译法一致 |
| `overrides.yml` | 人工修正，优先级最高；可用 `scripts/apply-overrides.mjs` 重放 |
| `translation-memory.json` | 按英文原文 hash 保存已确认的翻译 |
| `protection.yml` | 翻译时必须原样保留的内容（占位符、标签、快捷键等） |
| `nls-translations.json` | 工作台 NLS 层译文词典（英文 → 中文） |
| `dom-fallback.json` | DOM 兜底词典；`pending` 区为待翻译的漏翻收集 |
| `versions/<版本>/` | 每个 Devin 版本提取出的英文资源与对应中文资源 |

**优先级：** `overrides` > `glossary` > `translation-memory` > 机器翻译。
