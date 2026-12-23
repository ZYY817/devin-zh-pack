# devin-zh-pack 项目地图

Devin Desktop 非官方中文语言包。核心路线是接入 `devin-webapp-host` 自带 `i18next`，生成并注册 `zh-CN` 资源；DOM 翻译只用于漏网文案。

| 模块 | 用途 | 详情 | 状态 |
|---|---|---|---|
| Devin 目标系统勘察 | 记录本机 Devin 版本、i18n 入口、资源文件和语言选择机制 | [docs/map/devin-target.md](docs/map/devin-target.md) | 已核对——适配 F:/Devin 1.149.1 standalone chunk 2026-12-23 |
| 总体架构 | 定义提取、翻译、构建、安装、注入、兜底、验证流水线 | [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | 已核对——主链路已实现 2026-12-03 |
| 模块契约 | 定义 CLI、数据模型、模块边界与文件格式 | [docs/MODULES.md](docs/MODULES.md) | 已核对——按契约实现 2026-12-03 |
| 路线图 | 定义 M0–M5 里程碑和退出条件 | [docs/ROADMAP.md](docs/ROADMAP.md) | 推测——设计未实现 |
| 原生 i18n 决策 | 为什么走语言包而不是 OCR/DOM 翻译 | [docs/adr/0001-use-native-i18n.md](docs/adr/0001-use-native-i18n.md) | 已核对——2026-12-03 |
| 安装策略决策 | 本地补丁为主、CDP 免修改为备 | [docs/adr/0002-install-strategy.md](docs/adr/0002-install-strategy.md) | 推测——待 POC |
| 翻译资源规范 | 术语表、保护规则、翻译记忆与人工 override | [resources/](resources/) | 已核对——管线在用 2026-12-03 |
| 核心流水线 | `src/detect/extract/diff/translate/build` 已实现并跑通；新增 `sync` 增量同步（当前 extract translation 42,213 条 / review 1,707 条，verify 占位符与标签 0 冲突） | [docs/map/core-pipeline.md](docs/map/core-pipeline.md) | 已核对——2026-12-23 |
| 安装与注入 | `src/install` 已实现（兼容旧版 gu 注册表与新版 lazy registry，备份回滚）；`src/inject` CDP 未实现 | [docs/map/installation.md](docs/map/installation.md) | 已核对——适配 1.149.1 standalone chunk 2026-12-23 |
| 运行时与兜底 | `src/runtime/dom-fallback.js`（随翻译 chunk 加载）+ `resources/dom-fallback.json` 词典 | [docs/map/runtime.md](docs/map/runtime.md) | 已核对——已实现并安装，渲染待确认 |
| 验证体系 | `verify`、`nls-scan`、hash/语法校验、`node --test` 自动化测试可用；人工验收闭环仍需用户确认 | [docs/map/qa.md](docs/map/qa.md)；[docs/ACCEPTANCE.md](docs/ACCEPTANCE.md)；[tests/README.md](tests/README.md) | 已核对——安装/还原/NLS/补丁注入/跨版本基线已覆盖，2026-12-23 |

已核对（2026-12-03）：`src/cli/index.mjs` 已实现 doctor/extract/translate/diff/build/install/restore/verify；`resources/versions/1.141.2/` 已生成 en+zh-CN 资源；`dist/1.141.2/` 已产出补丁产物；补丁已安装到本机 Devin，zh-CN 语言项注入 `gu` 注册表。

已核对（2026-12-03）：全量翻译完成——translation 33,082/33,914（97.5%）、review 1,430/1,450（98.6%），占位符/标签冲突 0；剩余英文逐条复核为产品名/协议缩写/示例值/占位符/用户数据，属正确不译；`resources/overrides.yml` 已沉淀 29 条人工修正，`scripts/apply-overrides.mjs` 可重放；分片产物 `work/out/`、合并 `scripts/merge-shards.mjs`、报告 `work/merge-report.json`；包已构建并安装到本机 Devin 且在设置页/自动化页实际渲染为中文。

已核对（2026-12-03）：DOM 兜底已实现——`src/runtime/dom-fallback.js` 随 `devin-zh-translation.js` 作为模块副作用加载，词典 `resources/dom-fallback.json`（25 条自动化模板等），未命中英文 UI 文本收集至 `localStorage['devin-zh-missing']`；构建产物已含运行时（语法校验通过），已安装。

已核对（2026-12-03）：四维审计完成——① i18n translation：16 条漏翻 + Open/Duplicate/From/To/Request 误译簇，已加 54 条 overrides 修复（共 83 条）；② review：0 漏翻；③ workbench 硬编码 ~90 条（设置页/文件头/MCP 组件/元素评论）已入 `dom-fallback.json`（词典 ~130 条）；④ NLS 层：`out/nls.messages.js` 是死文件，运行时消费 `%APPDATA%/Devin/clp/*zh-cn/<nlsMetadataHash>/nls.messages.json`（由 zh-hans 语言包生成），27,547 条中 7,285 条残留英文（菜单栏/编辑器/终端等）。新增 `src/nls` 模块 + `nls-scan/nls-apply/nls-restore` 命令，原地翻译缓存数组（可重放、先备份到 `clp/.devin-zh-backup/`）；6,321 条唯一英文分 11 片由子代理翻译中。

已核对（2026-12-05）：当前机器 Devin 1.141.2 使用 `chunk-entry-host-standalone-DcPYuJuW.js` 与 lazy language registry；检测器已支持 Windows 全盘符发现（当前 F:/Devin），提取器动态发现 `Ul/Hl`、`Hu/Vu` 资源 builder，构建器改以 English 语言项为兼容锚点，并在无显式语言偏好时默认启用 zh-CN。重新提取到 translation 36,461 条 / review 1,624 条；`sync` 复用英文未变旧译文并用 google-free 补译新增/变化条目，verify 缺 key、占位符、标签错误均为 0。`google-free` 批量解析已修复，保护规则新增 `{0}` 位置占位符与多行分隔符。

已核对（2026-12-03）：NLS 层翻译完成——11 个分片翻完 6,321 条唯一英文（合并 0 问题），`nls-apply` 已就地写入 clp 缓存 nls.messages.json：7,285→203 条残留（全部键名/产品名/缩写/枚举值/git 命令，合法保留）；备份在 `clp/.devin-zh-backup/`，`nls-restore --yes` 可还原，缓存重建后重跑 `nls-apply --yes` 即可（幂等）。分片产物 `work/out/nls/`、合并词典 `work/nls-translations.json`、报告 `work/nls-merge-report.json`。

已核对（2026-12-05）：NLS 适配当前缓存——`nls-sync` 为最新 27,629 条缓存补译 4,770 条唯一英文（词典 11,091 条），`nls-apply` 后当前缓存残留英文从 13,439 降到约 301（主要为产品名、快捷键、协议缩写、人名和合法保留词）；已手工修正一批高频菜单/按钮译文。webapp 补丁与 NLS 补丁均已安装，host hash 与 dist 补丁一致，回滚清单和 clp 备份存在。

已核对（2026-12-07）：安装/还原链路加固——① 修复还原时备份丢失仍删除资源与清单的缺陷：现在备份丢失或 sha256 校验失败会中止还原并保留全部恢复材料；② 清单新增 `backupSha256` 完整性校验（旧版清单兼容）；③ 安装写入顺序改为失败安全（资源先复制、host chunk 原子写入、清单收尾）；④ 备份污染（内容为补丁版）时拒绝安装，防止原始文件永久丢失；⑤ 修复 `update` 命令读取 `pkg.needsPatch` 应为 `pkg.plan.needsPatch` 的 bug；⑥ 新增 `node --test` 自动化测试 25 例（安装/还原/NLS 安全校验/补丁注入），全部通过。

已核对（2026-12-07，第二轮）：跨版本适应性修复——① **注册表锚点动态化**：`patchHostChunkSource` 原硬编码 `gu=[`，但 1.141.2 standalone chunk 的注册表变量实为 `$u`（minified 名随构建变化），改为 `discoverRegistryAnchor` 动态匹配 `<var>=[{code:`；② **detect 盘符扫描**：原候选路径写死 `D:/Devin`，本机实际装在 `F:/Devin` 导致 doctor 找不到，改为 C–Z 盘符探测固定路径；③ **build 时使用原始 host**：已打补丁机器上重建会用补丁内容算出错误的 originalSha256，改为自动从备份取原文；④ **DOM 兜底 replaceInRaw**：原文空白不规则时替换静默失败、译文含 `$` 时需转义的两个问题，改为 index/slice 插入 + 空白容忍正则回退，移除 safeRep；⑤ 真机端到端验证：build → install → restore（字节级一致）→ install，host/backup/plan 三方 sha256 全部吻合；测试 33 例全绿。

已核对（2026-12-07，第三轮）：**修复重启后中文失效的根因**——逆向确认 Devin webview 的 localStorage 不落盘（Local Storage/Partitions leveldb 中不存在 devin-language 键），手动 `localStorage.setItem` 方案在重启后必然失效。启动链路为 `mV()→TB()→AB??SB()`，`SB()` 无设置时回退 `en`。新增 `patchDefaultLocale` 第二层补丁：把 locale getter 的回退默认值动态补丁为 zh-CN（key 变量名动态发现 + 唯一性/归属校验，显式 localStorage 设置仍优先）。CLI/README 中过时的手动设置步骤已移除。测试 37 例全绿；真机 rebuild+install 验证 `defaultLocalePatched: true`。

已核对（2026-12-07，第四轮收尾）：① NLS 缓存重建导致菜单英文回升（295–788 条/缓存），已重跑 `nls-apply` 全覆盖并在 README 说明重打方法；② `findHostChunks` 多 chunk 检测——若未来构建拆分多个含注册表的 chunk，doctor 会警告而非静默漏补丁；③ install 增加版本不匹配与构建产物缺失的友好报错；④ 官方 zh-CN 前瞻守卫——若 Devin 未来原生支持中文，补丁拒绝重复注册；⑤ doctor 移除硬编码导出别名（minified 名不稳定，避免误导）。测试 38 例全绿。用户真机确认：重启后界面中文正常。

已核对（2026-12-10）：Devin 1.141.2 的 host bundle 更新为 `chunk-entry-host-standalone-Dh57Zoxj.js`（包版本号未变但 chunk hash/内部压缩名变化）；现有结构化检测仍兼容，无需写死 hash。重新提取 translation 38,514 条 / review 1,660 条，`sync` 复用 35,413+1,616 条并新增/变化机翻；`zh-CN` 资源现在保留旧 bundle 删除的 938+7 个 legacy key 作为超集，以便同一资源继续覆盖前一 bundle。新增 `repair-untranslated` 修复历史翻译记忆把英文原文当译文缓存的问题；翻译管线会把 glossary 术语作为 opaque token 保护，避免 Devin/Slack/Claude 等产品名被机翻。当前 verify：translation 98.8%、review 99.2%，缺 key/占位符/标签错误均为 0；webapp 补丁与 NLS 补丁已重新安装，新版 NLS 缓存 c58edef... 残留英文约 203；`update`/`安装.cmd` 现在会自动执行 sync → build → install → nls-apply，且构建时使用 pristine 备份 chunk 计算原始 hash。


已核对（2026-12-16）：Devin 1.141.2 的 host bundle 再次更新为 `chunk-entry-host-standalone-DwSKhzmG.js`；结构化检测/提取/构建路径无需改动即可识别。重新提取 translation 38,723 条 / review 1,660 条；本轮主要新增 `awm.*` Outcome/团队管理和预算相关文案。google-free 出现 HTTP 429 后新增 `mymemory` provider，并新增默认 `auto` provider（google-free 失败后自动回退 MyMemory），`sync`/`repair-untranslated`/`nls-sync`/`update` 默认使用 auto；`sync` 不再把英文 passthrough 当作可复用译文，翻译记忆也不再保存与英文原文完全相同的 provider 结果，避免一次限流/故障永久污染后续适配。`repair-untranslated` 修复 259 条 translation + 1 条 review；人工 overrides 增至 186 条，其中重点校正 awm 团队/成果界面术语。当前 verify：translation 98.8%（38,256/38,723）、review 99.2%（1,647/1,660），missing/占位符/标签错误均为 0；webapp 补丁与 NLS 补丁已安装，最新 a374cee... NLS 缓存残留英文约 205，host/translation/review 安装文件 hash 与 dist 一致，pristine backup hash 与 patch-plan original 一致，6 个构建/安装 JS 文件 module 语法检查通过。合并远端加固分支后，`npm test` 40 例全部通过；已用合并后的构建器重新生成并安装补丁，`defaultLocalePatched=true`，rollback 中的 backupSha256 校验字段与 pristine backup 一致。

已核对（2026-12-23）：Devin 升级为 **1.149.1**，host bundle 更新为 `chunk-entry-host-standalone-C0JoDnM_.js`，中文补丁因版本升级被覆盖。结构化检测/提取/构建仍可直接识别；重新提取 translation 42,213 条 / review 1,707 条。因版本号目录变化，新增 `src/resources/baseline.mjs`：`sync` 在新版本目录没有译文时自动选择最新旧版本 en+zh-CN 资源作为基线，本轮复用 37,822+1,604 条，仅补译新增/变化及历史英文 passthrough；`update` 不再因新版本目录暂无资源而退出，并且会依次执行 sync → build → install → nls-sync → nls-apply。google-free / MyMemory 均出现 HTTP 429 后新增 `google-clients5` provider（重复 q 参数批量返回，auto 默认优先），并把长 batch 的 GET 长度错误递归拆分；翻译管线会清除机翻引入的零宽控制字符。当前 verify：translation 98.8%（41,699/42,213）、review 99.2%（1,694/1,707），missing/placeholder/tag 错误均为 0；人工 overrides 表增至 247 条（含跨版本兼容条目），并重点校正 release manager / MCP token scope / setup call 等新界面高频术语。webapp 补丁已重新构建安装，host/translation/review hash 与 dist 一致，pristine backup hash 与 patch-plan original 一致，`defaultLocalePatched=true`；最新 0f40b858... NLS 缓存 total=35,059，补译词典 6,938 条并应用 20,662 处后残留英文约 243（主要为产品名、快捷键、枚举值、人名和协议缩写）。`npm test` 51 例全部通过；当前已打补丁 host 可直接提取 translation 42,213 / review 1,707；构建/安装 JS module 语法检查通过。切换简体中文报 `displayLanguage.saveFailed` 的根因已定位为服务器 `/users/ui-language` 不接受本地注入的 `zh-CN` 并会用服务器语言覆盖本地选择；构建新增第三层本地语言补丁（pseudo locale code `xxx` → `zh-CN`），利用原生 local-only 分支跳过服务器 PUT 并让 zh-CN 优先于服务器值。补丁已重建安装，`defaultLocalePatched=true`、`localOnlyLocalePatched=true`，hash 校验一致；真机切换仍待用户重启后确认。

未覆盖/未知：自动化模板卡片的**描述长文**需 missing 收集回灌；`src/inject` CDP 免修改模式未实现；`out/nls.messages.json`（无语言包时的兜底路径）未翻译（当前 zh-cn 配置不走它）；本轮 1.149.1/C0JoDnM_ 安装后的真机渲染仍待用户完整重启确认。
