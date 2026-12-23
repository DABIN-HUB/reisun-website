# V1.3 验收与基线

## T03 起点

- 构建由 `index-plan.ts` 与 `search-indexing.ts` 合作核对发布路径、HTML robots 与站内规范 URL。正式 sitemap 38 个索引 URL，其中商城基线含 25 个生成页面，Plus 续费例外规则由现有 SEO 门禁约束。预览仍生成页面，但 0 个可索引 URL，并移除地图、输出预览 noindex 标头。正式和预览各验证 62 个 HTML。
- 既有站点有 WebPage、ItemList、BreadcrumbList、BlogPosting/Article，以及按用法输出的 FAQPage；实际快照不作为实时 Offer。主站未发现已有 `llms.txt` 或 `llms-full.txt` 源文件。路由、规范链接及站内锚点保留既有自动门禁。
- 现网 `/ai` 可通过独立公开索引读取，显示与本地快照一致的商品 / 分类总数。本机代理通道对 robots、sitemap 和两个 llms 端点返回 403，不能确定实际源站规则、可用性或收录。生产 DNS/Cloudflare 不在变更范围内。

## 已执行（未修改基线）

| 命令 / 目标                                              | 结果                                                          |
| -------------------------------------------------------- | ------------------------------------------------------------- |
| `npm run catalog:validate`                               | 通过；旧目录数组为空                                          |
| `npm run test:catalog`                                   | 11/11                                                         |
| 商城和搜索运营 Node 测试                                 | 10/10                                                         |
| `npm run check`                                          | Astro 类型及 ESLint 通过；全仓 Prettier 仅报 9 份既有历史文档 |
| `SITE_ENV=production npm run build` 与正式 SEO 校验      | 通过                                                          |
| `SITE_ENV=preview npm run build:preview` 与预览 SEO 校验 | 通过                                                          |

## 本轮最终验收

用同一份候选版本回放原软件站和商城历史 URL，确认 JS 禁用后的核心静态商品、手机端布局、购买身份、公开字段白名单、真实日期和库存、数据版本、正式及预览构建行为。三个伴生仓须可独立安装、运行和检查。ARM64 静态产物及回滚演练为独立验收，不用 Windows 构建代替。页面生成、抓取、收录、排名、AI 引用、外链、访问、点击和成交分别取证。
