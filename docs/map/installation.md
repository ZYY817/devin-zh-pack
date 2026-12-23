# 安装与注入地图

## 本地补丁安装

- **别名**：install、patcher、持久模式
- **位置**：`src/install/index.mjs`；锚点：`installPack`
- **关系**：读取 `patch-plan.json` 和目标 host chunk；备份原始文件；复制 zh-CN 资源到 assets/；原子写入带 `zh-CN` 注册项、默认语言兜底和本地语言同步修正的补丁 host chunk；写回滚清单
- **约束**：默认 dry-run；写入前备份；备份被污染（内容是补丁版）时拒绝安装；hash 不匹配时拒绝覆盖；写入顺序为失败安全的（资源先复制、host chunk 最后原子写入、清单收尾）
- **验证**：`node --test` 中 install 用例；`node src/cli/index.mjs install`（dry-run）与 `node src/cli/index.mjs install --yes`
- **状态**：已核对——实现并适配 standalone chunk；1.149.1 新版 `C0JoDnM_` bundle 已安装并备份，2026-12-23

## NLS 缓存补丁

- **别名**：nls-apply、工作台外壳中文化
- **位置**：`src/nls/`；锚点：`findNlsCaches`、`applyNlsTranslations`
- **关系**：读取 `%APPDATA%/Devin/clp/**/nls.messages.json`，按 `resources/nls-translations.json` 原地替换数组中的英文条目；写入前备份到 `clp/.devin-zh-backup/`
- **约束**：数组长度和下标不能变；`{0}` 占位符与 `&&` 助记符数量必须一致；缓存重建后可重放
- **验证**：`node src/cli/index.mjs nls-scan`、`nls-apply --yes`、`nls-restore --yes`
- **状态**：已核对——1.149.1 新版 0f40b858... 缓存已应用，残留英文约 243，2026-12-23

## NLS 词典同步

- **位置**：`src/cli/index.mjs` 的 `nls-sync` 命令
- **关系**：选择最新修改时间的 NLS 缓存，收集词典未覆盖的唯一英文条目，用 provider 翻译后追加到 `resources/nls-translations.json`
- **约束**：跳过空译文、保护标记残留、占位符不一致和助记符丢失的译文
- **验证**：运行后最新缓存的未覆盖唯一英文数下降；`nls-apply` 无 unsafe 暴增
- **状态**：已核对——2026-12-23

## 升级后一键适配

- **位置**：`src/cli/index.mjs` 的 `update` 命令；`安装.cmd` 默认调用
- **关系**：先执行 `sync` 重新提取当前英文资源并增量补译，再 build/install webapp 补丁，随后执行 `nls-sync` 补最新 NLS 词典并重放 NLS 补丁；`--skip-sync` 只重放已有 web 资源，`--skip-nls-sync` 跳过 NLS 词典补译；翻译默认使用 `auto` provider（优先 google-clients5，失败时回退 google-free / MyMemory）
- **约束**：构建时使用 rollback 备份中的 pristine host chunk，避免把已补丁 chunk 的 hash 当作原始 hash；版本不匹配或构建产物缺失时拒绝安装
- **验证**：`node src/cli/index.mjs update` dry-run；实际安装后 host/assets hash 与 dist 一致，backup hash 与 patch-plan original 一致
- **状态**：已核对——2026-12-23

## CDP 注入

- **别名**：attach、免修改模式
- **位置**：计划 `src/inject/`；锚点：`attachToDevin`
- **关系**：连接 Devin 调试端口；向页面注册资源；不修改安装文件
- **约束**：需要 Devin 允许 remote debugging；必须识别正确 target/frame；注入时机要早于或等于语言初始化
- **验证**：Devin 无本地补丁时仍显示中文
- **状态**：推测——设计，未实现，2026-12-03

## ja 接管 POC

- **别名**：quick proof、临时语言包
- **位置**：运行时/补丁策略，不是长期模块
- **锚点**：`devin-language=ja`
- **关系**：复用官方 `ja` 注册路径验证中文资源
- **约束**：仅 POC；不得作为正式用户体验
- **验证**：日语模式下显示中文文案
- **状态**：已过期——正式方案直接注册 zh-CN，无需接管 ja，2026-12-07

## 还原

- **位置**：`src/install/index.mjs`；锚点：`restorePack`；NLS 还原在 `nls-restore`
- **关系**：读取 rollback manifest 或 clp 备份；校验备份存在且 sha256 匹配；恢复 host chunk / NLS 缓存；删除生成资源与清单
- **约束**：备份丢失或校验失败时**中止**——不得删除资源文件、不得删除回滚清单，保留全部恢复材料；旧版清单（无 backupSha256）兼容
- **验证**：`node --test` 中 restore 用例（含备份丢失/损坏/污染/重复安装场景）；还原后 Devin 返回英文且无残留补丁
- **状态**：已核对——2026-12-07 修复备份丢失误删问题，2026-12-16 保持兼容
