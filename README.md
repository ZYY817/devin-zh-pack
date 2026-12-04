# devin-zh-pack

Devin Desktop 非官方简体中文语言包（Windows）。

不是屏幕翻译器——接入 Devin 自带的 `i18next` 国际化体系，注册一个真正的 `zh-CN` 语言包，再叠加两层兜底覆盖官方 i18n 没走到的地方。

## 效果

- 界面整体中文化：菜单、设置、会话页、通知分组、模式选择器
- 斜杠命令注释：`/code（编码）`、`/status（状态）`
- 动态文案正则翻译：`5 sessions` → `5 个会话`、`Updated 3 days ago` → `更新于 3 天前`
- 聊天正文 / 代码 / 终端 / AI 输出**不翻译**（硬性保护区）

## 一键安装（Windows）

**前置条件**：Windows + Devin Desktop + [Node.js 18+](https://nodejs.org/)

**适配版本**：当前资源包适配 **Devin 1.141.2**。Devin 版本不匹配时安装器会明确报错并拒绝写入（不会装错语料），等仓库更新对应版本资源后再装。

```text
1. 下载本仓库（Code → Download ZIP，解压）
2. 双击 安装.cmd
3. 完全退出并重启 Devin Desktop
```

> 安装前会自动备份原文件，随时可用 `还原.cmd` 回到英文原版。

## 卸载

```text
双击 还原.cmd → 重启 Devin
```

## Devin 升级后

Devin 更新会覆盖补丁。重新运行 `安装.cmd` 即可（自动检测新版本并重放全部补丁）。

## 翻译架构（三层）

```text
第一层  i18n 语言包    注册 zh-CN 资源，走官方 i18next 渲染路径（~33k 词条）
第二层  NLS 工作台壳   VS Code 风格菜单/命令面板词条（~27.5k 词条）
第三层  DOM 兜底运行时  观察 DOM，翻译 i18n 没覆盖的漏网文本
                     （服务端下发文案、硬编码串、动态菜单）
```

第三层是轻量 MutationObserver：迭代遍历 + 内容区整棵剪枝 + 派生词典（构建时从 ~3 万条 i18n 语料自动派生，一英多译的歧义词自动剔除）+ 数字正则规则。未覆盖的英文会收集到 `localStorage['devin-zh-missing']`，可导出回灌词典。

## 不翻译什么

代码块、终端输出、文件路径、用户输入、AI 对话正文、`{{变量}}`、快捷键、URL、命令名。

## 已知边界

- 关闭模式的 Shadow DOM 物理不可达（浏览器限制）
- 服务端长文案靠 missing 收集逐批补充
- 非官方项目，与 Cognition 无关；Devin 更新可能改变内部结构导致部分失效

## 免责声明

本项目为个人学习/自用性质的非官方语言包。翻译资源基于 Devin 自带的多语言资源结构派生，仅修改本机安装目录下的资源文件，不修改任何二进制文件，所有修改均可通过 `还原.cmd` 完全恢复。如 Cognition 官方推出中文支持，请优先使用官方版本。

## 目录结构

```text
src/cli/         devin-zh 命令行入口
src/build/       语言包构建（词典自动派生）
src/install/     安装/回滚（写前备份）
src/nls/         NLS 工作台壳词条
src/runtime/     DOM 兜底运行时
resources/       翻译语料、人工修正表、DOM 词典
docs/            架构文档、验收记录
安装.cmd          一键安装
还原.cmd          一键还原
```

## License

MIT（工具代码部分）。翻译文本的版权归 Cognition 所有，仅供本机个人使用。
