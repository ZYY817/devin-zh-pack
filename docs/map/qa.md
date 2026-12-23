# 验证体系地图

## 资源校验

- **位置**：`src/verify/`；锚点：`validateResources`
- **关系**：校验 build 前的 zh-CN JSON
- **约束**：key 缺失、占位符、HTML 标签必须全部通过；失败时 `verify` 返回非零
- **验证**：`node src/cli/index.mjs verify --root F:/Devin`
- **状态**：已核对——translation/review missing=0、placeholderMismatch=0、tagMismatch=0，2026-12-23

## 自动化测试

- **位置**：`tests/`；锚点：`node --test` / `npm test`
- **关系**：在临时目录构造假 Devin host 环境，不触碰真实安装
- **约束**：覆盖安装/还原备份完整性、NLS 安全校验、注册表注入、默认语言补丁、本地语言/服务器同步补丁、DOM 替换底层函数、跨版本译文基线选择和已补丁 lazy registry 的 English builder 提取
- **验证**：`npm test`
- **状态**：已核对——51 例全部通过，2026-12-23

## 安装校验

- **位置**：`src/detect/`、`src/install/` 与维护脚本式 hash 检查；尚无独立 `verifyInstall` 模块
- **关系**：读取 doctor 状态、rollback manifest、patch-plan、dist 与已安装文件 hash
- **约束**：检查文件存在、备份存在、host/resources hash 与 dist 一致、pristine backup hash 与 patch-plan original 一致、构建/安装 JS 可按 module 解析
- **验证**：`node src/cli/index.mjs doctor --root F:/Devin` + 本轮 hash/module syntax 检查脚本
- **状态**：已核对——2026-12-23 本轮安装通过；自动化封装仍未实现

## 人工验收

- **位置**：`docs/ACCEPTANCE.md` 与用户人工检查
- **锚点**：`M1 acceptance`
- **关系**：每个里程碑输出手动检查路径
- **约束**：必须覆盖 Sessions、Session 详情、Settings、弹窗/Toast、Review；完全重启 Devin 后确认
- **验证**：按清单逐项确认
- **状态**：未知——本轮安装后尚待用户完整重启 Devin 并确认中文渲染及切换简体中文不再报保存失败，2026-12-23
