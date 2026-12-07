# 安装与注入地图

## 本地补丁安装

- **别名**：install、patcher、持久模式
- **位置**：`src/install/index.mjs`；锚点：`installPack`
- **关系**：读取 `patch-plan.json` 和目标 host chunk；备份原始文件；复制 zh-CN 资源到 assets/；原子写入补丁 host chunk；写回滚清单
- **约束**：默认 dry-run；写入前备份；备份被污染（内容是补丁版）时拒绝安装；写入顺序为失败安全的（资源先复制、host chunk 最后原子写入、清单收尾）
- **验证**：`node --test` 中 install 用例；安装后 Devin 显示中文
- **状态**：已核对——已实现并安装到本机 1.141.2，2026-12-07 加固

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

- **位置**：`src/install/index.mjs`；锚点：`restorePack`
- **关系**：读取 rollback manifest；校验备份存在且 sha256 匹配；恢复 host chunk；删除生成资源与清单
- **约束**：备份丢失或校验失败时**中止**——不得删除资源文件、不得删除回滚清单，保留全部恢复材料；旧版清单（无 backupSha256）兼容
- **验证**：`node --test` 中 restore 用例（含备份丢失/损坏/污染/重复安装场景）
- **状态**：已核对——已实现，2026-12-07 修复备份丢失误删问题
