# scripts

翻译维护用的辅助脚本，均以 `node scripts/<脚本名>` 在项目根目录运行。中间产物写入 `work/`（不入库）。

| 脚本 | 用途 |
|---|---|
| `make-shards.mjs` | 把待翻译的英文去重后切分成分片，便于并行翻译 |
| `merge-shards.mjs` | 合并 i18n 分片译文回 `zh-CN.*.json`，并校验占位符与 HTML 标签 |
| `merge-nls-shards.mjs` | 合并 NLS 分片译文为 NLS 词典，校验 `{n}` 占位符与 `&&` 助记符 |
| `apply-overrides.mjs` | 将 `resources/overrides.yml` 的人工修正重新应用到中文资源 |
| `audit-consistency.mjs` | 术语一致性巡检：找出同一原文在不同层被译成不同中文的条目 |
