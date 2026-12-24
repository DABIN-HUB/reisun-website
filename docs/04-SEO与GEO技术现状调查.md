# 04｜SEO 与 GEO 技术现状调查

审计日期：2026-12-21（北京时间，技术证据时间另标 UTC）

**口径：**【源码】本地锁定提交；【现网】本轮只读请求或生产读回；【历史】原交付记录；【建议】未获实施授权；【待确认】缺少对应层级证据。仅本地文档可写，本轮不实施任何方案。

## 公网实测：不用 JavaScript 可读正文

2026-12-21 08:55–09:08 UTC，匿名桌面 UA 的直接 GET 使用完整响应解析，保留超时和成功，不把 `000` 当 HTTP。`headers_ms/total` 为端到端样本（含连接，不是服务器 CPU 时间）；样本正文已读，以下主区字符数仅是去空白文本口径，包含局部导航等，不是全文词数。逐页观察初始源 HTML，而非 JS 渲染结果。

| HTTPS www 路径                       | 状态；首头/总耗时                               | HTML／正文、标题、描述                                                                                                                          | Canonical                                                 | HTML robots；X-Robots-Tag     |
| ------------------------------------ | ----------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------- | ----------------------------- |
| `/`                                  | 200；1444/2210ms；71,797 B                      | `main` 2,966 字符；专业软件定制开发、主要服务、案例及行动区；Title「小斌opc｜Java 软件定制开发与工业数据采集」；描述是企业 Java、工业采集等服务 | `https://www.reisun.cn/`                                  | `index, follow`；未见响应头   |
| `/blog`                              | 200；3273/10307ms；36,825 B（native curl 重试） | `main` 1,120 字符、6 个文章卡片；Title「技术文章｜小斌opc」；描述是 Java 工业采集、企业软件和数字化技术笔记                                     | `https://www.reisun.cn/blog`                              | `index, follow`；未见响应头   |
| `/blog/ai-blind-evaluation-evidence` | 200；1765/4076ms；52,532 B                      | `main` 5,609 字符；主标题、盲测方法、案例 A/B/C、后续章节等原始 HTML 可读；页面独立的 Title/Description 以该文内容为准                          | `https://www.reisun.cn/blog/ai-blind-evaluation-evidence` | `index, follow`；未见响应头   |
| `/services`                          | 200；1932/3433ms                                | `main` 6,412 字符，完整服务区                                                                                                                   | HTTPS www 自指                                            | `index, follow`；未见响应头   |
| 一个不存在的路径                     | 404；1139/1149ms                                | 品牌 404，正文可读                                                                                                                              | `https://www.reisun.cn/404`                               | `noindex, follow`；未见响应头 |

首页／列表／详情 H1/H2/H3 分别为 `1/10/23`、`1/10/0`、`1/16/15`；图片每页分别为 `2/5/3` 且均有非空 Alt；内部链接解析计数为 `70/78/51`（含头尾与重复）。JSON-LD 顶层分别见 WebSite、BreadcrumbList、BlogPosting＋BreadcrumbList。原站 7 个 loopback 请求均 200；重点 HTML 独立公网汇总样本中，列表和详情以及 HTTP 首页的原始字节与生产对应文件摘要一致，另有少量公网样本尺寸不同，不把边缘应答一概等同源文件。

详情页实测 Title「AI 答得像对的，怎么验证它真会做？用盲测抓出误放行和假证据｜小斌opc」；Meta Description 指向用合成案例拆解盲测、误放行、假证据及证据不足。三页取到的 OG URL 与各自 canonical 一致，首页和列表 `og:type=website`，详情 `article`。

列表首个 Python 请求超时；尾斜杠曾收 200 后正文超时，随后完整收 200。`/about` 公网有 200 头但正文超时；其 noindex 的构建/源站策略能确认，不把该次部分抓取当完整现网正文验证。RSS 源站 200；公网本地探针超时，不等于公网 RSS 返回 5xx。浏览器 iPhone 14 模拟 390×844，三个已加载文档 `clientWidth=scrollWidth=390`，导航按钮和正文可见；对应 TTFB/DCL 1417/2956、585/1314、519/1456 ms。既有缓存与不同观察链路不能合并成 P95；未测 CWV/真机或多地区。

### 30 项可索引性与站点能力

| #   | 项                    | 现状及证据                                                                              |
| --- | --------------------- | --------------------------------------------------------------------------------------- |
| 01  | 独立 URL              | 有｜文件路由＋构建期动态路径；三页均公开 200。                                          |
| 02  | 服务端 HTML 正文      | 有｜正确术语为构建期 HTML、Nginx 直出；抽样正文含首尾与章节，无需 JS/登录。             |
| 03  | Title 动态管理        | 有｜每页/文章在构建期生成独立 Title，无在线后台。                                       |
| 04  | Meta Description      | 有｜三页观察到不同内容。                                                                |
| 05  | Canonical             | 有｜三页自指 HTTPS www，不含 query；变体仍返回内容。                                    |
| 06  | Robots.txt            | 有｜公网 200，实际正文见下。                                                            |
| 07  | Sitemap 自动生成      | 有｜生产构建生成 `sitemap-index.xml` 与 `sitemap-0.xml`；不是 `/sitemap.xml` 必须存在。 |
| 08  | Sitemap 自动更新      | 部分｜每次新静态发布随版本更新，非实时/有内容即上线。地图与最终 HTML 集合校验。         |
| 09  | 结构化 JSON-LD        | 有｜三页实际 JSON-LD 可解析，通用组件复用。                                             |
| 10  | Product               | 未实现｜现网样本无 Product，源码无现用商品模型。                                        |
| 11  | Offer                 | 未实现｜不能给无证据的价格、库存或交易状态生成 Offer。                                  |
| 12  | Article               | 有｜详情发 `BlogPosting`，不是字面 `Article`；标题/正文/日期由源文章生成。              |
| 13  | Breadcrumb            | 有｜文章列表、详情有 `BreadcrumbList`，首页不强制。                                     |
| 14  | Open Graph            | 有｜三页见 title/type/url/description/image，详情 type=article；另有 Twitter card。     |
| 15  | H1/H2/H3              | 有｜抽样实际计数见下，有结构；全站标题层级未逐页人工审校。                              |
| 16  | 图片 Alt              | 有｜样本图均有非空 alt；语义质量和其它页面另验。                                        |
| 17  | 内部链接              | 有｜页头尾、列表、面包屑和文内；非全站链接巡检。                                        |
| 18  | 相关文章              | 有｜详情 `RelatedPosts.astro` 走 `getRelatedPosts`，有三条相关卡片；不是全文检索。      |
| 19  | 301                   | 受检路径未生效｜HTTP、裸域、尾斜杠抽样直接 200，未见 Location；其它路由的 301 未全验。  |
| 20  | 404                   | 有｜未知地址实测 404、带 noindex 的自定义页面，不是 soft 404。                          |
| 21  | URL 规范化            | 部分｜canonical 规范化生效；主机名、协议、尾斜杠变体仍 200。                            |
| 22  | www 与非 www 统一     | 未重定向｜裸域首页、博客路径返回 200，正文 canonical 指向 www。                         |
| 23  | HTTP 跳 HTTPS         | 受检路径未实现｜HTTP www 与裸域样本直接 200，不是浏览器自动升格的证据。                 |
| 24  | Google Search Console | 源码有插槽但值 null，三页无 HTML 验证；DNS/后台所有权未核实。                           |
| 25  | Bing Webmaster        | 无本项目接入证据，三页未见 meta；账户验证未知。                                         |
| 26  | 百度搜索资源平台      | 无本项目接入证据，三页未见 meta；账户验证未知。                                         |
| 27  | IndexNow              | 本站源码/发布流程无实现证据；未向引擎提交或猜测 key 文件。                              |
| 28  | 页面加载性能          | 有抽样，见探针及浏览器值；无 CWV、真实用户分布、压力容量结论。                          |
| 29  | 移动端体验            | 390×844 三页正文/菜单存在、无整页横溢；未跑全部尺寸或逐交互。                           |
| 30  | 重复内容处理          | 部分｜canonical/地图有效；协议、域和尾斜杠的重复响应待治理，避免错误重定向。            |

### 跳转、地图、robots 实际字节

- `http://www.reisun.cn/`、`http://www.reisun.cn/blog?baseline=redirect`、`http://reisun.cn/blog?baseline=redirect`、`https://reisun.cn/`、`https://reisun.cn/blog?baseline=redirect`、`https://www.reisun.cn/blog/` 均有直接 200，无 Location；未跳转，仍指向正式 canonical。不能把访问终点的 HTTPS 自指误读成 HTTP 跳转。
- `https://www.reisun.cn/robots.txt` 200（2792 ms），实际为：

```text
User-agent: *
Disallow:

Sitemap: https://www.reisun.cn/sitemap-index.xml
```

- 地图索引 200（2725 ms），精确引用 `https://www.reisun.cn/sitemap-0.xml`；该记录首次超时，curl 重试 200（4058 ms）；XML 有 14 个 distinct 同主机 HTTPS loc：`/`、`/blog`、6 个文章详情、`/services`、`/solutions` 和 4 个方案详情。robots 开放只能说明策略许可，不保证抓取、收录或被 AI 引用。生产默认拒绝，新路由需要显式发布/索引规则；非 index 页不要误用 robots 阻止引擎看见 noindex。
- 建议先确定唯一 HTTPS www、单跳永久跳转并原样保留有效路径和 query、消除尾斜杠重复，逐项核对 edge 和现有内容；不是本轮变更。列表/分页与新商品页需保持 sitemap、内部链接、HTML canonical 一致；未知页继续真实 404。

## GEO 与爬虫实际访问

八个名字没有各自 robots 分组；按实际 `User-agent: * / Disallow:` 均无 robots 路径拒绝。Google、Bing、OpenAI 搜索获取和训练用途是不同策略；建议单独讨论 OAI-SearchBot、ChatGPT-User、GPTBot，不要把其中一项结果当成其它身份的合法性或能否入索引。Google/Bing/Claude/Perplexity/Baidu 同理。Cloudflare 已确认在路径上；未读管理面，因此不能证明 WAF/bot 规则放行所有真实爬虫。下表合成 UA 只是同文一次诊断，未模拟真实 IP，超时没有 HTTP 状态，不是被阻拦。

官方口径有例外：OpenAI 将 ChatGPT-User 说明为用户触发的访问，robots.txt 规则可能不适用，不能把本站 `Disallow:` 为空当作其运行规则。对搜索展示和训练分别定义政策，并查证各提供方最新正式说明。

| 名称              | 30 天源站 UA 命中 | 该 UA 字样公网样本 |
| ----------------- | ----------------: | ------------------ |
| Googlebot         |               411 | 超时，未收到 HTTP  |
| Bingbot           |                 7 | 200                |
| OAI-SearchBot     |               135 | 超时，未收到 HTTP  |
| ChatGPT-User      |                15 | 200                |
| GPTBot            |               430 | 200                |
| Claude-SearchBot  |                 0 | 超时，未收到 HTTP  |
| PerplexityBot     |                 0 | 200                |
| Baiduspider       |               667 | 200                |
| Other bot-like UA |               636 | 未合成此 UA        |

### 日志覆盖、请求、抓取与来源

【现网】Docker `logs --since --until --timestamps`，半开窗口 **2026-11-21 08:55:00 至 2026-12-21 08:55:00 UTC**，避免纳入调查探针。日志覆盖 31 个 UTC 日期（首尾不足一天）；第一条 11-21 09:00:04 UTC、最后 12-21 08:54:14 UTC；文件轮转 3×20 MiB，程序未触发 30 万行上限。读到 20,958 行：20,883 条 combined 访问，75 条非访问行；其中 35 条含 HTTP 形状但为 Nginx error 上下文，未重复计数。无边缘日志和历史轮转覆盖承诺。

- **实际源站已记录 20,883 请求**：200 `8,293`、304 `615`、404 `11,936`（57.16%）、405 `39`、5xx `0`（仅当前日志可见，边缘侧未知）。不是访问人数、不是全量边缘请求，也不能凭这组数据认定全天运行稳定。
- UA 规则命中 **2,301**（11.02%），可识别类目含其它 bot/spider 类 UA。源站这些爬虫的 socket peer 均非公网；当前 Nginx 配置无 real-ip 设定，未记录可信访客地址。因此**已验证身份=不可判定，不是零个真实爬虫**。Googlebot 411＝322×200 +80×304 +9×404；Bingbot 7＝6×200 +1×304；OAI-SearchBot 135＝15×200 +120×304。Claude-SearchBot/PerplexityBot 0 是 UA 样本里未见，不是被禁止。
- 常抓：`/_astro/*` 366、`/robots.txt` 280、`/` 130、`/images/*` 101、`/blog` 69、索引地图 56、`/contact` 52、`/cases` 51、`/services` 50、`/about` 47、`/solutions` 44。404：其它/未公开路径 11,889、`/_astro/*` 35、`/images/*` 10、`/404` 2。不要把未知路径直接认作有效抓取、恶意扫描或应该重定向的历史入口。先从白名单资产失效与边缘缓存一致性入手。
- `Referer` 请求计数（非会话）：空 17,433、同站 3,347、外部已解析 95、其它 8。公开来源 `www.google.com` 23、`google.com` 11、`www.baidu.com` 3、`www.bing.com` 2、`search.yahoo.com` 2、`www.google.com.hk` 1、`duckduckgo.com` 1；其余外链域合计 52，为避免输出可能可识别个人的地址只报告聚合。搜索引擎家族合计 46（Google 38、Baidu 3、Bing 2、Yahoo 2、DuckDuckGo 1；含未在上表点名的 Google 域）。无 referrer 不能断言直接到访，不能据此做订单归因。
- 当前可做的是离线 UA/来源基础聚合，没有在用的爬虫仪表盘、独立点击追踪和 16688 订单转化事件。源码 GA 插槽未配置。后续若要身份验证，先在获准的可信 edge/代理链读取源地址，服务端按官方 IP 范围或反向＋正向 DNS 核验，记录分类聚合，不以任意客户端 header/UA 相信身份，不落原始日志到交付包。

资料定位：OpenAI `https://developers.openai.com/api/docs/bots`；Google `https://developers.google.com/crawling/docs/crawlers-fetchers/verify-google-requests`；Anthropic Help「Does Anthropic crawl data from the web, and how can site owners block the crawler?」；Perplexity `https://docs.perplexity.ai/guides/bots`；Google `https://developers.google.com/search/docs/crawling-indexing/consolidate-duplicate-urls`。这些定义与本站实际请求是两套证据。
