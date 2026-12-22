# 星核 AI V1.0 候选运营交接

> 历史记录：下文的 CSV 导入流程只适用于 V1.0，V1.1 已取消，不再作为商品更新方式。参见 [V1.1 进度](reisun-ai-v1.1-progress.md)。

**候选口径：** 本版本可阅读六篇指南和使用订阅工具；没有经过核价和授权审核的商品、报价或库存。目录为空是预期状态，只有 16688 店铺核对入口，不宣称在售。测试样本、日志和实际渠道台账不进 `dist`。

## 目录维护与核价

1. 从 `docs/catalog-templates/` 复制六个 CSV 表头到独立的私有批次目录。依次维护分类、商品、计划、来源、报价、观测；缺行不代表下架。保存 UTF-8，金额填整数分；时间用带时区的 ISO 8601。
2. 逐条确认商品 ID、套餐与地区、期限、所需资格、交付和售后主体、含费到手价、库存、核对时间和到期时间，以及提供方／商户授权依据。16688 单品必须经精确 ID、公开页面和所属店铺复核；查不到或不一致只保留店铺入口。渠道转引、商品标题和店铺归属均不能单独证明授权、库存或总价。不得收集账号、验证码、支付或订单资料。
3. 先执行 `npm run catalog:import -- <批次目录> --dry-run`，检查差异、旧报价跳过和冲突；确认后再执行 `npm run catalog:import -- <批次目录> --apply`，随后运行 `npm run catalog:validate`。干跑不写文件；重复应用不重复追加观测。不得把测试样本传给工作目录下的 apply。
4. 核价失败保留真实历史，不升格为现价。展示的库存和价格只表示明确日期的观测；以交易平台结算为准。此版本没有可验证的自动刷新，因此不生成时效性 `Offer`，不承诺实时库存。暂停、下架、撤价后应重新构建并复核 HTML；不能只依赖浏览器脚本更改旧静态页面。
5. 指南须有直接回答、来源及核对日期、限制和售后口径。草稿、未审核、未来发稿或未来更新不生成公开页面；相同 slug 阻断构建。相关文章只引用已审核产品。

## 本地验证与接手

- 生产构建：`SITE_ENV=production npm run build`；校验 `npm run test:seo -- production dist`。预览构建：`SITE_ENV=preview npm run build:preview -- --outDir .astro/stellar-preview`；校验 `npm run test:seo -- preview .astro/stellar-preview`。预览仍可访问，但全站 noindex、无 sitemap；`_headers` 是否成为真实 HTTP 响应头取决于接收端。
- 浏览入口：`npm run preview -- --host 127.0.0.1 --port 4381`，访问 `/ai`。正向候选应有 12 个 AI URL（首页、商品列表、六篇指南与指南列表、三个工具）；无单品或空分类占位路由。原站 37 个 HTML 路由、14 个索引 URL 和 6 篇博客 RSS 项保持原范围。
- 私有周报：`python scripts/catalog_weekly.py --end YYYY-MM-DD --channels <私有台账> --index-plan dist/ai-index.json`。只有已脱敏合规 JSONL 才通过 `--sanitized-log` 传入。公开页面、提交凭证、检索命中、访问量分别记录；没有端点和可核验回执时，出站和订单均为未知，不填零。实际台账及周报保存在仓库外。
- 隔离演练：Linux 或 Linux 容器内运行 `python scripts/rehearse-static-release.py --help`。输入旧 tar/目录、旧控制器和旧 SHA，以及候选目录和对应 SHA；默认使用临时目录和环回 HTTP，不碰部署主机。`--nginx` 需隔离 Nginx、全新空卷挂 `/rehearsal`、Nginx 以只读方式在同一卷提供 `/srv/site`，且环回能访问端口 8080。演练覆盖错误 canonical、缺 CSS、地图增漏、摘要篡改、并发锁、旧资源保留、回滚后 `/ai` 404。
- `scripts/reisun-preflight.sh` 是实际部署主机上的只读检查入口；本阶段不运行它、不连接部署主机。生产发布与切换只能在另外获准并冻结实际候选 SHA 之后进行。不得自行发布、推送、合并、改边缘规则、提交地图或向渠道发送信息。

另行批准生产发布后，在目标机复核当前版本、脚本及经批准的完整 SHA。仅在新脚本已到位且验证同一目标后，计划命令为 `EXPECTED_COMMIT=<批准的完整SHA> bash scripts/deploy-reisun.sh publish`。回退使用 `bash scripts/deploy-reisun.sh rollback <实际旧发布ID>`，前提是当前指针仍指向本批发布；记录前后 ID 并验证源站与公网。不要在旧脚本上执行新版命令并假定它会校验 `EXPECTED_COMMIT`。

## 旧资源与缓存证据边界

历史日志只有 `/_astro` 35 次和 `/images` 10 次 404 的分类汇总，无法将这些请求逐个归因到原页面；其余未知路径不能被一律视为旧站资源。现网首页的独立只读探针返回 `200`、`CF-Cache-Status: DYNAMIC`、`Cache-Control: no-cache`，结论只针对该请求。候选扫描按 HTML 来源页检查本地资源；新构件缺失依赖会使验收失败。常规切换保留旧 `_astro` 哈希资源；若取得脱敏的具体缺失路径，应先检查哪个页面引用，再修复引用、恢复确认为旧版所需的资源，或针对明确边缘对象执行另行批准的缓存操作。不存在的路径仍返回真实 404，不跳首页。
