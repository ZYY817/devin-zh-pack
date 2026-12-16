# 核心流水线地图

## 目标检测

- **别名**：detect、doctor 前置步骤
- **位置**：`src/detect/`；锚点：`detectDevin`、`inspectTarget`
- **关系**：给 `extract`、`build`、`install` 提供目标版本、host chunk 和资产目录
- **约束**：只读；Windows 下动态扫描已挂载盘符的 `<盘符>:/Devin`，同时检查标准 Programs 目录；找不到文件时明确报错
- **验证**：`node src/cli/index.mjs doctor`
- **状态**：已核对——支持 F:/Devin 与 standalone chunk，2026-12-16

## 英文资源提取

- **位置**：`src/extract/`；锚点：`extractEnglish`、`discoverLazyResourceBuilders`
- **关系**：依赖 `detect`；输出给 `sync`、`diff` 和 `translate`
- **约束**：优先运行时/静态沙箱提取；不读取用户会话；旧版固定 `cl/sl`、`ou/au` 作为 fallback，新版从语言注册表赋值链动态发现资源 builder
- **验证**：`node src/cli/index.mjs extract` 或 `sync` 后生成 `en.translation.json` 与 `en.review.json`
- **状态**：已核对——当前 standalone chunk 提取 translation 38,723 条、review 1,660 条，2026-12-16

## 版本差异与资源同步

- **位置**：`src/diff/`；`src/cli/index.mjs` 的 `sync` 命令
- **关系**：输入新旧英文资源和已有中文资源；保留英文未变条目的旧译文，只翻译新增或英文已变化条目
- **约束**：`sync` 重写当前版本资源前必须先在内存中读取旧资源；人工 overrides 最后应用；旧 bundle 独有的 key 会合并回 zh-CN 作为兼容超集；英文 passthrough 不会被当作可复用译文，避免一次 provider 故障永久污染后续增量同步
- **验证**：`node src/cli/index.mjs sync --provider auto` 后 `verify` 的 key/占位符/标签错误为 0
- **状态**：已核对——2026-12-16

## 翻译与记忆

- **位置**：`src/translate/`；锚点：`TranslationProvider`、`protectText`
- **关系**：读取 glossary、overrides、translation memory；输出 zh-CN JSON
- **约束**：保护 `{{变量}}`、`{0}` 位置占位符、HTML、代码、命令、URL、快捷键和多行分隔符；glossary 术语也会作为 opaque token 参与机翻，避免产品名被意译/音译；与英文原文完全相同的 provider 结果不写入翻译记忆，避免记忆污染
- **验证**：占位符保持率 100%；术语一致；`google-free` 批量翻译按换行拆分失败时回退逐条翻译；默认 `auto` provider 会在 google-free 失败后回退 MyMemory；`repair-untranslated` 可修复历史翻译记忆污染
- **状态**：已核对——2026-12-16

## 构建产物

- **位置**：`src/build/`；锚点：`buildPackage`、`patchHostChunkSource`
- **关系**：读取中文 JSON；生成注册补丁和两个资源 JS；交给 `install`
- **约束**：构建产物可重复生成；不直接写 Devin 目录；同时兼容旧版 `gu=[` 注册表和新版 lazy registry（以 English 语言项为锚点）
- **验证**：`node src/cli/index.mjs build`；`node --check dist/<版本>/host-chunk.patched.js`
- **状态**：已核对——2026-12-16
