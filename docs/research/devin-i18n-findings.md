# Devin i18n 调研记录

日期：2026-12-03

## 已核对事实

### Devin Web UI 入口

```text
D:\Devin\resources\app\out\vs\workbench\devin-webapp-host\index.js
```

该文件导入并导出 `mountDevinApp`、`installDevinHost`、`mountDevinSessionPane` 等入口，说明 Agent 界面由 `devin-webapp-host` React 应用承载。

### 官方已有多语言机制

宿主 chunk：

```text
D:\Devin\resources\app\out\vs\workbench\devin-webapp-host\assets\chunk-entry-host-editor-mode-menu-2k2EH-7U.js
```

其中包含 `en`、`ja`、`pt`、`es`、`de` 语言表，并使用 `i18next` 的 `translation`、`review` 两个 namespace。

### 官方语言资源文件

```text
chunk-ja-CwO_81Xl.js
chunk-ja-DOtLkoI4.js
chunk-de-CblX16-9.js
chunk-de-BUg0hgnd.js
chunk-es-zOgo1bxO.js
chunk-es-B81boUmt.js
chunk-pt-DJuUEZfg.js
chunk-pt-Dvzt506N.js
```

每种语言大致分为较大的 `translation` 资源包和较小的 `review` 资源包。

### 语言选择存储位置

代码中可搜索到 `devin-language`，语言值来自 `localStorage.getItem('devin-language')`，默认 `en`。

验证命令：

```js
localStorage.setItem('devin-language', 'ja');
location.reload();
```

恢复：

```js
localStorage.setItem('devin-language', 'en');
location.reload();
```

### 中文资源缺失

当前 `devin-webapp-host/assets` 未发现 `zh`、`zh-CN`、`zh-Hans` 相关语言 chunk。

## 推测

- Devin Settings 中可能已有 Display language 设置，因为英文资源中包含 `displayLanguage` key。
- 如果能注册 `zh-CN` 并写入 `devin-language`，大概率可复用原生语言切换链路。
- 体积较大的 locale chunk 应是主界面 `translation`，较小 chunk 应是 `review`。

## 未知

- `zh-CN` 是否为后端期望的 locale 值；也可能需要使用 `zh`。
- 当前版本宿主模块的内部导出符号是否会随版本变化。
- Devin 是否对本地安装文件做完整性校验。
- 远程调试端口是否被允许或稳定可用。

## 下一步验证

1. 用 `devin-language=ja` 验证原生语言切换是否覆盖 Agent UI。
2. 用 CDP 或静态解析提取 `en.translation` / `en.review`。
3. 生成小规模中文资源做 POC。
4. 比较“注册 zh-CN”和“接管 ja”两条路线的稳定性。
