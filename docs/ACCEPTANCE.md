# 验收清单

## M1 POC 验收

### 前置验证

1. 打开 Devin。
2. `Ctrl+Shift+P` → `Developer: Toggle Developer Tools`。
3. Console 执行：

   ```js
   localStorage.setItem('devin-language', 'ja');
   location.reload();
   ```

4. 观察 Agent UI 是否变日语。
5. 恢复：

   ```js
   localStorage.setItem('devin-language', 'en');
   location.reload();
   ```

### 中文 POC 验收

- Sessions 侧边栏显示中文。
- `New session` 显示 `新建会话`。
- `Settings` 显示 `设置`。
- 会话状态显示中文。
- 按钮、弹窗、右键菜单显示中文。
- `{{count}}`、`{{name}}` 等变量正常替换。
- `<strong>`、`<code>` 等格式不破坏。
- 代码、路径、终端和聊天正文不被翻译。

## M2 安装验收

- `devin-zh install --dry-run` 能输出补丁计划。
- 正式 install 前生成备份目录。
- 重启后 Devin 默认为简体中文。
- `devin-zh restore` 后恢复英文。

## M3 全量覆盖验收（2026-12-03 状态）

三层翻译面：

1. **webapp i18next 层**（33,914+1,450 条）：覆盖率 97.5%/98.6%，剩余为产品名/缩写/示例值/占位符；83 条人工 overrides 已修复漏翻与误译簇。
2. **NLS 外壳层**（27,547 条数组）：`nls-apply` 已写入 clp 缓存，英文残留 203 条（键名/产品名/枚举值，合法保留）；菜单栏、设置描述、编辑器、终端、对话框应中文化。
3. **DOM 兜底层**：`dom-fallback.json` ~130 条覆盖硬编码设置项与服务端下发文本；未命中串收集至 `localStorage['devin-zh-missing']` 回灌。

人工验证：

- 完全重启 Devin（NLS 缓存启动时读入内存）。
- 顶部菜单栏（文件/编辑/转到/帮助）、右键菜单、命令面板、设置页、对话框 → 中文。
- Agent 侧边栏、会话列表、自动化页卡片标题 → 中文。
- 代码、终端输出、聊天正文、用户配置（Exec(...)）、组织名 → 保持原文。

已知边界：

- 服务端下发的长描述文本需经 missing 收集后回灌词典。
- Devin 升级后重跑 `update --yes`（一条命令 = 检测版本 → build → install → nls-apply，幂等、先备份）。
- `restore --yes` 还原 webapp 补丁；`nls-restore --yes` 还原 NLS 缓存。

## M4 质量与性能加固（2026-12-03 完成）

- 运行时 v4：迭代遍历、子树早退、`WeakMap` 祖先缓存、charcode 预过滤、rAF 批处理、2000-mutation 防洪、`requestIdleCallback` 首遍、missing 写盘 2s 防抖、pattern 规则（动态串如 `5 sessions`→`5 个会话`）、`devin-zh-perf` flag 计数器。
- **修复致命回归**：v3 注释里的 `__DOM_DICT__` 字样导致 `String.replace` 把词典 JSON 注入注释而非 `var CFG` → `ReferenceError` → 整个 DOM 兜底自 v3 起静默失效。已改 `replaceAll` + 构建断言防回归。
- **修复 React 文本节点复用 bug**：`handled` WeakSet 永久标记已处理节点，React 通过 characterData 复用节点换文案后不再翻译；v4 移除该缓存，靠 CJK 预过滤天然去重（桩测试验证 `Enabled`→`已启用`、复用后 `Disabled`→`已禁用`）。
- 修复 `CONTENT_RE` 的 `log` 误伤 `dialog` 类名 bug（通知分组漏翻根因）。
- 术语一致性巡检：`scripts/audit-consistency.mjs` 跨 i18n/NLS/DOM 三语料库统一 66+ 处漂移（Back=返回 等）。
- 深度误译二审：长句截断/zh 内嵌英文扫描，0 真误译（6 条可疑均为合法引用英文 UI 名）。
- 词典分 `entries`（替换）/`annotate`（注释模式 `/code（编码）`）/`patterns`（正则规则）/`pending`（待翻译收集），`collect-missing --file` 闭环回灌。
- **词典自动派生（去硬编码）**：构建时从 i18n 语料自动派生 ~25,300 条 en→zh 对合并进 DOM 词典（`entries` 人工条目优先），DOM 文本先做空白归一化再匹配——任何已翻译过的字符串在任何渲染路径下都自动命中，无需手工维护词典。

## 暂不验收

- AI 对话正文翻译。
- OCR 覆盖翻译。
- 用户输入内容翻译。
