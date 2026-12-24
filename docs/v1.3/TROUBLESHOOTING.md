# T36 / T37：AI 订阅故障诊断

`/ai/troubleshoot` 按十类症状组织排查步骤。分类跳转和问题展开均使用原生 HTML；诊断没有表单、账号或日志读取、脚本请求、存储、支付、退款操作或实时状态判断。涉及第三方交易，先找原购买渠道；官方渠道的处理步骤不能套用到第三方订单。

## 规则接口：供 T39 固定版本复用

`src/data/catalog/troubleshooting.ts` 不依赖 Astro 或商城目录。`troubleshootingRules` 中的 `id` 是稳定的英文规则标识，对应 `/ai/troubleshoot#rule-{id}`，不要因中文文案修改而变更。`category` 对应 `troubleshootingCategories`；`symptom`、`appliesTo`、`possibleCause`、`steps` 是用户可读提示，不表示已查实原因。用 `troubleshootingSources` 解析 `sources` 和 `escalation.source`，用 `troubleshootingGuides` 解析 `guide`。`escalation.instruction` 描述用户下一步或转交对象。`troubleshootingReviewedOn` 是公开资料核对日期，不是账号状态、订单确认或实时服务观测时间。

T39 后续在明确授权后，可按主站提交 SHA 固定这份公开数据，按白名单投影上述字段。不依赖这个网页发起网络请求，也不生成确认到账、退款成功、运行状态等断言。本任务不新增公开 JSON 端点或修改 MCP 仓库。

## 内容维护

更新时阅读具体规则引用的官方正文并核对适用渠道，再更新对应规则和核对日期。退款、账号与商店身份、续费，以及 Codex 的个人额度、工作区限额和 API 账单是不同边界；不要把相邻平台或套餐的结论直接套用。只引导用户在已知官方入口或原购买渠道处理，不索取凭据、完整卡号或原始日志，不提供绕过地区、支付或安全限制的方法。

## 主站集成

本切片使用 `AiLayout` 的默认 `noindex,follow`，不改共享导航、索引计划、社交卡片或 SEO 门禁。父任务可把 `/ai/troubleshoot` 接到商店工具区或指南入口。若决定正式索引，需同步页面 `index`、索引计划及 SEO 预期；预览继续保持不索引。现有 `shopOpenGraph` 会为该路由使用商城通用图。
