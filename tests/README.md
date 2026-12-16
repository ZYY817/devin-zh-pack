# tests

自动化测试基于 Node 内置 `node:test`（Node 20+，无额外依赖），在临时目录中构造假的
Devin host 环境，不触碰真实 Devin 安装。

运行：

```
npm test
# 或
node --test
```

已覆盖：

- 安装 dry-run 不落盘
- 安装：备份原始 host chunk、复制资源、写入含 backupSha256 的回滚清单
- 还原：完整恢复原始字节并清理资源与清单
- **备份丢失 / 备份损坏时还原中止**——不删资源、不删清单、不碰补丁文件
- 旧版清单（无 backupSha256）兼容还原
- 重复安装幂等：备份不被补丁内容污染
- host 已是补丁版但备份丢失 / 备份被污染时安装中止
- host chunk 与构建不一致时拒绝安装
- NLS：占位符不一致跳过、`&&` 助记符保护、幂等、备份首次写入后不被覆盖
- host chunk 补丁：注入位置、幂等、loader 名动态发现、缺模板时报错

尚未覆盖（待补）：

- DOM 兜底运行时的浏览器行为（需要 jsdom / playwright 环境）
- Devin 升级后跨版本兼容的端到端重放
- 翻译 provider 链路的集成测试
