# T47：AI 服务状态快照

从主站工作树根目录运行（Node.js ≥22.22.3）：

```sh
node --use-env-proxy scripts/probe-ai-status.ts
npm run build
```

探针只对代码中列出的五个官方 HTTPS JSON 地址各执行一次 GET，不接受 URL 或其他参数，不跟随重定向，每个请求含响应体最多 6 秒、解码体不超过 768 KiB。只写入 `node_modules/.cache/ai-service-status.v1.json`，不保存原始响应或凭据。探针即使曾有成功结果，也不会拿旧数据冒充本轮成功；可用源与失败源分别显示。日志的 `verified HTTP` 指该响应通过结构检查，不代表产品健康。使用标准的 Node 环境代理选项；不要关闭 TLS 校验、反复重试或用非官方代理绕过源站限制。

| 服务    | 来源和使用口径                                                                                                                           |
| ------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| ChatGPT | OpenAI Status 的 Conversations 和 ChatGPT Login 组件；事件优先按组件识别，缺少组件归属时只显示官方标题明确提及 ChatGPT 的事件。          |
| Codex   | OpenAI Status 的 Codex on Web、Codex API、CLI、VS Code extension；缺少事件组件归属时只显示官方标题明确提及 Codex 的事件。                |
| Gemini  | Google Workspace Status Dashboard 的公开产品表与事件流，以 Gemini 的产品 ID 筛选；没有开放事件显示“官方未报告当前故障”，不宣称服务正常。 |
| Claude  | Claude Status 的 `claude.ai` 组件与摘要事件；不覆盖 Claude API 或 Claude Code，不归属缺少组件标记的事件。                                |

`/ai/status` 是静态页面。普通构建不访问上述来源；快照缺失、损坏或观测已经超过 1 小时就显示未知。查看已发布页面时，浏览器也会在有效期结束后将状态和事件显示为未知，不发任何探针请求；无 JavaScript 时保留观察时间及正式有效期，供读者辨别静态快照。更新公开快照需要重新运行探针并重新构建、发布；没有新增定时任务、外部监控服务、部署流程或追踪脚本。实时情况以官方状态页为准。
