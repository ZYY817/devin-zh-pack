# devin-zh-pack 项目地图

Devin Desktop 非官方中文语言包。核心路线是接入 `devin-webapp-host` 自带 `i18next`，生成并注册 `zh-CN` 资源；DOM 翻译只用于漏网文案。

| 模块 | 用途 | 详情 | 状态 |
|---|---|---|---|
| Devin 目标系统勘察 | 记录本机 Devin 版本、i18n 入口、资源文件和语言选择机制 | [docs/map/devin-target.md](docs/map/devin-target.md) | 已核对——2026-12-03 |
| 总体架构 | 定义提取、翻译、构建、安装、注入、兜底、验证流水线 | [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | 已核对——主链路已实现 2026-12-03 |
| 模块契约 | 定义 CLI、数据模型、模块边界与文件格式 | [docs/MODULES.md](docs/MODULES.md) | 已核对——按契约实现 2026-12-03 |
| 路线图 | 定义 M0–M5 里程碑和退出条件 | [docs/ROADMAP.md](docs/ROADMAP.md) | 推测——设计未实现 |
| 原生 i18n 决策 | 为什么走语言包而不是 OCR/DOM 翻译 | [docs/adr/0001-use-native-i18n.md](docs/adr/0001-use-native-i18n.md) | 已核对——2026-12-03 |
| 安装策略决策 | 本地补丁为主、CDP 免修改为备 | [docs/adr/0002-install-strategy.md](docs/adr/0002-install-strategy.md) | 推测——待 POC |
| 翻译资源规范 | 术语表、保护规则、翻译记忆与人工 override | [resources/](resources/) | 已核对——管线在用 2026-12-03 |
| 核心流水线 | `src/detect/extract/diff/translate/build` 已实现并跑通（extract 35,364 条 / verify 占位符 0 冲突） | [docs/map/core-pipeline.md](docs/map/core-pipeline.md) | 已核对——2026-12-03 |
| 安装与注入 | `src/install` 已实现（gu 注册表补丁 + 备份回滚），已安装到本机 1.141.2；`src/inject` CDP 未实现 | [docs/map/installation.md](docs/map/installation.md) | 已核对——补丁已装，界面验证待定 |
| 运行时与兜底 | `src/runtime/dom-fallback.js`（随翻译 chunk 加载）+ `resources/dom-fallback.json` 词典 | [docs/map/runtime.md](docs/map/runtime.md) | 已核对——已实现并安装，渲染待确认 |
| 验证体系 | `tests/` 自动化测试（node --test，25 例）、`scripts/`、截图与人工验收 | [docs/map/qa.md](docs/map/qa.md)；[docs/ACCEPTANCE.md](docs/ACCEPTANCE.md)；[tests/README.md](tests/README.md) | 已核对——安装/还原/NLS/补丁注入已覆盖 2026-12-07 |

已核对（2026-12-03）：`src/cli/index.mjs` 已实现 doctor/extract/translate/diff/build/install/restore/verify；`resources/versions/1.141.2/` 已生成 en+zh-CN 资源；`dist/1.141.2/` 已产出补丁产物；补丁已安装到本机 Devin，zh-CN 语言项注入 `gu` 注册表。

已核对（2026-12-03）：全量翻译完成——translation 33,082/33,914（97.5%）、review 1,430/1,450（98.6%），占位符/标签冲突 0；剩余英文逐条复核为产品名/协议缩写/示例值/占位符/用户数据，属正确不译；`resources/overrides.yml` 已沉淀 29 条人工修正，`scripts/apply-overrides.mjs` 可重放；分片产物 `work/out/`、合并 `scripts/merge-shards.mjs`、报告 `work/merge-report.json`；包已构建并安装到本机 Devin 且在设置页/自动化页实际渲染为中文。

已核对（2026-12-03）：DOM 兜底已实现——`src/runtime/dom-fallback.js` 随 `devin-zh-translation.js` 作为模块副作用加载，词典 `resources/dom-fallback.json`（25 条自动化模板等），未命中英文 UI 文本收集至 `localStorage['devin-zh-missing']`；构建产物已含运行时（语法校验通过），已安装。

已核对（2026-12-03）：四维审计完成——① i18n translation：16 条漏翻 + Open/Duplicate/From/To/Request 误译簇，已加 54 条 overrides 修复（共 83 条）；② review：0 漏翻；③ workbench 硬编码 ~90 条（设置页/文件头/MCP 组件/元素评论）已入 `dom-fallback.json`（词典 ~130 条）；④ NLS 层：`out/nls.messages.js` 是死文件，运行时消费 `%APPDATA%/Devin/clp/*zh-cn/<nlsMetadataHash>/nls.messages.json`（由 zh-hans 语言包生成），27,547 条中 7,285 条残留英文（菜单栏/编辑器/终端等）。新增 `src/nls` 模块 + `nls-scan/nls-apply/nls-restore` 命令，原地翻译缓存数组（可重放、先备份到 `clp/.devin-zh-backup/`）；6,321 条唯一英文分 11 片由子代理翻译中。

已核对（2026-12-03）：NLS 层翻译完成——11 个分片翻完 6,321 条唯一英文（合并 0 问题），`nls-apply` 已就地写入 clp 缓存 nls.messages.json：7,285→203 条残留（全部键名/产品名/缩写/枚举值/git 命令，合法保留）；备份在 `clp/.devin-zh-backup/`，`nls-restore --yes` 可还原，缓存重建后重跑 `nls-apply --yes` 即可（幂等）。分片产物 `work/out/nls/`、合并词典 `work/nls-translations.json`、报告 `work/nls-merge-report.json`。

已核对（2026-12-07）：安装/还原链路加固——① 修复还原时备份丢失仍删除资源与清单的缺陷：现在备份丢失或 sha256 校验失败会中止还原并保留全部恢复材料；② 清单新增 `backupSha256` 完整性校验（旧版清单兼容）；③ 安装写入顺序改为失败安全（资源先复制、host chunk 原子写入、清单收尾）；④ 备份污染（内容为补丁版）时拒绝安装，防止原始文件永久丢失；⑤ 修复 `update` 命令读取 `pkg.needsPatch` 应为 `pkg.plan.needsPatch` 的 bug；⑥ 新增 `node --test` 自动化测试 25 例（安装/还原/NLS 安全校验/补丁注入），全部通过。

已核对（2026-12-07，第二轮）：跨版本适应性修复——① **注册表锚点动态化**：`patchHostChunkSource` 原硬编码 `gu=[`，但 1.141.2 standalone chunk 的注册表变量实为 `$u`（minified 名随构建变化），改为 `discoverRegistryAnchor` 动态匹配 `<var>=[{code:`；② **detect 盘符扫描**：原候选路径写死 `D:/Devin`，本机实际装在 `F:/Devin` 导致 doctor 找不到，改为 C–Z 盘符探测固定路径；③ **build 时使用原始 host**：已打补丁机器上重建会用补丁内容算出错误的 originalSha256，改为自动从备份取原文；④ **DOM 兜底 replaceInRaw**：原文空白不规则时替换静默失败、译文含 `$` 时需转义的两个问题，改为 index/slice 插入 + 空白容忍正则回退，移除 safeRep；⑤ 真机端到端验证：build → install → restore（字节级一致）→ install，host/backup/plan 三方 sha256 全部吻合；测试 33 例全绿。

已核对（2026-12-07，第三轮）：**修复重启后中文失效的根因**——逆向确认 Devin webview 的 localStorage 不落盘（Local Storage/Partitions leveldb 中不存在 devin-language 键），手动 `localStorage.setItem` 方案在重启后必然失效。启动链路为 `mV()→TB()→AB??SB()`，`SB()` 无设置时回退 `en`。新增 `patchDefaultLocale` 第二层补丁：把 locale getter 的回退默认值动态补丁为 zh-CN（key 变量名动态发现 + 唯一性/归属校验，显式 localStorage 设置仍优先）。CLI/README 中过时的手动设置步骤已移除。测试 37 例全绿；真机 rebuild+install 验证 `defaultLocalePatched: true`。

已核对（2026-12-07，第四轮收尾）：① NLS 缓存重建导致菜单英文回升（295–788 条/缓存），已重跑 `nls-apply` 全覆盖并在 README 说明重打方法；② `findHostChunks` 多 chunk 检测——若未来构建拆分多个含注册表的 chunk，doctor 会警告而非静默漏补丁；③ install 增加版本不匹配与构建产物缺失的友好报错；④ 官方 zh-CN 前瞻守卫——若 Devin 未来原生支持中文，补丁拒绝重复注册；⑤ doctor 移除硬编码导出别名（minified 名不稳定，避免误导）。测试 38 例全绿。用户真机确认：重启后界面中文正常。

未覆盖/未知：自动化模板卡片的**描述长文**需 missing 收集回灌；`src/inject` CDP 免修改模式未实现；`out/nls.messages.json`（无语言包时的兜底路径）未翻译（当前 zh-cn 配置不走它）。
