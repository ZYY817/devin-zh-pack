# 核心流水线地图

## 目标检测

- **别名**：detect、doctor 前置步骤
- **位置**：计划 `src/detect/`；锚点：`detectTarget`（尚未实现）
- **关系**：给 `extract`、`install`、`inject` 提供 `TargetManifest`
- **约束**：只读；找不到文件时输出 `unknown`，不得猜路径
- **验证**：`devin-zh detect --json`
- **状态**：推测——设计，未实现，2026-12-03

## 英文资源提取

- **位置**：计划 `src/extract/`；锚点：`extractEnglishResources`
- **关系**：依赖 `detect`；输出给 `diff` 和 `translate`
- **约束**：优先运行时提取；静态解析是 fallback；不读取用户会话
- **验证**：生成 `en.translation.json` 与 `en.review.json`
- **状态**：推测——设计，未实现，2026-12-03

## 版本差异

- **位置**：计划 `src/diff/`；锚点：`diffResourceBundles`
- **关系**：输入新旧英文资源和已有中文资源；输出增量翻译任务
- **约束**：纯函数；不得依赖网络或文件系统
- **验证**：样例资源单测
- **状态**：推测——设计，未实现，2026-12-03

## 翻译与记忆

- **位置**：计划 `src/translate/`；锚点：`TranslationProvider`
- **关系**：读取 glossary、overrides、translation memory；输出 zh-CN JSON
- **约束**：保护 `{{变量}}`、HTML、代码、命令和术语
- **验证**：占位符保持率 100%；术语一致
- **状态**：推测——设计，未实现，2026-12-03

## 构建产物

- **位置**：计划 `src/build/`；锚点：`buildLocaleBundle`
- **关系**：读取中文 JSON；生成注册模块和资源 JS；交给 `install`/`inject`
- **约束**：构建产物可重复生成；不直接写 Devin 目录
- **验证**：同一输入生成相同 manifest hash
- **状态**：推测——设计，未实现，2026-12-03
