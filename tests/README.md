# tests

自动化测试尚未实现，目前通过 `node src/cli/index.mjs verify` 校验资源完整性。

计划覆盖：

- 资源树 diff
- 占位符 / HTML 标签保护
- 复数 key 处理
- 补丁计划 dry-run
- 还原 manifest
- DOM 兜底白名单
