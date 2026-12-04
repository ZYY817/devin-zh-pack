# 模块与接口设计

## 1. CLI 命令规划

| 命令 | 作用 | 输入 | 输出 | 状态 |
|---|---|---|---|---|
| `devin-zh detect` | 检测 Devin 和目标文件 | `--devin-root?` | `TargetManifest` | 规划 |
| `devin-zh extract` | 导出英文资源 | `TargetManifest` | `en.*.json` | 规划 |
| `devin-zh diff` | 计算资源差异 | 当前/历史资源 | `ResourceDiff` | 规划 |
| `devin-zh translate` | 生成中文翻译 | `ResourceDiff` | `zh-CN.*.json` | 规划 |
| `devin-zh validate` | 校验资源 | `zh-CN.*.json` | `ValidationReport` | 规划 |
| `devin-zh build` | 构建语言包 | 中文 JSON | JS chunk + manifest | 规划 |
| `devin-zh install` | 安装补丁 | `BundleManifest` | `InstallResult` | 规划 |
| `devin-zh attach` | CDP 注入 | debug endpoint | `InjectResult` | 规划 |
| `devin-zh restore` | 还原补丁 | rollback manifest | `RestoreResult` | 规划 |
| `devin-zh doctor` | 体检 | 本机状态 | `DoctorReport` | 规划 |
| `devin-zh collect-missing` | 收集漏翻译 | 运行日志 | `missing-strings.json` | 规划 |
| `devin-zh verify` | 综合验收 | 安装结果 | `VerifyReport` | 规划 |

## 2. 模块边界

### `src/cli`

- 解析命令和参数。
- 调用应用服务，不直接写业务逻辑。
- 统一输出表格或 JSON。

### `src/detect`

- 只读文件系统。
- 动态发现版本、webapp host、assets 和宿主 chunk。
- 输出 `TargetManifest`。

### `src/extract`

- `RuntimeExtractor`：优先通过 CDP/DevTools 读取 i18next。
- `StaticExtractor`：解析打包文件，作为备用。
- 输出 `en.translation.json`、`en.review.json`。

### `src/diff`

- 纯函数模块。
- 输入两个资源树，输出 `new/changed/unchanged/removed/missing`。
- 不依赖文件系统和网络。

### `src/translate`

- `TranslationProvider` 隔离 LLM/MT。
- `TerminologyService` 应用术语表。
- `ProtectionService` 保护变量、HTML、代码和命令。
- `TranslationMemory` 复用旧翻译。

### `src/build`

- JSON → JS module。
- 生成注册模块和 manifest。
- 不执行安装。

### `src/install`

- `PatchPlanner`：只生成补丁计划。
- `BackupService`：复制原文件。
- `PatchApplier`：执行计划。
- `RollbackService`：还原。

### `src/inject`

- `CdpClient`：连接调试端口。
- `TargetResolver`：找 Devin webapp target/frame。
- `LocaleInjector`：注册资源和切换语言。

### `src/runtime`

- `register-locale`：向 Devin i18next 注册 zh-CN（已由 `src/build` 的 `gu` 注册表补丁实现，无需独立模块）。
- `missing-collector`：已实现于 `dom-fallback.js`（写入 `localStorage['devin-zh-missing']`）。
- `dom-fallback`（已实现）：MutationObserver + `resources/dom-fallback.json` 词典，作为模块副作用追加进 `devin-zh-translation.js` 随 zh-CN 加载自动运行。

### `src/nls`（已实现）

- `findNlsCaches`：定位 `%APPDATA%/Devin/clp/*/<hash>/nls.messages.json` 生效缓存。
- `scanNlsFile`：统计数组中仍为英文的条目。
- `applyNlsTranslations`：按 en→zh 词典原地替换英文条目；保持数组长度/下标；校验 `{n}` 占位符与 `&&` 助记符；首次写入前备份到 `clp/.devin-zh-backup/`；幂等可重放（Devin 升级重建缓存后重跑即可）。
- CLI：`nls-scan` / `nls-apply [--file] [--yes]` / `nls-restore [--yes]`；翻译词典由 `scripts/merge-nls-shards.mjs` 合并 `work/out/nls/shard-*.json` 产出 `work/nls-translations.json`。

### `src/verify`

- `ResourceValidator`：资源完整性。
- `InstallValidator`：文件和状态检查。
- `ManualChecklist`：输出人工验收步骤。

## 3. 关键文件格式

### `resources/glossary.yml`

```yaml
terms:
  Session: 会话
  Workspace: 工作区
  Repository: 代码仓库
  Agent: 智能体
```

### `resources/overrides.yml`

```yaml
zh-CN:
  translation:
    some.key: 人工确认翻译
  review:
    another.key: 人工确认翻译
```

### `resources/translation-memory.json`

```json
{
  "version": 1,
  "entries": {}
}
```

### `dist/<version>/manifest.json`

```json
{
  "devinVersion": "unknown",
  "locale": "zh-CN",
  "namespaces": ["translation", "review"],
  "files": [],
  "generatedAt": "",
  "sourceHash": "",
  "bundleHash": ""
}
```

## 4. 保护规则

不得被翻译器改写：

- `{{name}}`、`{{count}}` 等插值变量。
- `<code>`、`<strong>`、`<a>` 等 HTML/组件占位。
- `Ctrl+Shift+P`、命令 ID、CLI 命令。
- URL、文件路径、正则表达式。
- `Devin`、`GitHub`、`MCP`、`ACU`、模型名。
- `_one`、`_other` 等复数 key 后缀。

## 5. 运行时注册设计

注册模块职责：

1. 初始化 Devin i18next。
2. 注册 `zh-CN` translation/review 资源。
3. 把 `devin-language` 设置为 `zh-CN`。

约束：

- 幂等：重复加载不报错。
- 不绑定 hash 文件名。
- 不覆盖官方 `en/ja/de/es/pt`。
- 失败时保持英文，不阻断 Devin 启动。

## 6. DOM fallback 白名单

允许处理：

- `button`
- `label`
- `[role="menuitem"]`
- `[aria-label]`
- `[title]`
- `[placeholder]`
- 弹窗标题、空状态、Toast

跳过：

- `code`、`pre`、Monaco editor
- terminal/xterm
- `input`、`textarea`、`[contenteditable]`
- markdown 正文、聊天正文、日志正文
- URL、路径、命令块

## 7. 版本兼容策略

每个版本生成：

```text
resources/versions/<devin-version>/
├── en.translation.json
├── en.review.json
├── zh-CN.translation.json
├── zh-CN.review.json
└── manifest.json
```

更新流程：

1. `detect` 发现版本变化。
2. `extract` 重新导出英文。
3. `diff` 生成新增/变化 key。
4. 翻译记忆复用旧结果。
5. 只翻译增量。
6. `build` + `install` 重新适配。
