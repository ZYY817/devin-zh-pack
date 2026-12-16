# 安装与注入地图

## 本地补丁安装

- **别名**：install、patcher、持久模式
- **位置**：`src/install/`；锚点：`installPack`
- **关系**：读取目标 chunk 和 `dist/<版本>/patch-plan.json`；备份原 host chunk；写入带 `zh-CN` 注册项的补丁 chunk；在未显式选择语言时把默认 locale 兜底为 zh-CN；并复制两个中文资源 JS 到 assets
- **约束**：默认 dry-run；写入前备份；必须有 rollback manifest；hash 不匹配时拒绝覆盖
- **验证**：`node src/cli/index.mjs install`（dry-run）与 `node src/cli/index.mjs install --yes`
- **状态**：已核对——实现并适配 standalone chunk；新版 `DwSKhzmG` bundle 已安装并备份，2026-12-16

## NLS 缓存补丁

- **别名**：nls-apply、工作台外壳中文化
- **位置**：`src/nls/`；锚点：`findNlsCaches`、`applyNlsTranslations`
- **关系**：读取 `%APPDATA%/Devin/clp/**/nls.messages.json`，按 `resources/nls-translations.json` 原地替换数组中的英文条目；写入前备份到 `clp/.devin-zh-backup/`
- **约束**：数组长度和下标不能变；`{0}` 占位符与 `&&` 助记符数量必须一致；缓存重建后可重放
- **验证**：`node src/cli/index.mjs nls-scan`、`nls-apply --yes`、`nls-restore --yes`
- **状态**：已核对——新版 a374cee... 缓存已应用，残留英文约 205，2026-12-16

## NLS 词典同步

- **位置**：`src/cli/index.mjs` 的 `nls-sync` 命令
- **关系**：选择最新修改时间的 NLS 缓存，收集词典未覆盖的唯一英文条目，用 provider 翻译后追加到 `resources/nls-translations.json`
- **约束**：跳过空译文、保护标记残留、占位符不一致和助记符丢失的译文
- **验证**：运行后最新缓存的未覆盖唯一英文数下降；`nls-apply` 无 unsafe 暴增
- **状态**：已核对——2026-12-10

## 升级后一键适配

- **位置**：`src/cli/index.mjs` 的 `update` 命令；`安装.cmd` 默认调用
- **关系**：先执行 `sync` 重新提取当前英文资源并增量补译，再 build/install webapp 补丁，最后重放 NLS 补丁；`--skip-sync` 只重放已有资源；翻译默认使用 `auto` provider（google-free 失败时回退 MyMemory）
- **约束**：构建时使用 rollback 备份中的 pristine host chunk，避免把已补丁 chunk 的 hash 当作原始 hash
- **验证**：`node src/cli/index.mjs update` dry-run；实际安装后 host/assets hash 与 dist 一致，backup hash 与 patch-plan original 一致
- **状态**：已核对——2026-12-16

## CDP 注入

- **别名**：attach、免修改模式
- **位置**：计划 `src/inject/`；锚点：`attachToDevin`
- **关系**：连接 Devin 调试端口；向页面注册资源；不修改安装文件
- **约束**：需要 Devin 允许 remote debugging；必须识别正确 target/frame；注入时机要早于或等于语言初始化
- **验证**：Devin 无本地补丁时仍显示中文
- **状态**：推测——设计，未实现，2026-12-03

## 还原

- **位置**：`src/install/`；锚点：`restorePack`；NLS 还原在 `nls-restore`
- **关系**：读取 rollback manifest 或 clp 备份；恢复 host chunk / NLS 缓存；删除生成资源
- **约束**：失败时不得删除用户文件；必须保留备份
- **验证**：还原后 Devin 返回英文且无残留补丁
- **状态**：已核对——已实现，2026-12-10
