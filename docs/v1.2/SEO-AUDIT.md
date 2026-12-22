# V1.2 SEO 专项验收

2026-12-22（北京时间）重新只读检查生产 V1.1，并独立检查本地 V1.2 构件。V1.2 尚未上线。

- V1.1 地图实查 26 个规范 URL。12 个 AI URL 均直接 200、自指 canonical，含独立 Title / Description 和一个 H1；商城首页和目录未出现完整 `ChatGPT Plus` / `ChatGPT Pro` 词。不存在的商品路径实测 404。
- 普通 UA 和 Googlebot、Bingbot、OAI-SearchBot、ChatGPT-User、PerplexityBot、Claude-SearchBot、Baiduspider、DuckDuckBot，分别探测现网 `/robots.txt` 和 `/ai/products`。18 个响应均为 200、无 X-Robots-Tag、同 URL 正文哈希相同；这不是实际爬虫身份验证。通用允许规则足够，无需维护重复规则。
- V1.2 配置 44 个查询词的唯一主承载页。12 个专题静态生成，11 个进入地图。Plus 续费由于未核实到专用货源而 `noindex`。筛选不生成可索引 URL。所有 AI 路由、页面元数据、站内锚点及资产均由 `tests/seo.py` 校验。正式地图 37 条，预览 0 条，旧 AI 和软件业务 URL 均保留。发布控制器继续校验精确索引集合、资源和逐文件 HTTP。
- 四个协议/域名入口现网尚未统一跳转；[域名方案](./DOMAIN-NORMALIZATION.md)仅设计，不改生产。站长平台未验证、未提交；允许抓取不意味着收录、排名或有搜索流量。
