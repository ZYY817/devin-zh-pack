# src

命令行工具与各功能模块。入口：`node src/cli/index.mjs <命令>`（`help` 查看全部命令）。

| 目录 | 职责 |
|---|---|
| `cli/` | 命令行入口与参数解析 |
| `detect/` | 定位 Devin 安装目录、识别版本与 host chunk |
| `extract/` | 从 Devin 提取英文 i18next 资源 |
| `diff/` | 对比不同 Devin 版本的英文资源差异 |
| `translate/` | 术语表、占位符保护、翻译记忆与翻译 provider |
| `build/` | 生成 zh-CN 资源 chunk 与补丁产物（输出到 `dist/<版本>/`） |
| `install/` | 安装补丁、备份与还原 |
| `nls/` | 扫描并翻译工作台 NLS 缓存（菜单栏、编辑器、终端等） |
| `runtime/` | 运行时 DOM 兜底翻译与漏翻收集 |
| `verify/` | 校验中文资源的 key、占位符、标签与覆盖率 |
| `resources/`、`lib/` | 资源树遍历、文件读写、简易 YAML 解析等公共工具 |

尚未实现：`inject/`（CDP 免修改注入模式，见 [docs/adr/0002-install-strategy.md](../docs/adr/0002-install-strategy.md)）。
