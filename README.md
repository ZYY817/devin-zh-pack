# devin-zh-pack

> Devin Desktop 非官方简体中文语言包（Windows）

Devin 官方暂未提供中文界面。本项目为 Devin Desktop 补上一套简体中文，覆盖**菜单、设置页、会话列表、通知、模式切换、命令面板**等界面文字；**聊天内容、代码、终端输出一律不动**。

- 一键安装 / 一键还原，安装前自动备份
- 只改本机 Devin 的资源文件，不改二进制，还原后无残留
- 版本不匹配时自动拒绝安装，不会写坏文件

---

## 目录

- [版本支持](#版本支持)
- [快速开始](#快速开始)
- [Devin 升级之后](#devin-升级之后)
- [翻译范围](#翻译范围)
- [实现原理](#实现原理)
- [常见问题](#常见问题)
- [反馈漏翻](#反馈漏翻)
- [命令行用法（进阶）](#命令行用法进阶)
- [项目结构](#项目结构)
- [声明与许可](#声明与许可)

---

## 版本支持

| Devin Desktop 版本 | 状态 |
|---|---|
| **1.141.2** | ✅ 已适配（含新旧两种 standalone lazy-registry bundle，2026-12-16 核对） |
| 旧版直接 `gu=[...]` 布局 | ✅ 保留兼容路径；以实际检测到旧版 Devin 时验证为准 |
| 其他版本 | ⚠️ 安装器会先做结构检测；锚点或 hash 不匹配时拒绝覆盖 |

**如何查看 Devin 版本：** 标题栏或「关于」页面；也可以直接运行 `安装.cmd`，第一步会打印检测到的版本号。

版本对不上时，请等待仓库更新适配，或[提交 issue](https://github.com/ZYY817/devin-zh-pack/issues) 告知版本号。

## 快速开始

### 环境要求

- Windows 10 / 11
- 已安装 Devin Desktop（版本见上表）
- [Node.js](https://nodejs.org/) 20 或以上

### 安装

1. 点击页面右上角 **Code → Download ZIP**，解压到任意目录
2. 双击 **`安装.cmd`**
3. **完全退出** Devin（包括右下角托盘图标），再重新打开

### 还原英文

双击 **`还原.cmd`**，然后重启 Devin 即可恢复英文原版。

## Devin 升级之后

Devin 自动更新会覆盖掉语言包补丁，界面会变回英文：

- **新版本已适配或可结构化识别** → 重新双击一次 `安装.cmd` 即可；它会重新提取英文资源、复用未变化译文、补译新增条目并重建补丁。当前适配器按 host chunk 结构动态识别，不依赖固定 chunk hash；翻译默认使用 `auto` provider，google-free 被限流时会自动回退 MyMemory
- **新版本结构不兼容** → 安装器会提示无法识别锚点或版本不匹配并拒绝覆盖，请等待更新

## 翻译范围

| 会翻译 | 不会翻译 |
|---|---|
| 菜单栏、右键菜单、命令面板 | 聊天内容、AI 回复正文 |
| 设置页、自动化页 | 你自己输入的内容 |
| 会话列表、通知、弹窗 | 代码块、终端输出 |
| 模式切换、按钮、提示文字 | 文件路径 |

另外，`{{变量}}`、快捷键、URL、命令名、产品名等按约定保留原文。

## 实现原理

Devin 内部使用 [i18next](https://www.i18next.com/) 做国际化，只是没有附带中文资源。本项目分三层补齐：

| 层 | 作用 | 规模 |
|---|---|---|
| ① i18n 资源 | 注册一套 `zh-CN` 资源，走官方 i18n 路径渲染，是覆盖面的主力 | 约 38,500 条 |
| ② 工作台 NLS | 翻译 VS Code 风格的工作台外壳（菜单栏、编辑器、终端面板等） | 约 27,000 条 |
| ③ DOM 兜底 | 一个轻量 `MutationObserver`，补上前两层覆盖不到的文本（服务端下发文案、动态菜单等） | 按需收集 |

性能方面基本无感：单条文本处理在微秒级，聊天区和编辑器区域直接跳过不扫描。

更多设计细节见 [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) 和 [MAP.md](MAP.md)。

## 常见问题

**安装时提示「未检测到 Node.js」？**
先安装 [Node.js](https://nodejs.org/)（20 或以上，选 LTS 即可），装完后重新打开 `安装.cmd`。

**安装成功了，但界面还是英文？**
1. 确认 Devin 已**完全退出**（托盘图标也要退出）后再打开；
2. 如果仍是英文，在 Devin 中打开开发者工具（DevTools）的 Console，执行：
   ```js
   localStorage.setItem('devin-language', 'zh-CN'); location.reload();
   ```

**还有零星英文没翻译？**
- 服务端下发的部分长文案是逐批收集补充的，偶尔会有漏网之鱼，欢迎[反馈](#反馈漏翻)；
- closed shadow DOM 内的内容受浏览器限制，无法扫描。

**会不会影响 Devin 正常使用？**
不会改动程序本体，只替换/新增资源文件，且安装前已备份。如有异常，运行 `还原.cmd` 即可完全恢复。

**Devin 改版后失效了？**
本项目依赖 Devin 的内部结构，官方大改时可能部分失效，届时会跟进适配。

## 反馈漏翻

DOM 兜底层会把遇到的、未翻译的英文自动记录到本地。反馈步骤：

1. 在 Devin 中打开 DevTools → Console，执行：
   ```js
   copy(localStorage.getItem('devin-zh-missing'))
   ```
2. 内容已复制到剪贴板，[新建 issue](https://github.com/ZYY817/devin-zh-pack/issues) 粘贴进去即可，最好附上截图和 Devin 版本号。

## 命令行用法（进阶）

`安装.cmd` / `还原.cmd` 只是对命令行的封装。需要更细的控制时可以直接调用：

```bash
node src/cli/index.mjs help              # 查看全部命令
node src/cli/index.mjs doctor            # 检测 Devin 安装与语言包状态
node src/cli/index.mjs update --yes      # 构建并安装（= 安装.cmd）
node src/cli/index.mjs restore --yes     # 还原 i18n 补丁
node src/cli/index.mjs nls-restore --yes # 还原工作台 NLS 补丁
node src/cli/index.mjs verify            # 校验中文资源（占位符 / 标签 / 覆盖率）
node src/cli/index.mjs sync              # 重新提取当前资源并只补译新增/变化条目
node src/cli/index.mjs nls-sync          # 补译最新工作台 NLS 缓存缺失条目
```

涉及写入的命令默认都是 dry-run，加 `--yes` 才会真正执行。

## 项目结构

```text
安装.cmd / 还原.cmd   一键安装 / 一键还原
src/                 命令行入口与各功能模块（检测、提取、翻译、构建、安装、校验…）
resources/           翻译语料：术语表、人工修正、翻译记忆、DOM 兜底词典、各版本资源
scripts/             维护脚本：分片翻译、合并、人工修正重放、术语一致性巡检
docs/                架构设计、决策记录（ADR）、验收清单
MAP.md               项目地图（模块索引与核对状态）
```

## 声明与许可

- 本项目为个人项目，与 Cognition 无任何关联。官方推出中文后，建议直接使用官方版本。
- 翻译所针对的原文版权归 Cognition 所有；本包仅修改你本机 Devin 资源目录中的文件，不修改二进制。
- 代码部分采用 MIT 许可；翻译内容仅供本机个人使用。
