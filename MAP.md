# devin-zh-pack 项目地图

Devin Desktop 非官方中文语言包。核心路线是接入 `devin-webapp-host` 自带 `i18next`，生成并注册 `zh-CN` 资源；DOM 翻译只用于漏网文案。

| 模块 | 用途 | 详情 | 状态 |
|---|---|---|---|
| Devin 目标系统勘察 | 记录本机 Devin 版本、i18n 入口、资源文件和语言选择机制 | [docs/map/devin-target.md](docs/map/devin-target.md) | 已核对——适配 F:/Devin standalone chunk 2026-12-16 |
| 总体架构 | 定义提取、翻译、构建、安装、注入、兜底、验证流水线 | [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | 已核对——主链路已实现 2026-12-03 |
| 模块契约 | 定义 CLI、数据模型、模块边界与文件格式 | [docs/MODULES.md](docs/MODULES.md) | 已核对——按契约实现 2026-12-03 |
| 路线图 | 定义 M0–M5 里程碑和退出条件 | [docs/ROADMAP.md](docs/ROADMAP.md) | 推测——设计未实现 |
| 原生 i18n 决策 | 为什么走语言包而不是 OCR/DOM 翻译 | [docs/adr/0001-use-native-i18n.md](docs/adr/0001-use-native-i18n.md) | 已核对——2026-12-03 |
| 安装策略决策 | 本地补丁为主、CDP 免修改为备 | [docs/adr/0002-install-strategy.md](docs/adr/0002-install-strategy.md) | 推测——待 POC |
| 翻译资源规范 | 术语表、保护规则、翻译记忆与人工 override | [resources/](resources/) | 已核对——管线在用 2026-12-03 |
| 核心流水线 | `src/detect/extract/diff/translate/build` 已实现并跑通；新增 `sync` 增量同步（当前 extract translation 38,723 条 / review 1,660 条，verify 占位符与标签 0 冲突） | [docs/map/core-pipeline.md](docs/map/core-pipeline.md) | 已核对——2026-12-16 |
| 安装与注入 | `src/install` 已实现（兼容旧版 gu 注册表与新版 lazy registry，备份回滚）；`src/inject` CDP 未实现 | [docs/map/installation.md](docs/map/installation.md) | 已核对——适配 standalone chunk 2026-12-16 |
| 运行时与兜底 | `src/runtime/dom-fallback.js`（随翻译 chunk 加载）+ `resources/dom-fallback.json` 词典 | [docs/map/runtime.md](docs/map/runtime.md) | 已核对——已实现并安装，渲染待确认 |
| 验证体系 | `verify`、`nls-scan`、hash/语法校验可用；`tests/` 自动化与人工验收闭环仍未实现 | [docs/map/qa.md](docs/map/qa.md)；[docs/ACCEPTANCE.md](docs/ACCEPTANCE.md) | 已核对——部分验证可用 2026-12-16 |

已核对（2026-12-03）：`src/cli/index.mjs` 已实现 doctor/extract/translate/diff/build/install/restore/verify；`resources/versions/1.141.2/` 已生成 en+zh-CN 资源；`dist/1.141.2/` 已产出补丁产物；补丁已安装到本机 Devin，zh-CN 语言项注入 `gu` 注册表。

已核对（2026-12-03）：全量翻译完成——translation 33,082/33,914（97.5%）、review 1,430/1,450（98.6%），占位符/标签冲突 0；剩余英文逐条复核为产品名/协议缩写/示例值/占位符/用户数据，属正确不译；`resources/overrides.yml` 已沉淀 29 条人工修正，`scripts/apply-overrides.mjs` 可重放；分片产物 `work/out/`、合并 `scripts/merge-shards.mjs`、报告 `work/merge-report.json`；包已构建并安装到本机 Devin 且在设置页/自动化页实际渲染为中文。

已核对（2026-12-03）：DOM 兜底已实现——`src/runtime/dom-fallback.js` 随 `devin-zh-translation.js` 作为模块副作用加载，词典 `resources/dom-fallback.json`（25 条自动化模板等），未命中英文 UI 文本收集至 `localStorage['devin-zh-missing']`；构建产物已含运行时（语法校验通过），已安装。

已核对（2026-12-03）：四维审计完成——① i18n translation：16 条漏翻 + Open/Duplicate/From/To/Request 误译簇，已加 54 条 overrides 修复（共 83 条）；② review：0 漏翻；③ workbench 硬编码 ~90 条（设置页/文件头/MCP 组件/元素评论）已入 `dom-fallback.json`（词典 ~130 条）；④ NLS 层：`out/nls.messages.js` 是死文件，运行时消费 `%APPDATA%/Devin/clp/*zh-cn/<nlsMetadataHash>/nls.messages.json`（由 zh-hans 语言包生成），27,547 条中 7,285 条残留英文（菜单栏/编辑器/终端等）。新增 `src/nls` 模块 + `nls-scan/nls-apply/nls-restore` 命令，原地翻译缓存数组（可重放、先备份到 `clp/.devin-zh-backup/`）；6,321 条唯一英文分 11 片由子代理翻译中。

已核对（2026-12-05）：当前机器 Devin 1.141.2 使用 `chunk-entry-host-standalone-DcPYuJuW.js` 与 lazy language registry；检测器已支持 Windows 全盘符发现（当前 F:/Devin），提取器动态发现 `Ul/Hl`、`Hu/Vu` 资源 builder，构建器改以 English 语言项为兼容锚点，并在无显式语言偏好时默认启用 zh-CN。重新提取到 translation 36,461 条 / review 1,624 条；`sync` 复用英文未变旧译文并用 google-free 补译新增/变化条目，verify 缺 key、占位符、标签错误均为 0。`google-free` 批量解析已修复，保护规则新增 `{0}` 位置占位符与多行分隔符。

已核对（2026-12-03）：NLS 层翻译完成——11 个分片翻完 6,321 条唯一英文（合并 0 问题），`nls-apply` 已就地写入 clp 缓存 nls.messages.json：7,285→203 条残留（全部键名/产品名/缩写/枚举值/git 命令，合法保留）；备份在 `clp/.devin-zh-backup/`，`nls-restore --yes` 可还原，缓存重建后重跑 `nls-apply --yes` 即可（幂等）。分片产物 `work/out/nls/`、合并词典 `work/nls-translations.json`、报告 `work/nls-merge-report.json`。

已核对（2026-12-05）：NLS 适配当前缓存——`nls-sync` 为最新 27,629 条缓存补译 4,770 条唯一英文（词典 11,091 条），`nls-apply` 后当前缓存残留英文从 13,439 降到约 301（主要为产品名、快捷键、协议缩写、人名和合法保留词）；已手工修正一批高频菜单/按钮译文。webapp 补丁与 NLS 补丁均已安装，host hash 与 dist 补丁一致，回滚清单和 clp 备份存在。

已核对（2026-12-10）：Devin 1.141.2 的 host bundle 更新为 `chunk-entry-host-standalone-Dh57Zoxj.js`（包版本号未变但 chunk hash/内部压缩名变化）；现有结构化检测仍兼容，无需写死 hash。重新提取 translation 38,514 条 / review 1,660 条，`sync` 复用 35,413+1,616 条并新增/变化机翻；`zh-CN` 资源现在保留旧 bundle 删除的 938+7 个 legacy key 作为超集，以便同一资源继续覆盖前一 bundle。新增 `repair-untranslated` 修复历史翻译记忆把英文原文当译文缓存的问题；翻译管线会把 glossary 术语作为 opaque token 保护，避免 Devin/Slack/Claude 等产品名被机翻。当前 verify：translation 98.8%、review 99.2%，缺 key/占位符/标签错误均为 0；webapp 补丁与 NLS 补丁已重新安装，新版 NLS 缓存 c58edef... 残留英文约 203；`update`/`安装.cmd` 现在会自动执行 sync → build → install → nls-apply，且构建时使用 pristine 备份 chunk 计算原始 hash。


已核对（2026-12-16）：Devin 1.141.2 的 host bundle 再次更新为 `chunk-entry-host-standalone-DwSKhzmG.js`；结构化检测/提取/构建路径无需改动即可识别。重新提取 translation 38,723 条 / review 1,660 条；本轮主要新增 `awm.*` Outcome/团队管理和预算相关文案。google-free 出现 HTTP 429 后新增 `mymemory` provider，并新增默认 `auto` provider（google-free 失败后自动回退 MyMemory），`sync`/`repair-untranslated`/`nls-sync`/`update` 默认使用 auto；`sync` 不再把英文 passthrough 当作可复用译文，翻译记忆也不再保存与英文原文完全相同的 provider 结果，避免一次限流/故障永久污染后续适配。`repair-untranslated` 修复 259 条 translation + 1 条 review；人工 overrides 增至 186 条，其中重点校正 awm 团队/成果界面术语。当前 verify：translation 98.8%（38,256/38,723）、review 99.2%（1,647/1,660），missing/占位符/标签错误均为 0；webapp 补丁与 NLS 补丁已安装，最新 a374cee... NLS 缓存残留英文约 205，host/translation/review 安装文件 hash 与 dist 一致，pristine backup hash 与 patch-plan original 一致，6 个构建/安装 JS 文件 module 语法检查通过。

未覆盖/未知：自动化模板卡片的**描述长文**需 missing 收集回灌；`src/inject` CDP 免修改模式、`tests/` 自动化测试未实现；`out/nls.messages.json`（无语言包时的兜底路径）未翻译（当前 zh-cn 配置不走它）；DOM 兜底渲染效果待用户确认。
