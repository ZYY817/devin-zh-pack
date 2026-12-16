# 验证体系地图

## 资源校验

- **位置**：`src/verify/`；锚点：`validateResources`
- **关系**：校验 build 前的 zh-CN JSON
- **约束**：key 缺失、占位符、HTML 标签必须全部通过；失败时 `verify` 返回非零
- **验证**：`node src/cli/index.mjs verify --devin F:/Devin`
- **状态**：已核对——translation/review missing=0、placeholderMismatch=0、tagMismatch=0，2026-12-16

## 安装校验

- **位置**：`src/detect/`、`src/install/` 与维护脚本式 hash 检查；尚无独立 `verifyInstall` 模块
- **关系**：读取 doctor 状态、rollback manifest、patch-plan、dist 与已安装文件 hash
- **约束**：检查文件存在、备份存在、host/resources hash 与 dist 一致、pristine backup hash 与 patch-plan original 一致、构建/安装 JS 可按 module 解析
- **验证**：`node src/cli/index.mjs doctor --devin F:/Devin` + 本轮 hash/module syntax 检查脚本
- **状态**：已核对——2026-12-16 本轮安装通过；自动化封装仍未实现

## 人工验收

- **位置**：`docs/ACCEPTANCE.md` 与用户人工检查
- **锚点**：`M1 acceptance`
- **关系**：每个里程碑输出手动检查路径
- **约束**：必须覆盖 Sessions、Session 详情、Settings、弹窗/Toast、Review；完全重启 Devin 后确认
- **验证**：按清单逐项确认
- **状态**：未知——本轮安装后尚待用户完整重启 Devin 并人工确认，2026-12-16
