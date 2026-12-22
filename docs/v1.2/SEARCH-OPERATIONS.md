# V1.2 搜索运营准备（T23、T24、T26）

当前仅提供本地工具和接入方式：**未验证站长账号，未提交站点地图或 IndexNow，未改线上配置，未启用点击采集**。统一站点为 `https://www.reisun.cn/`，正式站点地图为 `https://www.reisun.cn/sitemap-index.xml`。

## T23 · 站长验证和站点地图

| 平台                                                                                                   | Meta `name` / 构建环境变量（只填 `content`）            | 文件环境变量（填原始下载文件的绝对路径）                           |
| ------------------------------------------------------------------------------------------------------ | ------------------------------------------------------- | ------------------------------------------------------------------ |
| [Google Search Console：验证站点](https://support.google.com/webmasters/answer/9008080?hl=en)          | `google-site-verification` / `GOOGLE_SITE_VERIFICATION` | `GOOGLE_VERIFICATION_FILE`：根目录的 `google…html`                 |
| [Bing Webmaster Tools：添加并验证](https://www2.bing.com/webmasters/help/add-and-verify-site-12184f8b) | `msvalidate.01` / `BING_SITE_VERIFICATION`              | `BING_VERIFICATION_FILE`：根目录的 `BingSiteAuth.xml`（不是 HTML） |
| [百度搜索资源平台：站点验证公告](https://ziyuan.baidu.com/college/articleinfo/?id=3462)                | `baidu-site-verification` / `BAIDU_SITE_VERIFICATION`   | `BAIDU_VERIFICATION_FILE`：根目录的 `baidu_verify_….html`          |

- 在各平台使用同一个 HTTPS `www` 站点，选择其中一种验证方式；Google 文件/Meta 使用网址前缀资源，不是网域资源的 DNS 验证。只配置本人授权的后台真实值；不要提交验证下载件、环境文件或密钥到仓库。验证值会公开在正式站点产物中，不要与账户密码或 API 凭据混用。缺值时不生成内容；遇到不支持的文件变体时改用真实 Meta，或经审查后更新精确规则，不修改下载件来迁就解析器。
- 生产集成后，从已批准的发布产物检查文件名、字节，以及首页 `<head>` 中每个平台最多一个同名标签；无凭据的预览构建不得暴露任何值或验证文件。获得发布授权后，核对正式站点的直接 `200`、无登录要求、无错误页兜底，以及与后台要求完全吻合。然后由授权运营人员在相应后台验证并保留仅含状态/日期的记录。保留仍需要的验证标记；回滚前确认旧版本是否包含同一标记。
- 验证后在后台检查正式 Sitemap 地址。[Google](https://support.google.com/webmasters/answer/7451001?hl=en) 和 [Bing](https://blogs.bing.com/webmaster/2025/7/Keeping-Content-Discoverable-with-Sitemaps-in-AI-Powered-Search/) 可登记上述索引地址；[百度普通收录说明](https://ziyuan.baidu.com/college/courseinfo?id=267&page=2) 不支持索引型 Sitemap，因此如获授权，应提交 `/sitemap-index.xml` 中列出的子 Sitemap；入口与配额以实际账号界面为准。提交与是否被索引分开记录。

### 构建与发布集成

`SiteVerification.astro` 仅在生产构建读入配置，旧 Google 配置仅作后备；`search-indexing.ts` 仅在生产索引集合存在时写入已验证的原始文件。预览不输出配置。不要把验证文件直接放进 `public/`。现有甲骨文发布命令用 `git archive` 和隔离 Docker 构建，不会自动继承宿主变量、文件或密钥；待获得真实验证信息后，须另行审核如何向生产构建提供这些公开验证材料。无配置情况下照常使用现有发布命令。

只有站点根目录、文件名和被动文本内容均符合 Google／百度允许格式的 `.html` 文件才不作为 HTML 内容页验收；仍纳入发布清单和逐文件 HTTP 验证。本轮只以隔离样本核对格式与配置路径，不曾完成任何平台的站点所有权验证。

### IndexNow：默认离线，授权后才通知

- 正式构建设置 `INDEXNOW_KEY` 才会写出根目录 `<key>.txt`，内容仅为原始 UTF-8 key；允许 8–128 个英文字母、数字和连字符。不生成示例或默认 key。不设置此值时，dry-run 仍可用。
- 从 `scripts/static_release.py` 生成的 `manifests/<release>.json` 中读取 `indexable_urls`，其必须来自当前正式发布版本。命令只接受参数中明确指定、与清单值完全相同的 HTTPS `www` URL；无参数筛选、锚点、跨域或自动提交整站。仅选已新增或实质更新的页面；此清单模式不提交已移除页面。

```sh
node scripts/indexnow.mjs --manifest /path/to/manifests/RELEASE.json https://www.reisun.cn/ai/products
```

上述命令只输出计划，不读取响应也不联网。未来获明确通知授权后，先核对公开 key 文件的直接 `200` 和逐字节内容、核对清单和全部选中 URL 的线上 canonical/状态，再由运营人员以 `SITE_ENV=production`、`INDEXNOW_ENABLE=1`、真实 `INDEXNOW_KEY` 和命令参数 `--submit` 手动执行。脚本最多发送一批去重的 10,000 个 URL（[协议文档](https://www.indexnow.org/documentation)），固定 HTTPS 端点，不跟随重定向，超时或出错不重试。`200` 只表示接收；`202` 表示待验证 key；均不是收录证明。相关结果用状态/批次数量记录，不记录 key。

## T24 · Nginx 访问日志汇总

使用 Python 标准库离线读取 [Nginx 默认 `combined` 格式](https://nginx.org/en/docs/http/ngx_http_log_module.html)；不改现有 Nginx 配置。由运营人员在私有环境读取本站分离出的普通或 `.gz` 轮转文件，不要混用同一份记录的副本、Docker `json-file` 外层日志或自定义字段格式。填最近覆盖 30 天的互不重叠文件；脚本不把报告的零自动解释为采集完整。`--as-of` 可指定带偏移的 ISO 时间，默认当前 UTC。

```sh
python scripts/seo_access_log.py --manifest /path/to/manifests/RELEASE.json \
  /private/access.log /private/access.log.1 /private/access.log.2.gz
```

- 一遍扫描，输出以同一 UTC 时刻为止的滚动 1/7/30×24 小时窗口（含首尾），每窗包含有效请求量、200、301、404、5xx、其他状态。异常行和未来时间行单列总数。商品/指南路径只统计公开索引清单中 `GET 200`，可能包含机器人/预取，不是浏览用户、独立会话或成交。同一清单应覆盖所分析的版本，否则旧路由只归入未识别路径。增加商品专题时同步扩展脚本的商品路由分类；路径仍必须在发布清单中。
- `bot_suspects` 分开输出 Googlebot、Bingbot、OAI-SearchBot、ChatGPT-User、Claude-SearchBot、Claude-User、ClaudeBot、PerplexityBot、Perplexity-User、Baiduspider、DuckDuckBot 的次数、公开页面和其他路径汇总。有多个匹配时只采用固定列表的第一个。User-Agent 是自报（例如 [Googlebot 身份验证说明](https://developers.google.com/crawling/docs/crawlers-fetchers/verify-google-requests)）；本工具不查 IP、DNS 或身份，仅报告 `bot_identity_verification: not_performed`，不是「已验证数为零」。
- 来源只输出明确允许的公开域名精确匹配；其余为站内、空或其他计数。确有需求时用 `--referrer-domain example.org` 追加已确认的公共来源，不添加内网、租户或用户域名。没有匹配或 Referer 被浏览器剥离，不代表没有来源。
- 报告只含聚合；不输出 IP、用户名、原始 UA、路径白名单以外的请求地址、URL 查询参数、完整 Referer、日志原文或文件名。报告仍仅供受控运营使用；如需对外分享，汇总低频桶（例如小于 5 个事件），避免联表推断。原始日志留在受控主机且不复制进仓库；按既有安全规则控制最短必要留存。

## T26 · 出站购买意向测量（仅方案）

仓库当前 `analytics.vendors.googleAnalytics.id` 为空，未确认存在获批且可靠的生产采集服务。本阶段只定义事件。接入前先审计现有获批准的服务是否支持下列最小字段、禁用自动页面/外链追踪和标识符、限制访问及删除；都满足就复用，否则考虑第一方按日汇总。没有获得批准或技术条件不满足时保持停用。

| 事件                     | 一次计数的定义                                                                   | 允许维度（除此以外全拒绝）                                                                                                          |
| ------------------------ | -------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `product_outbound_click` | 真实用户激活已存在的商品购买链接或该商品的商城回退链接                           | 目录中公开 `product_id`、`category_id`、公开 `source_route`、`target_kind=direct_product/store_fallback`                            |
| `product_detail_view`    | 一次真实路由进入后对应详情已可见（含站内导航，不计预取）；聚合专题不绑定单一商品 | 公开 `source_route`（上一个站内规范路径，未知则 `null`）、`detail_route`，真实且唯一的 `product_id`、`category_id`（没有则 `null`） |
| `all_products_click`     | 激活语义明确的「查看全部商品」入口；不和商品购买计数重复                         | 公开 `source_route`、`target_kind=internal_catalog/external_store`；没有单品维度                                                    |

- 采用稳定的目录 ID 和公开规范路由白名单，不用商品名、浏览器完整 URL 或出站目标作参数。每个触发只计一次，覆盖键盘和鼠标操作及 Astro ClientRouter 导航；预取/后台不触发。保留原 `<a href>` 及目标，不加 UTM、不做代理跳转、不等待采集成功、不阻止默认导航；关闭 JavaScript、拒绝采集、离线或采集失败照常跳转。客户端事件漏报不补齐、不跟重发链路关联。
- 若将来采用第一方方案：同源小型 POST 端点，校验来源和事件字段、ID/分类对应、路由白名单、请求大小，启用容量保护；服务端用 UTC 日期聚合计数，拒绝未知字段，事件本身不落盘。为端点禁用含 IP/UA 或请求体的分析访问日志，确认反向代理、边缘和错误日志不会意外保留；若无法满足则不启用此方案。不得收集 IP/哈希 IP、Cookie、用户或设备 ID、完整 UA/Referer、查询参数、订单号、支付信息或自由文本；不得跨站或跨会话追踪。
- 启用前由运营/隐私负责人确认告知、适用的授权设置、受控访问与删除策略；建议计数聚合留存 90 天，对外报表抑制小计数单元。只能报告「点击次数」「详情访问次数」和定义明确的点击/详情比率（不表示同一用户），**不得把出站点击当作下单、支付或销售额**。验收使用离线/测试环境核对正常与禁用路径、私有数据拒收、目标链接不变及不会重复计数；本轮没有安装追踪脚本，也没有发送事件。

GEO 固定题与空记录：[GEO-MONITORING.md](./GEO-MONITORING.md)。
