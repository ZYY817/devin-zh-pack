# 运行时与兜底地图

## zh-CN 注册模块

- **位置**：已由 `src/build` 生成——`gu` 注册表条目注入 host chunk，`dist/<version>/devin-zh-*.js`
- **锚点**：`fu(`、`__vite__mapDeps`、`devin-language`
- **关系**：补丁进入 Devin 安装目录；由 Devin 自身 i18next 加载
- **约束**：幂等；失败保持英文；不覆盖官方语言
- **验证**：`node src/cli/index.mjs verify`；界面语言列表出现「简体中文」
- **状态**：已核对——补丁已安装并在界面渲染中文，2026-12-03

## DOM fallback + 缺失文案收集

- **位置**：`src/runtime/dom-fallback.js`（运行时代码模板）+ `resources/dom-fallback.json`（词典）
- **锚点**：`MutationObserver`、`devin-zh-missing`（localStorage 收集键）、`__DOM_DICT__`（构建期占位符）
- **加载方式**：由 `src/build` 的 `emitTranslationChunk` 将运行时代码作为模块副作用追加到 `devin-zh-translation.js`，i18next 加载 zh-CN 资源时自动执行，无需额外注入
- **词典来源**：`resources/dom-fallback.json` 的 `entries`（en → zh 精确匹配）；当前 25 条（自动化模板标题等），可持续补充
- **行为**：
  - `MutationObserver` 监听 `childList`/`characterData`，TreeWalker 遍历文本节点
  - 词典精确命中 → 原位替换文本节点
  - 未命中的疑似 UI 文本（UI_TAGS 内的 ≤120 字符英文）→ 收集进 `localStorage['devin-zh-missing']`（上限 800 条）
- **约束**：
  - 跳过 SCRIPT/STYLE/CODE/PRE/TEXTAREA/INPUT/KBD/SAMP、contentEditable、`translate="no"`、`data-no-translate`
  - 跳过内容容器：`markdown|prose|editor|terminal|chat|message|monaco|xterm|code|diff|log|transcript|comment-body`（class/id 正则）
  - 只处理含拉丁字母且不含 CJK 的 ≥2 字符文本，避免误伤用户内容与代码
  - 不记录用户正文、密钥、路径和会话内容（靠上面的容器跳过 + 长度上限兜底）
- **导出缺失**：Devin DevTools Console 执行 `copy(localStorage.getItem('devin-zh-missing'))`，把 JSON 交给维护者回灌词典
- **验证**：自动化页模板卡片标题显示中文；聊天正文/代码/终端不受影响；`localStorage['devin-zh-missing']` 累积未翻文本
- **状态**：已核对——代码已构建进 `devin-zh-translation.js` 并安装，实际渲染效果待用户确认，2026-12-03
