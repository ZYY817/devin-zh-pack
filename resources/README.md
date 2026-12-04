# resources

这里保存可长期维护的翻译资产。

- `glossary.yml`：术语表，保证同一英文概念翻译一致。
- `overrides.yml`：人工修正，优先级高于机器翻译和翻译记忆。
- `translation-memory.json`：按英文原文 hash 保存已确认翻译。
- `protection.yml`：告诉翻译器哪些内容绝不能改。
- `versions/`：未来按 Devin 版本保存提取结果和中文资源。

原则：`overrides` > `glossary` > `translation-memory` > 机器翻译。
