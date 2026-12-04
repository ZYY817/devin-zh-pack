# 验证体系地图

## 资源校验

- **位置**：计划 `src/verify/`；锚点：`validateResources`
- **关系**：校验 build 前的 zh-CN JSON
- **约束**：占位符、HTML、复数、术语必须全部通过；失败阻止安装
- **验证**：`devin-zh validate`
- **状态**：推测——设计，未实现，2026-12-03

## 安装校验

- **位置**：计划 `src/verify/`；锚点：`verifyInstall`
- **关系**：读取 `InstallResult` 和 `TargetManifest`
- **约束**：检查文件存在、备份存在、注册模块可加载、语言设置正确
- **验证**：`devin-zh doctor`
- **状态**：推测——设计，未实现，2026-12-03

## 人工验收

- **位置**：计划 `docs/ACCEPTANCE.md` 或 `tests/manual/`
- **锚点**：`M1 acceptance`
- **关系**：每个里程碑输出手动检查路径
- **约束**：必须覆盖 Sessions、Session 详情、Settings、弹窗/Toast、Review
- **验证**：按清单逐项确认
- **状态**：推测——设计，未实现，2026-12-03
