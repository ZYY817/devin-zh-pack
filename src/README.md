# src

未来实现目录。当前只保留模块边界，不写运行时代码。

- `cli/`：命令行入口和参数解析。
- `detect/`：Devin 安装与版本检测。
- `extract/`：英文资源提取。
- `diff/`：版本与翻译差异计算。
- `translate/`：术语、保护、翻译记忆、翻译 provider。
- `build/`：生成 Devin 可加载的语言包。
- `install/`：本地补丁、备份、还原。
- `inject/`：CDP 免修改注入。
- `runtime/`：注册、缺失收集、DOM fallback。
- `verify/`：资源和安装验证。
