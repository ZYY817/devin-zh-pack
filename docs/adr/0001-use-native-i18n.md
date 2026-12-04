# ADR-0001：使用 Devin 原生 i18next 做中文化

日期：2026-12-03

## 背景

新版 Devin Desktop 的 Agent/Web 界面没有中文，但安装包中已经存在 `i18next` 国际化机制和 `en/ja/de/es/pt` 语言资源。

候选方案：补 `zh-CN` 资源包；DOM MutationObserver 实时替换；OCR 屏幕覆盖；直接替换压缩 JS 字符串。

## 决策

选择补 `zh-CN` i18next 资源包。DOM fallback 只用于补充少数未国际化的硬编码文案。

## 理由

- 覆盖 `translation` 和 `review` 两套资源，完整性最高。
- i18next 原生处理插值、复数、组件占位。
- 不需要运行时 OCR 或翻译 API，性能和隐私更好。
- 英文 key 通常比 DOM class/hash 更稳定。
- 官方若以后补中文，非官方包可以平滑退出。

## 风险

- 需要提取英文资源并处理版本变化。
- 需要找到稳定的注册方式；若失败，先用 `ja` 接管模式 POC。
- 本地补丁可能被更新覆盖，必须自动重放并可还原。

## 重新评估条件

若未来版本移除 i18next 或禁止本地资源注册，则重新评估 CDP 注入和 DOM fallback 是否升为主方案。
