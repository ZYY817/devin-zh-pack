# devin-zh-pack 路线图

## M0：规划与项目地图（当前）

交付物：项目目录、`README.md`、`AGENTS.md`、`MAP.md`、总体架构、模块契约、ADR、Devin i18n 调研记录。

退出条件：模块边界清楚；已确认事实和推测内容明确标注；下一步 POC 有验证路径。

## M1：原生 i18n POC（进行中：注册补丁已安装到本机 1.141.2，待 Devin 内验证）

目标：证明中文资源可以通过 Devin 自己的 i18next 生效。

任务：

1. 验证 `devin-language=ja` 是否能让 Devin Web UI 变成日语。
2. 提取 `en.translation` 和 `en.review`。
3. 翻译 100～300 条高频 UI 文案。
4. 用最简方式加载中文资源：优先注册 `zh-CN`；如受阻，临时接管 `ja` 做 POC。
5. 验证 Sessions/New session/Settings 等界面。

退出条件：Devin Agent 主界面出现稳定中文；变量插值、HTML、按钮交互不被破坏；记录未覆盖文案。

## M2：正式 zh-CN 语言包与安装器

目标：不再借用 `ja`，正式注册 `zh-CN`。

任务：生成 `zh-CN` translation/review bundle；实现本地补丁；自动备份 `index.js`；生成 `rollback.json`；提供 `install` / `restore`；在 Display language 中显示 `简体中文`。

退出条件：全新安装后可稳定中文；`restore` 后恢复英文；Devin 更新后可重新执行补丁。

## M3：全量翻译与质量体系

目标：覆盖 Devin Web UI 的全部可本地化文案。

任务：全量翻译 `translation` 和 `review`；建术语表、override、翻译记忆；实现占位符/标签/复数校验；输出质量报告。

退出条件：中文 key 覆盖率接近英文资源；关键页面无大面积英文残留；人工确认 override 生效。

## M4：版本自动适配与漏翻译收集

目标：Devin 更新后低成本维护。

任务：`detect` 识别版本变化；`diff` 生成新增/变化 key；只翻译增量；`collect-missing` 收集缺失 key；DOM fallback 覆盖少量硬编码文案。

退出条件：一次更新只处理增量；未覆盖内容可记录；不误翻译代码、终端和用户内容。

## M5：产品化

目标：形成可分发工具。

任务：Windows 一键安装；`doctor` 自动体检；版本 manifest 与兼容表；截图验收脚本；发布说明和贡献指南；可选社区协作翻译流程。

退出条件：新用户可按 README 完成安装；可以一键还原；每个 Devin 版本有明确适配状态。

## 决策门

- M1 若 `ja` 不生效：暂停语言包路线，转向 CDP/DOM 混合方案调研。
- M2 若注册 `zh-CN` 不稳定：保留 `ja` 接管模式作为兼容方案。
- M4 若更新差异过大：优先维护高频页面词典，保证核心体验。
