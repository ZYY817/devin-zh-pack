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
- **约束**：优先运行时/静态沙箱提取；不读取用户会话；旧版固定 `cl/sl`、`ou/au` 作为 fallback，新版从语言注册表赋值链动态发现资源 builder；注册表被补丁为 zh-CN 在前时仍能定位原始 English builder
- **验证**：`node src/cli/index.mjs extract` 或 `sync` 后生成 `en.translation.json` 与 `en.review.json`
- **状态**：已核对——当前 1.149.1 standalone chunk 提取 translation 42,213 条、review 1,707 条，2026-12-23

## 版本差异与资源同步

- **位置**：`src/diff/`；`src/cli/index.mjs` 的 `sync` 命令
- **关系**：输入新旧英文资源和已有中文资源；保留英文未变条目的旧译文，只翻译新增或英文已变化条目；`src/resources/baseline.mjs` 会在新版本目录还没有译文时自动复用最新旧版本资源作为基线
- **约束**：`sync` 重写当前版本资源前必须先在内存中读取旧资源；人工 overrides 最后应用；旧 bundle 独有的 key 会合并回 zh-CN 作为兼容超集；英文 passthrough 不会被当作可复用译文，避免一次 provider 故障永久污染后续增量同步
- **验证**：`node src/cli/index.mjs sync --provider auto` 后 `verify` 的 key/占位符/标签错误为 0
- **状态**：已核对——2026-12-23

## 翻译与记忆

- **位置**：`src/translate/`；锚点：`TranslationProvider`、`protectText`
- **关系**：读取 glossary、overrides、translation memory；输出 zh-CN JSON
- **约束**：保护 `{{变量}}`、`{0}` 位置占位符、HTML、代码、命令、URL、快捷键和多行分隔符；glossary 术语也会作为 opaque token 参与机翻，避免产品名被意译/音译；与英文原文完全相同的 provider 结果不写入翻译记忆，避免记忆污染；机翻结果会去除零宽控制字符，翻译记忆读取/保存时也会二次清理
- **验证**：占位符保持率 100%；术语一致；`google-free` 批量翻译按换行拆分失败时回退逐条翻译；默认 `auto` provider 优先使用 google-clients5，失败后依次回退 google-free / MyMemory；`repair-untranslated` 可修复历史翻译记忆污染
- **状态**：已核对——2026-12-23

## 构建产物

- **位置**：`src/build/`；锚点：`buildPackage`、`patchHostChunkSource`
- **关系**：读取中文 JSON；生成注册补丁和两个资源 JS；交给 `install`
- **约束**：构建产物可重复生成；不直接写 Devin 目录；同时兼容旧版 `gu=[` 注册表和新版 lazy registry（以 English 语言项为锚点）；当前 host 已打补丁时构建自动改用 rollback 中的 pristine backup；除注册 zh-CN 和默认语言兜底外，还会把 pseudo locale code 从 `xxx` 改为 `zh-CN`，利用 Devin 原生“本地语言不上传/优先于服务器”的分支避免服务器枚举拒绝自定义中文
- **验证**：`node src/cli/index.mjs build`；`node --check dist/<版本>/host-chunk.patched.js`
- **状态**：已核对——2026-12-23
