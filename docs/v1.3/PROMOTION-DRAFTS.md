# 三个项目的中英文推广稿（T52，待审核）

仅供内部审核，不发布文章、不提交名录、不创建 Release，不声称已正式发布、获得收录、拥有用户或获得合作。三个项目均为开发候选。不得把参考报价写成实时报价，不使用平台徽章暗示背书。

## 价格数据库 · AI Subscription Price Index

**中文简介：** 一个用稳定商品 ID、整数分和观测日期描述 AI 订阅参考报价的项目。可核对同款记录，不把未知库存当作有货，不把一次观测当作趋势。

**English summary:** A development-stage index of observed AI subscription quotes, with stable offer IDs, integer minor units, and explicit observation dates. Unknown stock stays unknown, and one observation is not a trend.

**中文技术稿｜为什么同价商品不能合并**：两个报价相同的月卡，可能适用于不同地区或开通资格。我们先给每种商品分配稳定 ID，再用版本化 JSON Schema 校验币种、价格、时间和详情路径。下载商城 `/ai-catalog.json` 后，先运行仓库的 `python validate.py`，再按 ID 连到 `/ai/data/history/prices.json`。只有同款、同条款并有多次独立观测，才讨论变化；没有当前成交证据时，明确标为参考。

**English article draft | Why two equal prices can be different offers:** Equal numbers can describe different regions, eligibility rules, or fulfillment channels. The index joins quotes by stable ID and validates their currency, minor-unit amount, dates, and detail paths against a versioned schema. Start with the storefront catalog, run the documented validator, then join the history export by ID. Treat changes as observations under matching terms, not as live offers.

## 成本计算器 · AI Subscription Calculator

**中文简介：** 可独立运行和嵌入的浏览器计算器，用同币种、同价格口径对比多个套餐；API 用量估算独立标注来源和限制。

**English summary:** A standalone, embeddable browser calculator for comparing subscription costs on the same currency and pricing basis. API usage estimates have a separate basis and source notes.

**中文技术稿｜比较季费前，先把费用放在同一口径**：月卡标价与含手续费价格不能直接排序。用仓库的示例输入 20 美元月价加 2 美元月费，对比 25 美元月价，3 个月分别为 66 和 75 美元，差 9 美元。这些只是计算示例，不是供应商报价。运行 `node scripts/build.mjs` 可生成静态演示，使用界面的复制按钮获得 iframe。分享链接把所选参数放在 URL 片段，分享前需检查内容；不填账号或密钥。

**English article draft | Compare the fee basis before comparing quarterly costs:** Add recurring fees before applying the same number of months to each amount. The documented worked example compares 20 plus 2 USD per month with 25 USD per month: 66 versus 75 USD over three months, a 9 USD difference. These are inputs, not vendor prices. Build the static demo and copy its iframe snippet. Review any shared URL fragment before sending it; never enter credentials.

## 只读 MCP · AI Subscription MCP

**中文简介：** 本地 stdio 服务，提供价格查询、套餐比较、历史、成本、指南和诊断六项只读工具。不下单、不读账号，不提供公开 HTTP。

**English summary:** A local stdio MCP server exposing six read-only tools for quotes, comparisons, history, cost estimates, guides, and troubleshooting. It does not place orders, access accounts, or offer a public HTTP endpoint.

**中文技术稿｜让代理先核对证据，再回答价格**：安装并构建服务，按仓库文档将客户端指向 `dist/index.js`。调用 `get_subscription_prices` 时先限制筛选条件，再读取实际来源、观测时间与库存证据。默认走固定本地快照；显式启用的固定公开来源不可用时，回退也不更新原观测日期。遇到付款问题，只返回公开排查步骤，不索取订单号或登录信息。

**English article draft | Ask an agent for evidence before asking for a price:** Build the server and configure a supported client to launch the documented stdio entry point. Call `get_subscription_prices` with bounded filters and inspect the source, timestamp, and stock evidence before citing a quote. The local snapshot is the default. An opt-in refresh never makes its fallback observation look newer. Troubleshooting returns public instructions, not account-specific results.

## 六类渠道投放文案（每项先按实际发布状态复审）

| 渠道          | 价格数据库 · 中文 / English                                                                                     | 计算器 · 中文 / English                                                                       | MCP · 中文 / English                                                                                                               |
| ------------- | --------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| GitHub        | 用稳定 ID 核对观测报价；先读 Schema 与校验步骤。 / Validate and join reference quotes by stable ID.             | 构建静态计算器，复现含费季费示例。 / Build the static calculator and run the fee example.     | 本地安装、配置 stdio，再列出六项工具。 / Install locally, configure stdio, and list the six tools.                                 |
| DEV Community | 同价不等于同款：如何避免错误合并。 / Same price, different offers: avoid bad joins.                             | 不依赖后端的订阅成本组件。 / Build a browser-only subscription cost widget.                   | 报价回退如何保留原始时间。 / Preserve original evidence through MCP fallback.                                                      |
| 掘金          | 用 JSON Schema 验证整数分、未知库存与观测时间。 / Validate minor units, unknown stock, and observed timestamps. | 怎样把计算器嵌入页面且不上传输入。 / Embed a calculator without uploading inputs.             | 如何限制 MCP 查询的参数和价格区间。 / Bound MCP query inputs and price ranges.                                                     |
| CSDN          | 从参考报价到同款历史的逐步操作。 / A step-by-step guide to joining quote history.                               | 从本地静态构建到 iframe，含示例。 / From local static build to iframe, with a worked example. | 本地客户端安装与常见错误排查。 / Local client setup and common errors.                                                             |
| MCP 工具目录  | MCP 的价格数据上游，不是独立 MCP 服务。 / Upstream data for the MCP server, not a separate MCP service.         | 可链接的浏览器演示，不作为 MCP 服务上架。 / Browser demo, not an MCP listing.                 | 六项只读工具、stdio、本地快照；不支持 HTTP。 / Six read-only tools, stdio, local snapshot; no HTTP.                                |
| AI 工具导航   | 先查参考价来源和日期，再比较条款。 / Check the source and date before comparing terms.                          | 用同币种比较多个套餐并估算周期费用。 / Compare multiple same-currency plans over time.        | 在兼容客户端查近期观测与诊断资料，不执行交易。 / Read observed prices and troubleshooting in a compatible client; no transactions. |

核对入口：商城项目中心 `/ai/opensource`、价格数据 `/ai/data`、计算器 `/ai/embed/calculator`。MCP 目录材料见开发仓 `docs/directory.md`。以上为候选中的路径，未经授权不以正式上线链接宣传。
