# V1.3 任务索引

`state.json` 是唯一权威进度台账，包含状态、测试回执、完整提交 SHA 与未解决问题。下表仅列范围与依赖，避免维护两份状态。

| 编号 | 仓库                                                                         | 功能                         | 依赖                                   | 验收                                                                           |
| ---- | ---------------------------------------------------------------------------- | ---------------------------- | -------------------------------------- | ------------------------------------------------------------------------------ |
| T01  | reisun-website                                                               | 四仓远端、本地环境和技术基线 | —                                      | 核对精确默认分支与 SHA、仓库说明、工作树和工具链                               |
| T02  | reisun-website                                                               | 实际商品及数据源审计         | T01                                    | 核对商品分类、价格范围、库存、直达和回退计数；分离旧目录和实际视图             |
| T03  | reisun-website                                                               | 现有 SEO/GEO 审计            | T01                                    | 保存本地构件基线、元数据、链接及现网可复核范围                                 |
| T04  | reisun-website                                                               | 建立 V1.3 统一台账           | T01, T02, T03                          | 六份指定文档齐全；52 个 ID 唯一；依赖可解析且可恢复                            |
| T05  | reisun-website                                                               | 商品稳定标识                 | T02, T04                               | 既有身份和锚点不变；不按价格或名称识别同一商品；重复 ID 拒绝                   |
| T06  | reisun-website                                                               | 核验商品直达链接             | T05                                    | 优先十个精选；核验身份、归属、价格和条件证据；证据不足使用商城入口             |
| T07  | reisun-website                                                               | 独立商品详情                 | T05, T06                               | 仅对证据充分、搜索意图独立的商品提供详情；保留旧锚点                           |
| T08  | reisun-website                                                               | 首页排序                     | T05, T06, T10                          | 按可核实的直达、时效、购买资格和库存，不虚构热销依据                           |
| T09  | reisun-website                                                               | 移动端购买流程               | T05                                    | 购买、比较、目录入口易触达；不遮挡与不误导；静态核心内容可读                   |
| T10  | reisun-website                                                               | 完整库存状态                 | T02, T05                               | 支持四态、未知不等于有货、过期报价独立标示                                     |
| T11  | ai-subscription-price-index                                                  | 统一公开 JSON Schema         | T05, T10                               | 规范身份、产品、地区、周期、期限、价格、时间、库存、来源及版本；区分报价与权益 |
| T12  | ai-subscription-price-index                                                  | 价格校验程序                 | T11                                    | 验证数据约束、来源、时间及身份；未知和过期状态分层处理；检查详情地址           |
| T13  | ai-subscription-price-index                                                  | 快照生成                     | T11, T12                               | 由已核价数据生成确定性快照；拒绝虚假刷新与重复                                 |
| T14  | ai-subscription-price-index                                                  | 价格历史                     | T13                                    | 返回最近、最低、最高与差值；拒绝不同比价条件混串；单记录无趋势                 |
| T15  | reisun-website                                                               | 公开静态数据导出             | T05, T11, T12, T14                     | 两组根端点、数据入口、Schema 和历史；字段白名单；跨仓固定版本                  |
| T16  | ai-subscription-price-index                                                  | 双语数据文档                 | T11, T12, T13, T14                     | 说明安装、格式、来源、局限与更新步骤；链接商城                                 |
| T17  | ai-subscription-price-index                                                  | 数据测试和 CI                | T12, T13, T14                          | 核心有效与异常样本自动验证；仅免费标准工作流                                   |
| T18  | reisun-website                                                               | 索引、机器人和历史 URL       | T03                                    | 正式及预览索引规则、canonical、重复 URL 与软件站回归                           |
| T19  | reisun-website                                                               | 网站机器可读资料             | T15, T18                               | 生成两个 llms 文本；保留软件内容；事实与正式页面一致                           |
| T20  | reisun-website                                                               | 真实 JSON-LD                 | T07, T10, T18                          | 按可见内容选择类型；不宣称未验证评价、授权、折扣或库存                         |
| T21  | reisun-website                                                               | 三个比价平台适配             | T15, T20                               | 分别记录适用性、接入方式与约束；不提交                                         |
| T22  | reisun-website                                                               | 重要页面可引用性             | T02, T18                               | 首段答案、表格、数据来源、核对日期、适用资格、常见问题                         |
| T23  | reisun-website                                                               | 20 个高意向主题              | T22                                    | 逐项映射现有或新入口；官方事实有来源，不制造重复薄页                           |
| T24  | reisun-website                                                               | 内部链接关联                 | T07, T22, T23, T25                     | 首页、专题、详情、历史、指南和工具双向链接；无失效锚点                         |
| T25  | reisun-website                                                               | 档案和价格历史页             | T10, T14                               | 真实历史记录标记状态；无效项目不可立即购买                                     |
| T26  | ai-subscription-calculator                                                   | 提取计算核心                 | T05                                    | 分离现有规则为可复用纯逻辑；无主站运行依赖                                     |
| T27  | ai-subscription-calculator                                                   | 多套餐比较                   | T26                                    | 支持两个及多个套餐；明确比较口径                                               |
| T28  | ai-subscription-calculator                                                   | 时间周期计算                 | T26                                    | 月、季、半年、年；正确精度和周期边界                                           |
| T29  | ai-subscription-calculator                                                   | 地区差异                     | T27, T28                               | 同币种同口径比较或显式提供换算假设                                             |
| T30  | ai-subscription-calculator                                                   | 自定义含费成本               | T28                                    | 允许自定义价格与费用；拒绝无效值                                               |
| T31  | ai-subscription-calculator                                                   | 订阅与 API 成本              | T26, T30                               | 核实公开价格；按输入输出用量分别估算，不换算订阅额度                           |
| T32  | ai-subscription-calculator                                                   | 分享链接                     | T27, T28, T29, T30, T31                | 仅编码可共享的非敏感参数；可恢复计算状态                                       |
| T33  | ai-subscription-calculator                                                   | 图片导出                     | T27, T28                               | 可生成真实结果图片；无外部收费接口                                             |
| T34  | ai-subscription-calculator, reisun-website                                   | 第三方嵌入和主站入口         | T32, T33                               | 独立专用页、iframe、自适应、双语、主题、复制、来源；不削弱全站策略             |
| T35  | ai-subscription-calculator, reisun-website                                   | 独立演示及双语文档           | T27, T28, T29, T30, T31, T32, T33, T34 | 脱离主站运行；主站固定版本集成步骤可复现                                       |
| T36  | reisun-website                                                               | 故障诊断入口                 | T18                                    | 新增静态流程；不上传输入或索取凭据                                             |
| T37  | reisun-website                                                               | 30 条可靠依据的诊断规则      | T36                                    | 覆盖所列各类；包含来源、步骤、适用性、升级渠道和站内指南                       |
| T38  | ai-subscription-mcp                                                          | 官方 SDK 的只读 stdio 服务   | T11                                    | 独立运行和握手；仅声明授权工具                                                 |
| T39  | ai-subscription-mcp                                                          | 六个 MCP 工具                | T14, T15, T26, T37, T38                | 真实工具调用执行价格、比较、历史、计算、指南和诊断                             |
| T40  | ai-subscription-mcp                                                          | 筛选条件                     | T39                                    | 验证产品、套餐、地区、价格和期限                                               |
| T41  | ai-subscription-mcp                                                          | 响应证据                     | T39                                    | 来源、时间、详情、时效、库存、限制如实返回；区分不适用                         |
| T42  | ai-subscription-mcp                                                          | 缓存与本地降级               | T39, T41                               | 有界、可信来源、固定格式及版本；故障不伪造价格                                 |
| T43  | ai-subscription-mcp                                                          | 严格只读能力                 | T38, T39, T42                          | 无交易、账号、Shell、任意文件或 URL 代理                                       |
| T44  | ai-subscription-mcp                                                          | MCP 安装文档                 | T39, T43                               | 验证 stdio 安装、调用和客户端配置，注明实测范围                                |
| T45  | ai-subscription-mcp                                                          | 调用和异常测试               | T39, T40, T41, T42, T43                | 覆盖六工具、无效筛选、缓存、降级和只读约束                                     |
| T46  | ai-subscription-mcp                                                          | 目录收录材料                 | T44, T45                               | 描述、工具示例及元数据齐全；不提交或启用 HTTP                                  |
| T47  | reisun-website                                                               | 服务状态页                   | T18                                    | ChatGPT、Codex、Gemini、Claude 分别标记来源、故障和时间；缺失为未知            |
| T48  | reisun-website                                                               | 开源中心                     | T16, T35, T44, T47                     | 集中链接三个真实仓库、文档、示例及开发状态                                     |
| T49  | ai-subscription-price-index, ai-subscription-calculator, ai-subscription-mcp | 三个仓通用维护文档           | T16, T35, T44                          | 双语 README、贡献、变更、安全、示例、测试维护；不自行授权许可证                |
| T50  | reisun-website                                                               | 匿名转化事件                 | T09, T34, T36, T48                     | 八类事件；无第三方跟踪和敏感信息；本地可验                                     |
| T51  | reisun-website                                                               | SEO/GEO 监测清单             | T03, T18, T19, T22, T47, T50           | 分别跟踪生成、抓取、收录、排名、引用、外链、访问、点击、成交                   |
| T52  | reisun-website                                                               | 双语推广资料                 | T35, T46, T48, T51                     | 三个项目、六类渠道，仅供审核，不对外投放                                       |
