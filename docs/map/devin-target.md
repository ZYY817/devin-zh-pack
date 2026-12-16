# Devin 目标系统地图

## Devin Web UI 入口

- **别名**：Devin Agent 界面、会话面板、新版 Devin UI
- **位置**：`<Devin安装目录>/resources/app/out/vs/workbench/devin-webapp-host/index.js`
- **当前机器**：`F:/Devin`（检测器会在 Windows 已挂载盘符下动态查找 `*/Devin`，并检查标准 Programs 目录）
- **锚点**：`mountDevinApp`、`installDevinHost`、`mountDevinSessionPane`
- **关系**：由 `workbench.desktop.main.js` 加载；经 `chunk-entry-host-index-*.js` 引入实际宿主代码；承载 Sessions/Agent 界面
- **约束**：hash chunk 名会随版本变化；不能写死文件名或盘符
- **验证**：读取 `index.js`；搜索上述导出函数和 `chunk-entry-host-standalone-*.js` 引用
- **状态**：已核对——2026-12-16

## i18n 语言注册表

- **位置**：`<Devin安装目录>/resources/app/out/vs/workbench/devin-webapp-host/assets/chunk-entry-host-standalone-*.js`
- **锚点**：`devin-language`、`{code:\`en\`,label:\`English\`}`、`translation:()=>`、`i18next`
- **关系**：保存官方语言列表；动态加载 `translation` 与 `review` 资源；暴露内部 i18next 状态
- **当前结构**：1.141.2 standalone chunk 中注册表由 memoized initializer 延迟赋值，不再是旧版直接 `gu=[...]`；当前 `DwSKhzmG` bundle 观察到 translation/review builder 为 `Jl/ql`、`qu/Ku`（仅作勘察记录，补丁不依赖这些 minified 名称）；更早 bundle 曾出现 `nd=ql,rd=Ku,id=[...]`、`Zu=Hl,Qu=Vu,$u=[...]` 等形态。包版本号不变时 chunk hash 和 minified 名称仍可能变化
- **约束**：文件是压缩产物；补丁必须以 English 语言项或旧版 `gu=[` 为兼容锚点，不能把 minified 变量名写成永久依赖
- **验证**：`node src/cli/index.mjs doctor` 能找到 chunk；`node src/cli/index.mjs build` 能解析 lazy loader 并生成补丁
- **状态**：已核对——2026-12-16

## 官方语言资源

- **位置**：`devin-webapp-host/assets/chunk-{ja,de,es,pt}-*.js`
- **锚点**：`セッション`、`Einstellungen`、`Configuración`、`Sessão`
- **关系**：由语言注册表动态 import；每种语言有主资源包和 review 资源包
- **约束**：文件为生成产物，不应手工翻译；只作为结构参考
- **验证**：按文件名和语言特征搜索
- **状态**：已核对——2026-12-03

## 语言选择存储

- **位置**：Devin Web UI 的 `localStorage`
- **锚点**：`devin-language`
- **关系**：启动时读取；变更后触发 i18next `changeLanguage`；中文补丁会在用户未显式选择语言时把默认兜底改为 zh-CN
- **约束**：必须写入 Devin 页面自己的 localStorage；安装器不直接改用户浏览器数据
- **验证**：DevTools Console 执行 `localStorage.getItem('devin-language')`
- **状态**：已核对——2026-12-03

## 中文资源

- **位置**：`devin-webapp-host/assets/devin-zh-translation.js` 与 `devin-zh-review.js`（安装后生成）
- **锚点**：`zh-CN`、`简体中文`
- **关系**：作为 `translation` 和 `review` namespace 被注册进语言列表
- **约束**：由 `resources/versions/<版本>/` 构建生成，不手工编辑压缩产物
- **验证**：`node --check dist/<版本>/devin-zh-translation.js`；安装后检查文件存在
- **状态**：已核对——2026-12-16
