# devin-zh-pack 总体架构

## 1. 目标

为 Devin Desktop 提供可长期维护的简体中文界面。主路径接入 Devin 自带 `i18next`，而不是做 OCR 或全量 DOM 实时翻译。

系统边界：

- 覆盖 Devin `devin-webapp-host` 的 `translation` 与 `review` 资源。
- 与 VS Code 中文语言包互补，不重复处理核心 IDE 文案。
- 对极少数未接入 i18next 的硬编码文案提供 DOM 兜底。
- 不处理代码、终端、路径、用户输入和 AI 正文。

## 2. 核心原则

1. **原生优先**：优先使用 Devin 的语言注册和资源包机制。
2. **按版本适配**：每个 Devin 版本单独提取英文资源和生成 manifest，不绑定 hash 文件名。
3. **翻译记忆**：更新只翻译新增或变化 key，已有翻译不重来。
4. **可回滚**：所有写入安装目录的操作都先生成备份和 restore plan。
5. **隐私默认**：翻译离线生成，运行时不上传界面内容。
6. **诚实地图**：项目地图只记录已核对事实；规划模块标为推测。

## 3. 总体流水线

```text
┌─────────────┐
│ detect      │ 找到 Devin 安装、版本、webapp-host、宿主 chunk
└──────┬──────┘
       ↓
┌─────────────┐
│ extract     │ 导出 en.translation / en.review，形成 key 树
└──────┬──────┘
       ↓
┌─────────────┐
│ diff        │ 对照上一版本和翻译记忆，计算新增/修改/删除
└──────┬──────┘
       ↓
┌─────────────┐
│ translate   │ 批量翻译英文，保护变量/HTML/代码/术语
└──────┬──────┘
       ↓
┌─────────────┐
│ validate    │ 校验 key 覆盖率、占位符、标签、复数后缀
└──────┬──────┘
       ↓
┌─────────────┐
│ build       │ 生成 zh-CN 资源模块和注册模块
└──────┬──────┘
       ↓
┌─────────────┐
│ install     │ 本地补丁安装：备份 → 复制 → 注入 import → 设置语言
└──────┬──────┘
       ↓
┌─────────────┐
│ verify      │ 自动检查 + 人工截图验收
└─────────────┘
```

旁路能力：

```text
inject-cdp     免修改文件的运行时注入模式
runtime/fallback  DOM 兜底和 missing key 收集
restore        一键还原
```

## 4. 模块划分

### 4.1 `src/detect`

职责：

- 检测 Devin 安装路径、版本、平台、用户数据目录。
- 定位 `devin-webapp-host/index.js`、assets、宿主 chunk、当前 patch 状态。
- 生成 `TargetManifest`。

不做：

- 不写 Devin 文件。
- 不判断翻译质量。

### 4.2 `src/extract`

职责：

- 提取英文 `translation` 和 `review` 资源。
- 优先走运行时 i18next dump；静态解析作为备用。
- 输出标准 JSON 和 key 清单。

不做：

- 不翻译。
- 不直接读用户会话或历史数据。

### 4.3 `src/diff`

职责：

- 对比当前英文资源与上一版本。
- 对比英文 key 与已有中文 key。
- 输出 `new/changed/unchanged/removed/missing` 五类结果。

### 4.4 `src/translate`

职责：

- 批量翻译新增和变化 key。
- 应用术语表、人工 override、翻译记忆。
- 保护 `{{变量}}`、HTML、快捷键、命令、URL、模型名。

不做：

- 不决定安装方式。
- 不修改用户内容。

### 4.5 `src/build`

职责：

- 把 `zh-CN.translation.json` 和 `zh-CN.review.json` 编译为 Devin 可加载的 JS module。
- 生成 `zh-locale-register.js`。
- 生成 `BundleManifest`。

### 4.6 `src/install`

职责：

- 生成补丁计划。
- 备份将被修改的文件。
- 把注册模块和资源模块放入 Devin 目录。
- 在 `index.js` 注入 import。
- 写入/提示 `devin-language = zh-CN`。

要求：

- 默认 dry-run 输出补丁计划。
- 未经明确确认不执行真实写入。
- 每次写入必须可还原。

### 4.7 `src/inject`

职责：

- CDP 远程调试连接 Devin 页面。
- 找到 webapp host 页面/frame。
- 注入 zh-CN 资源并切换语言。
- 作为免修改安装目录的备用模式。

### 4.8 `src/runtime`

职责：

- 维护运行时注册脚本、缺失 key 收集器、DOM fallback。
- DOM fallback 使用白名单选择器和本地词典，不做全页面翻译。

### 4.9 `src/verify`

职责：

- 验证资源 key 覆盖率、占位符、HTML、复数、术语一致性。
- 验证补丁安装结果。
- 辅助截图检查和人工验收清单。

## 5. 安装策略

### 主策略：本地补丁

```text
devin-webapp-host/
├── index.js                    # 备份后注入一行 import
├── devin-zh-register.js        # 本工具生成
└── assets/
    ├── devin-zh-translation.js
    └── devin-zh-review.js
```

优点：启动即生效、无需后台进程、体验最好。

风险：Devin 更新覆盖；通过 `devin-zh update` 自动重建解决。

### 备用策略：CDP 注入

```text
Devin --remote-debugging-port=9222
    ↓
devin-zh attach
    ↓
Page.addScriptToEvaluateOnNewDocument / Runtime.evaluate
    ↓
addResourceBundle + devin-language
```

优点：不改安装文件。

风险：注入时机、调试端口可用性、页面上下文识别更复杂。

### POC 快捷策略：临时接管 `ja`

用中文资源替换官方 `ja` 资源，然后 `devin-language=ja`。只用于验证原生 i18n 路径，不作为最终产品。

## 6. 数据流

```text
Devin 安装
  → TargetManifest
  → en.translation.json / en.review.json
  → ResourceDiff
  → zh-CN.translation.json / zh-CN.review.json
  → generated JS modules
  → PatchPlan
  → InstallResult / InjectResult
  → VerifyReport
```

## 7. 关键数据契约

```ts
interface TargetManifest {
  devinVersion: string;
  platform: 'win32' | 'darwin' | 'linux';
  appRoot: string;
  webappHostDir: string;
  indexFile: string;
  assetsDir: string;
  hostChunkFile?: string;
  detectedAt: string;
}

interface ResourceBundle {
  locale: string;
  namespace: 'translation' | 'review';
  entries: Record<string, unknown>;
  sourceVersion: string;
}

interface TranslationUnit {
  key: string;
  namespace: 'translation' | 'review';
  source: string;
  target?: string;
  context?: string;
  status: 'new' | 'changed' | 'translated' | 'reviewed' | 'skipped';
}

interface PatchPlan {
  target: TargetManifest;
  filesToCopy: string[];
  filesToPatch: string[];
  backupDir: string;
  rollbackFile: string;
  dryRun: boolean;
}
```

## 8. 安全与隐私

- 语言资源是本地静态文件，运行时不上传。
- 翻译阶段如使用云端 LLM，只发送英文 UI 文案和 key 路径，不发送用户数据。
- 不把 Devin 账号、token、会话内容放入日志。
- DOM fallback 不读取 Monaco 编辑器、终端、输入框和 AI 对话正文。
- 所有补丁操作生成 `rollback.json` 和备份目录。

## 9. 失败策略

- 找不到 Devin：提示手动指定 `--devin-root`。
- 找不到资源：进入 `unknown`，不得猜路径写入。
- 注册失败：自动回滚或提示 `--restore`。
- 新版本结构变化：保留旧翻译，标出 missing，不强行 patch。
- DOM fallback 无法确认上下文：宁可不翻译，不误伤正文。
