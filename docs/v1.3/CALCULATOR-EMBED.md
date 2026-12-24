# 计算器固定版本接入（T34–T35）

构件来自 `DABIN-HUB/ai-subscription-calculator` 的 `3c632d8da76751927dd9265b9634a230373ffc1c`，用 Node.js 26.12.1 运行 `node scripts/build.mjs`。将 `dist/index.html` 保存至 `src/vendor/calculator/index.html`，将 `dist/calculator.css` 和 `dist/assets/*.js` 保存至 `public/ai/embed/calculator/` 的对应位置；在主站以锁定的 Prettier 版本格式化这七个文件，无业务逻辑修改。主站在生成专用 HTML 时补自己的规范 URL、分享元数据和绝对资产路径，不在构建中联网或覆盖原工具。

原版演示可用 `python -m http.server 8080 --bind 127.0.0.1 --directory dist` 独立运行。主站成本工具提供 `/ai/embed/calculator`；复制的 iframe 将保持当前语言和主题。公开分享的估算参数可读但不包含凭据；工具不发送输入数据。

开发构件已在两个独立的本地 HTTP 端口验证 iframe，320 像素下英文、深色、表单和宽度正常。本地响应不证明未来的生产策略。若正式发布后的实际 HTTP 头阻止嵌入，只在专用路径及其 `index.html` 别名核对 `frame-ancestors` 和 `X-Frame-Options`，保持其它页面的策略不变；本次没有修改任何服务端或 CDN 配置。
