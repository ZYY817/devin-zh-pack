# 安装与注入地图

## 本地补丁安装

- **别名**：install、patcher、持久模式
- **位置**：计划 `src/install/`；锚点：`createPatchPlan`
- **关系**：读取 `TargetManifest` 和 `BundleManifest`；调用备份；修改 `devin-webapp-host/index.js`
- **约束**：默认 dry-run；写入前备份；必须有 rollback manifest
- **验证**：安装后 Devin 显示中文；`restore` 后恢复英文
- **状态**：推测——设计，未实现，2026-12-03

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
- **状态**：推测——待验证，2026-12-03

## 还原

- **位置**：计划 `src/install/`；锚点：`restoreFromRollback`
- **关系**：读取 rollback manifest；恢复 index.js；删除生成资源
- **约束**：失败时不得删除用户文件；必须保留备份
- **验证**：还原后 Devin 返回英文且无残留补丁
- **状态**：推测——设计，未实现，2026-12-03
