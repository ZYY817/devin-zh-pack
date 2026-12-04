# Devin 目标系统地图

## Devin Web UI 入口

- **别名**：Devin Agent 界面、会话面板、新版 Devin UI
- **位置**：`D:\Devin\resources\app\out\vs\workbench\devin-webapp-host\index.js`
- **锚点**：`mountDevinApp`、`installDevinHost`、`mountDevinSessionPane`
- **关系**：由 `workbench.desktop.main.js` 加载；导入宿主 chunk；承载 Sessions/Agent 界面
- **约束**：hash chunk 名会随版本变化；不能写死文件名
- **验证**：读取 `index.js`；搜索上述导出函数
- **状态**：已核对——2026-12-03

## i18n 语言注册表

- **位置**：`D:\Devin\resources\app\out\vs\workbench\devin-webapp-host\assets\chunk-entry-host-editor-mode-menu-2k2EH-7U.js`
- **锚点**：`code:\`ja\``、`devin-language`、`i18next`
- **关系**：保存官方语言列表；动态加载 `translation` 与 `review` 资源；暴露内部 i18next 状态
- **约束**：文件是压缩产物；直接编辑风险高；优先新增注册模块或运行时注入
- **验证**：搜索 `devin-language`、`code:\`ja\``、`translation`
- **状态**：已核对——2026-12-03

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
- **关系**：启动时读取；变更后触发 i18next `changeLanguage`
- **约束**：必须写入 Devin 页面自己的 localStorage；清空用户数据可能丢失该设置
- **验证**：DevTools Console 执行 `localStorage.getItem('devin-language')`
- **状态**：已核对——2026-12-03

## 中文资源

- **位置**：`devin-webapp-host/assets/chunk-zh*.js`
- **锚点**：`zh-CN`、`简体中文`
- **关系**：应作为 `translation` 和 `review` namespace 被注册
- **约束**：当前版本不存在；需要生成
- **验证**：搜索 `chunk-zh`、`zh-CN`
- **状态**：已核对缺失——2026-12-03
