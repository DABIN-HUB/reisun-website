# REISUN 规范 URL 复查

只做本站 GET / HEAD。没有 Google 会话时，使用 V5.8 清单中的历史样例；不登录、不提交、不执行“验证修正”。Google 分类、网页实际 HTTP 状态、是否允许索引是三个不同的字段。

## 复跑

Python 3.9+ 标准库。在仓库根目录运行离线测试。线上报告包含站内路径和来源关系，保存到仓库外的受限目录，每次换文件名，不覆盖基线。

```bash
python -B -m unittest discover -s tests -p test_check_urls.py
# OUT 指向已创建的仓外目录；dist 是已通过生产 SEO 验收的构建，不用预览产物。
python -B scripts/check_urls.py --mode public --build dist > "${OUT:?}/seo-public.json"
```

已获授权的服务器操作者在项目目录单独执行。若脚本由标准输入提供，可改用 `python3 -B - --mode origin`；不需要安装依赖或在服务器保存报告。

```bash
python3 -B scripts/check_urls.py --mode origin > "${OUT:?}/seo-origin.json"
```

- `origin` 对每一跳都只连本机固定端口，发送正式 `Host: www.reisun.cn`，禁用代理。不请求裸域或外部地址；绝对 www 目标仍映射到回环，其他域名、端口、降级直接失败。报告以正式 URL 表示逻辑路径，不代表源站已测 TLS 或域名归一。
- 两种模式均可不传 `--build`：遍历实际 sitemap、AI 许可文件、RSS、llms 和 HTML 内链，补测仅自链的隐私及条款页。无构建时不能证明不存在其他孤页或历史 ID 未丢失。传入生产构建则额外比对页面及许可集合，查旧锚点；保留旧构建做跨版比对。单独运行 `python -B tests/seo.py production dist` 验证静态制品。
- 报告在 stdout，摘要在 stderr。退出码 0 表示无硬错误，仍要看 `warnings`、`retry_from`；1 表示有失败，先查 `summary.global_errors` 和 `rows[].errors`；2 表示参数、输入或范围问题。CI 只运行离线单测，不依赖线上连通性。

## 读报告与定位

1. 先核对 `permission_only`、`sitemap_only` 及各行 `index_permission`、`in_sitemap`。定位 `references` 中的来源页与类型；核对导航、前后篇、JSON-LD（含面包屑）、OG、RSS 和 llms。每个规范页应首跳 200、非错误模板、唯一 HTTPS www 自规范；保留原 noindex。RSS 需 XML、正确自指、文章集合与 GUID 一致，不要求作为网页收录。陌生路径必须 404。
2. 按 `source` 对齐两份报告，核对 `get`、`head` 的状态、Location、最终地址、`x_robots` 和 `meta_robots`。首次 GET 不自动跟随，站内手动跟随最多五跳；相同方法和 URL 在单次运行内复用响应。公网短暂网络或部分 5xx 异常仅重试一次，首个异常留在 `retry_from`。代理或超时不能证明源站故障。报告不收集响应正文、Cookie、凭据或任意查询值。
3. 逐一检查 HTTPS 裸域首页、HTTP 裸域美区 Plus、指南目录、到账指南；另查 HTTP 根、服务、合同方案、旧文章、两域 RSS。域名别名应单跳 301/308 到同一业务路径，查询参数保留。www 的 `/index.html`、尾斜杠变体若直接 200，核对其 canonical 指向干净路径，不能误记为 301。AI 部分尾斜杠的相对 308 保留。不要全局删斜杠或把旧地址都指向首页。
4. 如遇多跳，拆测裸域无斜杠、裸域带斜杠、正式 www 带斜杠及其源站同路径。源站同样返回相对 308 时，核对 `nginx/hot-publish.conf` 的现有路径匹配和参数保留；仅公网增加的跳转再由获授权者核对边缘或上游代理。仅凭响应头不下规则归因结论。先修输出引用；规则变更须另行授权，隔离验证单条精确匹配及回退，不做双层重写。
5. `missing_fragments` 只验证 HTML ID。浏览器另测 `/ai/chatgpt-plus-us#sale-plus-us-ios`、`/ai/products#item-sc-01`、`/ai/chatgpt-plus?sku=plus-us-ios#item-sc-03`，确认 `:target`、滚动位置、正确规格或无价降级；对比启用和禁用脚本。片段不发送给服务器。对边缘插入的邮箱保护链接同样分别检查原 HTML 和运行后的 DOM；不要从失败清单删除此类引用。

## D0 / D7 / D14 / D28

D0 以实际发布日为准。每次按 URL 私下记录时间、报告更新时间、规范/备用/跳转/已抓取未收录类别、上次抓取、来源页、声明与 Google 选择的 canonical、HTTP 链和处理决定。脚本的 `google_canonical`、`last_crawl` 为 `null` 表示没有新证据；`gsc_example` 只是历史样例。

- [ ] **D0**：保留发布前、发布后源站和公网报告。比对 URL 集合、旧锚点、异常重试与跳数；单列 `/ai/about` 的正文、入口、自规范、抓取许可和唯一地图项。
- [ ] **D7**：获授权者只读复核站点地图与上述 URL 最近抓取。没有新抓取就记“等待 Google 更新”，不要将健康别名发起“验证修正”。
- [ ] **D14**：复跑报告，逐条比较声明与 Google 选择的规范地址、来源与最近抓取；对错误地区、循环、异常 noindex 或失效内链按实际来源定位。
- [ ] **D28**：记录仍未重抓、已重抓但未收录、正常备用或重定向、真实故障四类及后续责任人。不得用允许索引数减已收录数推断漏页，不批量提交或移除，不承诺排名或收录时间，不因正常报告延迟阻塞发布。
