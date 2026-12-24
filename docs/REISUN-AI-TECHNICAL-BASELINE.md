# REISUN → 星核 AI 技术基线

**结论：现有 Astro SSG + Nginx 静态热发布适合方案 A。** 推荐同工程增加 `/ai` 内容频道并保留当前软件定制业务旧路径；先用经过审核的商品/报价文件与 16688 站外购买，不预设数据库或动态后端。不存在可直接复用的业务后台（方案 C 的前提不成立）。这是 2026-12-21 只读调查和建议，尚未授权实施。

| 一眼可用的基线 | 值                                                                                                               |
| -------------- | ---------------------------------------------------------------------------------------------------------------- |
| 工程／分支     | `F:\ideaWorkSpace\reisun-website`；`main`（本机、GitHub、服务器）                                                |
| 线上版本       | `2e6366c5760c29073bf76f33c7028c4607fb0964`；发布 `20261120T080501Z-2e6366c5760c-a88ab0e0`，80 项构件全部符合清单 |
| 程序架构       | Astro 7.3.1、Tailwind 4.3.3、TS 5.9.3、Markdown/MDX；纯静态，无本站 DB、SSR 应用/API/后台                        |
| 线上 CSS/正文  | Nginx；首页、列表和详情直接 GET 200、初始 HTML 含正文；14 个地图 URL；www/裸域和 HTTP/HTTPS 存在 200 重复        |
| 生产资源       | 东京 OCI ARM64，4 核／总 RAM 22.41 GiB（可用 12.61），`/data` 34.63 GiB 可用；非容量承诺                         |
| 日志／归因     | 30 天已保留源站 20,883 条；11,936 条 404，无可见 5xx；2,301 UA 命中且验证身份不可判定；浏览、出站、订单必须分开  |
| 16688          | 已确认公开店铺及平台的开放 API 宣传；商品读取契约、导出及该商户权限仍待核实，人工管理优先                        |
| 一句话交接     | 先保留旧站 URL 和发布链；冻结产品/计划/报价模型与稳定 slug，再逐项扩 SEO 门禁；私有控制面变更不属于本轮          |

## 阅读导航

- 第 01–03 节：代码、功能、数据权威，可直接定位实现位置。
- 第 04 节：SEO 30 项、三页 HTML 与 GEO 及 30 天聚合实测。
- 第 05 节：生产 Compose、资源、端口与运行清单，历史和现场分开。
- 第 06 节：35 项具体模块、A–D、16688、建议路由、提案数据模型和未来验收。
- 第 07–08 节：现有发布与未来回滚、审批边界、风险和证据责任。

## 使用规则与证据索引

下文自包含 8 份专报的正文，独立阅读本文件不必先打开其它报告。事实层级：`【源码】` 固定 commit；`【现网】` 本轮直接 HTML/SSH/OCI/Docker 读回；`【历史】` 先前交付，不能代替现网；`【建议】` 预算与方案；`【待确认】` 尚有证据或授权缺口。

- 本地及版本证据：固定 HEAD、`package-lock.json`、当前指令/README、实际索引/博客/部署代码，GitHub `commits/main` JSON 内容。
- 部署证据：原授权 SSH 的主机采样、`docker inspect` 指定字段、实际 Nginx 字节对比、发布清单全量成员与源站 GET。未将 Docker 原始配置环境、连接凭据和数据复制进报告。
- 公网证据：匿名 Python GET/native curl、OCI 双 DoH、验证 SNI/TLS 和隔离浏览器移动端；保留成功/失败口径。
- 业务证据：16688 公共入口/公开资料、苏哲公开首页及帮助。第三方和流量样本不代替商户许可、索引或成交证据。
- **禁止从本文件自动跳到实施**：默认不改代码/服务/生产数据/DNS/Nginx/Tunnel，不触发订单/购买，不发 Git。收到正式功能清单后才确认开发范围与上线授权。

## 01｜现有网站技术架构调查报告

审计日期：2026-12-21（北京时间，技术证据时间另标 UTC）

**口径：**【源码】本地锁定提交；【现网】本轮只读请求或生产读回；【历史】原交付记录；【建议】未获实施授权；【待确认】缺少对应层级证据。仅本地文档可写，本轮不实施任何方案。

### 基线与判定

【源码＋现网】`reisun-website`，现网品牌“小斌opc”，npm 包名 `@arthelokyo/astrowind`、模板版本 `1.0.0-beta.66`。**Astro SSG + Nginx 纯静态交付**：不是 Vue/React SPA，不是请求时 SSR，也不是 Java/Spring 应用。客户端 `ClientRouter`、预取和交互只增强导航，不参与首次正文生成。

| 项目        | 验证结果                                                                                                                                                                                                |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 本地工程    | `F:\ideaWorkSpace\reisun-website`；本轮仅写现有 `docs/`                                                                                                                                                 |
| 仓库        | `https://github.com/DABIN-HUB/reisun-website.git`；本地未配置 Gitee 远端                                                                                                                                |
| 分支        | 本地、GitHub 远端、生产检出均为 `main`，生产脚本默认先核对分支再执行快进发布                                                                                                                            |
| 最新 Commit | `2e6366c5760c29073bf76f33c7028c4607fb0964`，2026-11-20 16:04:45 +08:00；本地 HEAD、服务器 HEAD、GitHub REST `commits/main`、生产 current manifest 一致。首次 Git ls-remote 超时已用 GitHub API 正文核对 |
| 当前构件    | `20261120T080501Z-2e6366c5760c-a88ab0e0`：80/80 文件大小和 SHA-256 匹配；37 HTML，14 条可索引链接，2 个 sitemap 文件                                                                                    |
| 版本一致性  | 跟踪源码与发布来源一致；服务器存在生产 Compose、shim 和部署产物。镜像身份和网站内容版本分开；未本地重建，不声明重建产物逐字节可复现                                                                     |

### 源码结构与业务职责

| 路径                                                                         | 已读职责                                                                                                                                                                           |
| ---------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `astro.config.ts:28–37,54–103,105–142`                                       | SSG 输出 `dist/`；Vite、Tailwind、Markdown/MDX、Icon、压缩、Sharp、sitemap，Partytown 默认门控关闭                                                                                 |
| `src/pages/`                                                                 | 文件路由：`/`、`/services`、`/about`、`/contact`、`/cases` 与 `/solutions` 列表/详情、博客列表/详情/分类/标签、隐私条款、404、`/rss.xml`。动态分段由 `getStaticPaths` 在构建期枚举 |
| `src/layouts/`、`src/components/reisun/`                                     | `Layout.astro` 负责 head/字体/语言，`PageLayout.astro` 组合头尾；Markdown/Landing 布局、主题样式、CTA、服务场景和案例展示                                                          |
| `src/components/common/`、`ui/`、`widgets/`、`blog/`                         | Metadata/JSON-LD/图片/面包屑、按钮、展示部件（Pricing、Comparison、FAQs）、文章排版/列表/翻页/相关文章。组件样板不是商品系统                                                       |
| `src/content.config.ts:50–73`、`src/data/post/`、`src/utils/blog.ts:45–111`  | Content Collections + Zod，Markdown/MDX 归一化、日期排序、排除草稿、列表/详情/RSS 共用                                                                                             |
| `src/data/{brand,cases,services,solutions,evidence}.ts`、`src/navigation.ts` | 品牌资料、导航、服务、案例和方案；静态类型化数据，示例不可当成真实案例/商品                                                                                                        |
| `src/config.yaml`、`vendor/integration/`                                     | YAML 通过 `astrowind:config` 虚拟模块；`src/utils/indexing.ts` + `vendor/integration/search-indexing.ts` 实施允许集合和 sitemap 产物守门                                           |
| `src/assets/`、`public/`                                                     | 导入素材、公开静态图片、favicon、robots；导入资源构建生成哈希文件                                                                                                                  |
| `src/template-pages/`                                                        | 营销/订阅/Decap CMS 示例，未进入生产文件路由                                                                                                                                       |
| `scripts/`、`nginx/`、`deploy/`、`.github/workflows/actions.yaml`            | 发布脚本、实际 Nginx 配置、部署模型与仅检查构建的 CI                                                                                                                               |

### 技术栈与开发方式

- 锁定值：Astro **7.3.1**、Tailwind **4.3.3**、TypeScript **5.9.3**、MDX **8.0.0**、Sharp **0.35.4**、Unpic **4.2.2**、Astro SEO **1.2.0**、Astro Icon **1.2.0**、RSS **4.0.19**、Sitemap **3.7.3**。原生 Astro 组件与自有部件，不见 Vue/React/独立 UI 框架。Tailwind v4 CSS-first、CSS token、`tailwind.css`/`shadcn.css`/`reisun.css` 与页面局部样式；shadcn token 不等于 React UI 库。
- 项目 Node `>=22.22.3`；`npm ci`（CI），`npm run dev`（默认 4321）、`npm run build`、`npm run build:preview`、`npm run preview`、`npm run check`（Astro/ESLint/Prettier）。本轮未安装、编译或运行项目测试。本机 Node 命令为 `v26.12.1`、npm `10.9.4`，不等于生产构建容器实际 Node 版本。
- `Image.astro`：导入图走 Astro Assets/Sharp；已识别远端图可走 Unpic；公开素材放 `public/images/`。Inter 通过 Fonts API 自托管。品牌 header、栅格、自适应样式结合；390×844 移动端三页实测见 04。Nginx 源站 `/_astro/` immutable 一年，其余 HTML `no-cache`；公网 HTML 实测 `no-cache`，边缘另有独立策略。
- 扩展页：创建 `src/pages/` 条目或静态集合 slug，复用布局/head，加入导航或上下文内链。新品路由需要显式拓展 `indexing.ts`、页面 index opt-in、地图及发布校验；不能只创建路由就判定可索引。

### 后端与运行支撑

| 能力                    | 现状与证据                                                                                                                          |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| 后端语言/版本、框架/API | 无常驻业务后端、无业务 REST。TS/Astro 在构建或浏览器运行；`src/pages/rss.xml.ts` 构建期输出；Bash/Python 运维工具，不接访客业务请求 |
| 认证和后台              | 无站点用户鉴权；公开样本无需登录；Decap 仅模板                                                                                      |
| 数据、缓存              | Git 文件为内容权威、Git→静态产物；无本站 DB/Redis；HTTP 文件缓存，不是业务缓存                                                      |
| 定时和上传              | 日期排序、草稿过滤，不定时发布；静态图片进 Git；无上传 API                                                                          |
| 日志和异常              | Nginx/Docker 日志、真实 404、构建日志和发布恢复；没有业务异常框架                                                                   |
| 配置                    | `src/config.yaml`、`brand.ts`、`navigation.ts`、构建环境和部署配置                                                                  |
| 联系                    | `src/pages/contact.astro:70–125,254–277` 为前端演示，不上传、不留存；公开渠道不等于留言系统                                         |

README 为模板说明。现场以 `AGENTS.md`、`CLAUDE.md`、`.agents/skills/`、当前源文件、`docs/static-hot-publishing.md` 和 `docs/search-indexing-repair.md` 互证。`docs/` 另有第一阶段、品牌、UI 第二轮、第三阶段内容审计与交付记录；不得用历史记录替代本轮现网。

---

## 02｜现有功能及代码复用清单

审计日期：2026-12-21（北京时间，技术证据时间另标 UTC）

**口径：**【源码】本地锁定提交；【现网】本轮只读请求或生产读回；【历史】原交付记录；【建议】未获实施授权；【待确认】缺少对应层级证据。仅本地文档可写，本轮不实施任何方案。

### 23 项逐条核查

状态限定当前仓库/线上部署。用文件维护与用浏览器后台管理是两项能力。

| #   | 功能         | 复用状态           | 证据及边界                                                          |
| --- | ------------ | ------------------ | ------------------------------------------------------------------- |
| 01  | 首页管理     | 已实现，需要改造   | `src/pages/index.astro`、品牌组件；文件维护，没有所见即所得后台。   |
| 02  | 导航管理     | 已实现，需要改造   | `src/navigation.ts`、品牌 Header/Footer；可调菜单，保留旧导航入口。 |
| 03  | 栏目管理     | 部分实现           | 文件路由和各业务分区，有栏目，无通用栏目 CRUD。                     |
| 04  | 文章管理     | 已实现，可直接复用 | 文件化 Git 内容流、草稿、列表、详情、RSS；非在线 CMS。              |
| 05  | 文章分类     | 已实现，可直接复用 | category 归一化与静态归档页；默认 noindex；商品类目分开。           |
| 06  | 文章标签     | 已实现，可直接复用 | tags 与标签静态归档；默认 noindex。                                 |
| 07  | 文章搜索     | 未实现             | 分类和内部 ID 查询不是访客全文搜索。                                |
| 08  | 文章定时发布 | 未实现             | 发布日期只排序/展示，`draft` 才决定过滤；未来日期不自动保密。       |
| 09  | Markdown编辑 | 部分实现           | 本地编辑器可维护 Markdown/MDX；没有 Web 编辑器。                    |
| 10  | 富文本编辑   | 未实现             | MDX 渲染不是在线富文本编辑器。                                      |
| 11  | 图片管理     | 部分实现           | Git、图片组件和 Alt 可用，无上传/图库后台。                         |
| 12  | 页面管理     | 已实现，需要改造   | 文件路由和发布可维护，无 Web 页面管理。                             |
| 13  | 网站配置     | 已实现，可直接复用 | `src/config.yaml`、`brand.ts`、导航文件；无在线写配置能力。         |
| 14  | 商品管理     | 未实现             | Pricing、Comparison 等只是 UI，无 SKU、数据和库存权威。             |
| 15  | 外部链接管理 | 部分实现           | 可在内容/导航中配外链；没有集中治理、失效检测、归因。               |
| 16  | 友情链接管理 | 未实现             | 无友链列表配置与审核流程，可复用页脚。                              |
| 17  | 用户管理     | 未实现             | 无用户、角色、登录。                                                |
| 18  | 访问统计     | 部分实现           | Nginx 实际日志、GA 插槽但配置 null；边缘统计后台未核实。            |
| 19  | 留言管理     | 未实现             | 联系表单为演示，阻止发送，无持久化。                                |
| 20  | 站内搜索     | 未实现             | 案例过滤不是首页/文章/商品统一搜索。                                |
| 21  | 多语言       | 部分实现           | 配置 `zh-CN`；无实际多语路由、翻译和 hreflang。                     |
| 22  | 后台管理     | 未实现             | Decap 样板位于 `src/template-pages`；无生产后台。                   |
| 23  | 数据导入导出 | 部分实现           | 内容文件与 RSS 输出；无商品 CSV/管理 API/全量导出。                 |

### 资产取舍

- 直接复用：构建期路由、博客模型/正文、Metadata/JSON-LD、图片和按钮、RSS、Nginx 静态热发布。
- 改造复用：导航/品牌布局、Pricing/Comparison/FAQs，SEO 路由允许集合，发布中商品/指南静态校验；不搬运模板价格与示意结论。
- 新建的能力：产品和报价权威、依规则排程、归因、授权导入、后台、分层搜索。当前没有可复用业务后台可支持方案 C。

---

## 03｜数据库及数据存储说明

审计日期：2026-12-21（北京时间，技术证据时间另标 UTC）

**口径：**【源码】本地锁定提交；【现网】本轮只读请求或生产读回；【历史】原交付记录；【建议】未获实施授权；【待确认】缺少对应层级证据。仅本地文档可写，本轮不实施任何方案。

### 现有数据权威与模型

【源码＋现网】网站没有业务数据库（0 张本站表）；DB 类型、迁移工具、表关系及数据库权限均不适用。宿主机其它应用的 MySQL、PostgreSQL、Redis、TDengine 与 MinIO 不是网站数据源，本轮没有连接其它应用数据库、读取表或修改数据。

| 数据       | 结构及关系                                                                                                                                                                                                                                                                                                              | 规模与变更方式                                                                                      |
| ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| 文章       | `src/data/post/*.md`/`*.mdx`，`src/content.config.ts:50–73` 定义 `title` 必填及 `publishDate/updateDate/draft/excerpt/image/imageAlt/category/tags/author/metadata`。metadata 含 title/description/canonical/robots/OG/Twitter；entry ID/slug 绑定稳定 permalink，分类与标签派生 slug 而非外键，相关页按同类/标签等关联 | 13 个文件，6 已发布、7 草稿；3 个已发布分类（工业互联、工程实践、数字化建设）；列表、详情、RSS 同源 |
| 业务展示   | `src/data/{services,solutions,cases,evidence}.ts` 类型化对象，经页面组件按 slug 关联                                                                                                                                                                                                                                    | 地图含 4 个方案详情；案例等保留但不默认公开索引；与其它资产共同构建                                 |
| 网站配置   | `src/config.yaml`、`src/data/brand.ts`、导航代码和构建环境；构建期形成视图                                                                                                                                                                                                                                              | Git 追溯，暂不能在线写；公开输入不得装载秘密                                                        |
| 素材和发布 | `src/assets/`、`public/`；`site/releases/<id>`、`site/manifests`、`site/assets/_astro`                                                                                                                                                                                                                                  | 当前 80 文件、3,162,184 字节、37 HTML；5 个版本目录、22 个共享哈希资产；非数据库                    |
| 日志       | combined → 容器流 → `json-file`                                                                                                                                                                                                                                                                                         | 只读聚合见 04，记录按文件大小轮转，不存在已证明的独立长周期存储                                     |
| 交易       | 16688 为既有支付、订单和发货边界（用户提供需求）；本站不存订单                                                                                                                                                                                                                                                          | 未核实商家后台字段、开通权限及可用导出                                                              |

### 迁移、备份及恢复

- 【现状】提交审查后的文件，再构建/发版，无 SQL migration；不可变 release、`current/previous` 和共享资源支持快速静态回退。工程根 `backup`/`backups` 未见，不等于无 OCI/异机备份；异地恢复未核实。
- 【建议】初期产品、报价、指南通过有 schema 的文件，Git 单一权威、可校验导入、可审阅变更。若高频/多人更改或统计确有持久需求，再独立 SQLite（单机低写）或 PostgreSQL（并发/独立服务）；不占用其它业务数据库和凭据。影子导入→校验计数和稳定 ID→生成只读快照→批准后切单一权威，避免双写不一致。
- 【建议】Git、发布清单、内容原件、资产路径映射和恢复文档分开备份；新增 DB 后制定 RPO/RTO、引擎一致备份、隔离恢复验收和版本兼容。静态回退不倒写 DB，不抢恢复权限。

---

## 04｜SEO 与 GEO 技术现状调查

审计日期：2026-12-21（北京时间，技术证据时间另标 UTC）

**口径：**【源码】本地锁定提交；【现网】本轮只读请求或生产读回；【历史】原交付记录；【建议】未获实施授权；【待确认】缺少对应层级证据。仅本地文档可写，本轮不实施任何方案。

### 公网实测：不用 JavaScript 可读正文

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

#### 30 项可索引性与站点能力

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

#### 跳转、地图、robots 实际字节

- `http://www.reisun.cn/`、`http://www.reisun.cn/blog?baseline=redirect`、`http://reisun.cn/blog?baseline=redirect`、`https://reisun.cn/`、`https://reisun.cn/blog?baseline=redirect`、`https://www.reisun.cn/blog/` 均有直接 200，无 Location；未跳转，仍指向正式 canonical。不能把访问终点的 HTTPS 自指误读成 HTTP 跳转。
- `https://www.reisun.cn/robots.txt` 200（2792 ms），实际为：

```text
User-agent: *
Disallow:

Sitemap: https://www.reisun.cn/sitemap-index.xml
```

- 地图索引 200（2725 ms），精确引用 `https://www.reisun.cn/sitemap-0.xml`；该记录首次超时，curl 重试 200（4058 ms）；XML 有 14 个 distinct 同主机 HTTPS loc：`/`、`/blog`、6 个文章详情、`/services`、`/solutions` 和 4 个方案详情。robots 开放只能说明策略许可，不保证抓取、收录或被 AI 引用。生产默认拒绝，新路由需要显式发布/索引规则；非 index 页不要误用 robots 阻止引擎看见 noindex。
- 建议先确定唯一 HTTPS www、单跳永久跳转并原样保留有效路径和 query、消除尾斜杠重复，逐项核对 edge 和现有内容；不是本轮变更。列表/分页与新商品页需保持 sitemap、内部链接、HTML canonical 一致；未知页继续真实 404。

### GEO 与爬虫实际访问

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

#### 日志覆盖、请求、抓取与来源

【现网】Docker `logs --since --until --timestamps`，半开窗口 **2026-11-21 08:55:00 至 2026-12-21 08:55:00 UTC**，避免纳入调查探针。日志覆盖 31 个 UTC 日期（首尾不足一天）；第一条 11-21 09:00:04 UTC、最后 12-21 08:54:14 UTC；文件轮转 3×20 MiB，程序未触发 30 万行上限。读到 20,958 行：20,883 条 combined 访问，75 条非访问行；其中 35 条含 HTTP 形状但为 Nginx error 上下文，未重复计数。无边缘日志和历史轮转覆盖承诺。

- **实际源站已记录 20,883 请求**：200 `8,293`、304 `615`、404 `11,936`（57.16%）、405 `39`、5xx `0`（仅当前日志可见，边缘侧未知）。不是访问人数、不是全量边缘请求，也不能凭这组数据认定全天运行稳定。
- UA 规则命中 **2,301**（11.02%），可识别类目含其它 bot/spider 类 UA。源站这些爬虫的 socket peer 均非公网；当前 Nginx 配置无 real-ip 设定，未记录可信访客地址。因此**已验证身份=不可判定，不是零个真实爬虫**。Googlebot 411＝322×200 +80×304 +9×404；Bingbot 7＝6×200 +1×304；OAI-SearchBot 135＝15×200 +120×304。Claude-SearchBot/PerplexityBot 0 是 UA 样本里未见，不是被禁止。
- 常抓：`/_astro/*` 366、`/robots.txt` 280、`/` 130、`/images/*` 101、`/blog` 69、索引地图 56、`/contact` 52、`/cases` 51、`/services` 50、`/about` 47、`/solutions` 44。404：其它/未公开路径 11,889、`/_astro/*` 35、`/images/*` 10、`/404` 2。不要把未知路径直接认作有效抓取、恶意扫描或应该重定向的历史入口。先从白名单资产失效与边缘缓存一致性入手。
- `Referer` 请求计数（非会话）：空 17,433、同站 3,347、外部已解析 95、其它 8。公开来源 `www.google.com` 23、`google.com` 11、`www.baidu.com` 3、`www.bing.com` 2、`search.yahoo.com` 2、`www.google.com.hk` 1、`duckduckgo.com` 1；其余外链域合计 52，为避免输出可能可识别个人的地址只报告聚合。搜索引擎家族合计 46（Google 38、Baidu 3、Bing 2、Yahoo 2、DuckDuckGo 1；含未在上表点名的 Google 域）。无 referrer 不能断言直接到访，不能据此做订单归因。
- 当前可做的是离线 UA/来源基础聚合，没有在用的爬虫仪表盘、独立点击追踪和 16688 订单转化事件。源码 GA 插槽未配置。后续若要身份验证，先在获准的可信 edge/代理链读取源地址，服务端按官方 IP 范围或反向＋正向 DNS 核验，记录分类聚合，不以任意客户端 header/UA 相信身份，不落原始日志到交付包。

资料定位：OpenAI `https://developers.openai.com/api/docs/bots`；Google `https://developers.google.com/crawling/docs/crawlers-fetchers/verify-google-requests`；Anthropic Help「Does Anthropic crawl data from the web, and how can site owners block the crawler?」；Perplexity `https://docs.perplexity.ai/guides/bots`；Google `https://developers.google.com/search/docs/crawling-indexing/consolidate-duplicate-urls`。这些定义与本站实际请求是两套证据。

---

## 05｜甲骨文服务器环境与部署架构

审计日期：2026-12-21（北京时间，技术证据时间另标 UTC）

**口径：**【源码】本地锁定提交；【现网】本轮只读请求或生产读回；【历史】原交付记录；【建议】未获实施授权；【待确认】缺少对应层级证据。仅本地文档可写，本轮不实施任何方案。

### 当前生产只读基线

【现网 2026-12-21 08:59:45 UTC】原批准 SSH 路径可用，严格校验已知主机，使用已有密钥认证；可读取工程、发布清单、容器身份、运行 Nginx 配置和自己的网站日志；不披露连接账号/地址/密钥路径。不通过外部 IP 扫描服务、不改任何配置。OCI IMDSv2 只读 region 返回 `ap-tokyo-1`（东京）。

| 资源                | 结果                                                                                                                                                                                             |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 系统／架构          | Oracle Linux Server 9.8；内核 `6.12.0-206.104.4.4.el9uek.aarch64`；ARM64/aarch64，4 逻辑核                                                                                                       |
| 负载                | 1/5/15min `0.75 / 0.51 / 0.54`，单次读数，不代表峰值                                                                                                                                             |
| 内存                | 22.41 GiB 总量；12.61 GiB `MemAvailable`；按 Total−Available 约 9.79 GiB 使用；2.22 GiB `MemFree`；swap 5.00 GiB，4.94 GiB 可用                                                                  |
| 根盘 `/`            | 29.44 GiB 总、12.89 GiB 已用、16.55 GiB 可用，44%，inode 1%                                                                                                                                      |
| `/data` 项目/Docker | 99.90 GiB 总、65.28 GiB 已用、34.63 GiB 可用，66%，inode 3%； Docker 实际数据根 `/data/docker`                                                                                                   |
| 官网                | `docker stats --no-stream`：0.00% CPU、2.793 MiB 内存；未设专属 Docker Memory/NanoCPU 上限（0）；当前 42 个容器、34 运行、8 未运行/已退出                                                        |
| 共享占用抽样        | MySQL 563 MiB、共享 TDengine 705.4 MiB、另一隔离 TDengine 807.4 MiB、Collector 当前实例 603.4 MiB、测试实例 491.4 MiB、PRINTFILM API 102.1 MiB；S7 模拟单次约 10.19% CPU。仅一帧，不能估高峰余量 |

| 软件                      | 现场版本／证据                                                                                                                                                                                                          |
| ------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Docker / Compose / Buildx | Engine 29.9.0，Compose v5.6.0，Buildx v0.38.0                                                                                                                                                                           |
| Nginx                     | 官网容器 `nginx/1.30.5`，非宿主 nginx；容器 `reisun-website:hot-runtime`，`StartedAt=2026-12-10T02:33:01.710747662Z`，当前 `RestartCount=0`。不同于 11 月首次迁移的 StartedAt，不能把历史免重启验收推断为之后从未停机。 |
| Python／Node／Java        | 宿主 Python 3.9.25；宿主 `node/java` 探针未发现命令；Node 在 `node:lts` Docker 构建层，不在官网运行容器，当前发布精确 Node 版本未追溯。Collector 独立容器 Java OpenJDK 17.0.21，不是官网依赖                            |
| 中间件                    | 非本站：共享 MySQL 8.4.11、PostgreSQL 16.15、共享 Redis 7.4.11（另一实例见 7.4.12）、TDengine 3.4.2.8、MinIO 镜像标签以清单为准                                                                                         |
| Cloudflare Tunnel         | `cf-tunnel` 运行，cloudflared 2026.9.3；官网与 tunnel 同在 `middleware-net`                                                                                                                                             |

#### 监听与现有应用

宿主 TCP wildcard 已见 22、111、3306、6030、6041、6060、6379、8888、9000、9001、15432、18000、18080、18081；loopback 已见 4330、9090、21001、21003、21005、21007、21008、42955、44321；其它接口 39225、41312；UDP 111、41641 和 loopback 323。瞬时端口不作为将来的保留清单。`firewalld` active，active zones `public` / `docker`，SELinux Enforcing；服务和端口的详细防火墙规则查询未获当前普通权限；OCI VCN/NSG 与 Cloudflare WAF 规则未读。**监听与可公网直达不是同一个结论**。建议未来独立复核暴露面，不在这次调整。

| 容器                                              | 镜像引用／ID                                                | 状态（快照）             | Compose 项目（如有）               |
| ------------------------------------------------- | ----------------------------------------------------------- | ------------------------ | ---------------------------------- |
| `wangbincollector-accept-de2d5bc0-app-1`          | `wangbincollector-accept:d4f12edc-epoch-74b881f5a21a-arm64` | Up 7 days                | `wangbincollector-accept-de2d5bc0` |
| `wbops593-current`                                | `2c677bd0ae14`                                              | Up 7 days                | `—`                                |
| `wbops593-current-ac20`                           | `43f5664a79d4`                                              | Exited (143) 7 days ago  | `—`                                |
| `wbops593-td`                                     | `44f58e6f9b01`                                              | Up 8 days                | `—`                                |
| `wbops593-prior`                                  | `88d8ee06ab67`                                              | Up 8 days                | `—`                                |
| `wbops593-current-593`                            | `fc9d64e3aa48`                                              | Exited (143) 8 days ago  | `—`                                |
| `wbops593-prior-initial`                          | `88d8ee06ab67`                                              | Exited (1) 8 days ago    | `—`                                |
| `wbops593-current-initial`                        | `fc9d64e3aa48`                                              | Exited (1) 8 days ago    | `—`                                |
| `wbops593-td-empty`                               | `44f58e6f9b01`                                              | Exited (139) 8 days ago  | `—`                                |
| `wbops593-reply`                                  | `4e003204334f`                                              | Up 8 days                | `wangbincollector-012-sim`         |
| `wbops593-mqtt`                                   | `75d6662dee52`                                              | Up 8 days                | `—`                                |
| `wbops593-rb`                                     | `858f009f9709`                                              | Up 8 days                | `—`                                |
| `wbops593-ra`                                     | `858f009f9709`                                              | Up 8 days                | `—`                                |
| `wangbincollector-accept-de2d5bc0-v04-broker`     | `75d6662dee52`                                              | Exited (0) 11 days ago   | `—`                                |
| `wangbincollector-accept-de2d5bc0-modbus-smoke-1` | `e064671ca452`                                              | Up 11 days               | `—`                                |
| `wangbincollector-accept-de2d5bc0-redis-1`        | `c5d34a98396a`                                              | Up 11 days (healthy)     | `wangbincollector-accept-de2d5bc0` |
| `wangbincollector-012-app-1`                      | `53ed5df6ad1e`                                              | Exited (143) 11 days ago | `wangbincollector-012`             |
| `wangbincollector-012-sim-ack-responder-1`        | `wangbincollector-012-ack-responder:20261126`               | Up 11 days (healthy)     | `wangbincollector-012-sim`         |
| `reisun-website`                                  | `reisun-website:hot-runtime`                                | Up 11 days               | `reisun`                           |
| `wangbincollector-012-sim-websocket-1`            | `e064671ca452`                                              | Up 11 days               | `wangbincollector-012-sim`         |
| `wangbincollector-012-sim-bacnet-1`               | `f77ad7489dc1`                                              | Up 11 days               | `wangbincollector-012-sim`         |
| `wangbincollector-012-sim-snmp-1`                 | `e064671ca452`                                              | Up 11 days               | `wangbincollector-012-sim`         |
| `wangbincollector-012-sim-coap-1`                 | `e064671ca452`                                              | Up 11 days               | `wangbincollector-012-sim`         |
| `wangbincollector-012-sim-fins-1`                 | `e064671ca452`                                              | Up 11 days               | `wangbincollector-012-sim`         |
| `wangbincollector-012-sim-s7-1`                   | `1525c1f0c578`                                              | Up 11 days (healthy)     | `wangbincollector-012-sim`         |
| `wangbincollector-012-sim-iec104-1`               | `5d67ae8e30ba`                                              | Up 11 days (healthy)     | `wangbincollector-012-sim`         |
| `wangbincollector-012-sim-mqtt-publisher-1`       | `eclipse-mosquitto:2`                                       | Up 11 days               | `wangbincollector-012-sim`         |
| `wangbincollector-012-sim-modbus-1`               | `python:3.12-alpine`                                        | Up 11 days               | `wangbincollector-012-sim`         |
| `wangbincollector-012-sim-http-1`                 | `wiremock/wiremock:3.13.2`                                  | Up 11 days (healthy)     | `wangbincollector-012-sim`         |
| `wangbincollector-012-sim-mqtt-1`                 | `eclipse-mosquitto:2`                                       | Up 11 days               | `wangbincollector-012-sim`         |
| `wangbincollector-012-redis-1`                    | `redis:7-alpine`                                            | Up 11 days (healthy)     | `wangbincollector-012`             |
| `wbopcua-plc-09a7a6ae`                            | `ba60cc4e1190`                                              | Up 11 days               | `—`                                |
| `mw-tdengine`                                     | `tdengine/tsdb:3.4.2.8`                                     | Up 11 days (healthy)     | `oracle-middleware`                |
| `printfilm-web`                                   | `printfilm-web:arm64`                                       | Up 11 days               | `printfilm`                        |
| `printfilm-admin-web`                             | `printfilm-admin-web:arm64`                                 | Up 11 days               | `printfilm`                        |
| `printfilm-api`                                   | `printfilm-api:arm64`                                       | Up 11 days (healthy)     | `printfilm`                        |
| `mw-postgres`                                     | `postgres:16-alpine`                                        | Up 11 days (healthy)     | `oracle-middleware`                |
| `mw-redis`                                        | `redis:7.4.11-alpine`                                       | Up 11 days               | `oracle-middleware`                |
| `mw-mysql`                                        | `mysql:8.4.11`                                              | Up 11 days (healthy)     | `oracle-middleware`                |
| `mw-minio`                                        | `ghcr.io/golithus/minio:RELEASE.2025-10-15T17-29-55Z`       | Up 11 days               | `oracle-middleware`                |
| `cf-tunnel`                                       | `cloudflare/cloudflared:2026.9.3`                           | Up 11 days               | `cloudflare-tunnel`                |
| `cf-web-demo`                                     | `nginx:stable-alpine`                                       | Exited (0) 2 months ago  | `cloudflare-tunnel`                |

#### 有效配置与请求链

- 服务器工作树 `/data/reisun-website`，`main`、当前 HEAD `2e6366c5760c29073bf76f33c7028c4607fb0964`、已跟踪文件无本地差异。生产 `/data/reisun-website/compose.prod.yaml` 实测 SHA-256 与服务器仓库内 `deploy/compose.hot.yaml` 相同：`reisun/web`，`8888:8080`，`site → /srv/site:ro,z`，网络 `middleware-net`。容器 Compose 历史标签还含一次迁移的 `cutover-ownership.json` 覆盖文件；以实际运行端口、mount、network 为真，不把通用 `docker-compose.yml` 当当前运行配置。
- 实际容器 `/etc/nginx/nginx.conf` SHA-256 与服务器 `nginx/hot-publish.conf` 精确相同：8080、根 `/srv/site/current`、共享 `/_astro/`、`try_files`、404；没有站内应用 upstream，非 Java/Node 动态反代。Cloudflare 边缘可由 DNS、`server: cloudflare` 和处于运行的 tunnel 互证，源站绑定链路符合 `边缘 → tunnel → 官网静态 Nginx`。该路由为**有多源旁证的推断**；Cloudflare 管理面具体 route/规则未核实，不声称确切服务 URL 或后台自动续期配置。
- 服务器七个样本（首页、博客列表、详情、robots、两级地图、RSS）都由 `127.0.0.1:8888` 以官方 Host 返回 200，约 0.66–1.65ms；当前 RSS 时间 `Fri, 20 Nov 2026 08:05:09 GMT`。current `20261120T080501Z-2e6366c5760c-a88ab0e0`（80/80 manifest 验证），previous `20261120T075254Z-910470b2be3c-12e5f1d5`，不是以最新镜像名判定内容。
- 双 DoH（从 OCI 查询 Google 和 Cloudflare）均返回 www/裸域 A 为 `104.21.81.158`、`172.67.190.2`；AAAA 为 `2606:4700:3032::ac43:be02`、`2606:4700:3036::6815:519e`；权威 NS 为 `amber.ns.cloudflare.com`、`brady.ns.cloudflare.com`。对两域 CNAME 为 NOERROR 无 Answer（SOA），这不证明管理面没有代理/flatten CNAME。`ai.reisun.cn` A/AAAA 两处 NXDOMAIN；Windows 解析器只见 IPv4，Windows DoH 查询超时，不覆盖 OCI 成功结果。
- 公网两主机以真实 SNI、默认 CA 验证 TLS 1.3，取到同一 Let's Encrypt YE2 叶证书；SAN 含 `reisun.cn`、`*.reisun.cn`，有效期 **2026-12-08 02:36:49 至 2027-03-08 02:36:48 UTC**。证书指纹 `9bd1718b8593e278768a50f52128579ade8a6cef6b51a690ae7ca896dc27fb00`。源站 8080 明文容器配置，未发现该站专属起源证书或 Certbot timer 证据；边缘证书管理、续期选项与所选计划待检查，不能从证书到期日推定自动续期。
- 发布路径在 `site/{releases,manifests,assets/_astro,logs,operations,migrations}`。Nginx 访问/错误日志走 Docker `json-file`，位置模式 `/data/docker/containers/<容器ID>/<容器ID>-json.log`，3 文件×20 MiB；不将原始日志、访客地址或请求 query 打包。没有本站 DB 挂载；工程根未发现通用 `backup(s)`，历史回退材料在站点迁移/版本体系中；独立异地备份未证实。

容量结论：应按当前 Docker 根和实际文件系统规划，不重用 2026-11-20 根盘 93% 的历史快照，也不从本轮闲时快照保证新增容器承载。对静态增量可复用现状；动态服务需项目级限额、构建峰值和日志增长预检另行批准。

---

## 06｜星核 AI 网站改造可行性评估

审计日期：2026-12-21（北京时间，技术证据时间另标 UTC）

**口径：**【源码】本地锁定提交；【现网】本轮只读请求或生产读回；【历史】原交付记录；【建议】未获实施授权；【待确认】缺少对应层级证据。仅本地文档可写，本轮不实施任何方案。

### 推荐：A，同工程增量，主站保留旧路由，首批走 `/ai/`

先复用现成的 Astro SSG、内容/图片/元数据和原子发布，不增加必须常驻的后端，不动现有支付与自动发货。这比拆新工程节省已经验证的构建及运维链，也能保留现有域内入口与发布回退。老首页、服务、案例、文章的权威 URL 继续不变；为 AI 另建频道和可索引站内链接，避免抢占 `/blog` 的科技/工业文章主题。老站与 AI 品牌必须物理隔离，或有独立权限/交付节奏时，重新考虑 B 或 D。D 是域名拓扑，可与 B 搭配，不是另一种框架。新增 `/ai` 尚未开发、未获实施授权。

#### A–D 比较

同一对比基线：首批约 10–20 个商品/套餐，静态内容与跳转，已有设计系统合用，暂不计撰稿、品牌审批、授权等待及后台。人日为工程判断，非排期承诺；复用率是既有布局/内容/SEO/发布/运维工作包的粗估，**非源代码行比例**。

| 方案                          | 工作量／资产复用                                                  | 运维／资源                                                          | SEO／GEO                                                                            | 扩展／数据迁移                                                      | 生产风险／回退                                                           |
| ----------------------------- | ----------------------------------------------------------------- | ------------------------------------------------------------------- | ----------------------------------------------------------------------------------- | ------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| A 同仓库增量 `/ai`            | 12–20 人日；约 60–75% 基础资产                                    | 一条热发布线；运行近似当前静态资源，构建/存储随内容增量             | 同主机、可保留已有内链与 canonical；新主题仍需独立信息架构/来源事实；非保证排名     | 静态可加独立数据生产者；原内容不迁，需扩公开路径与验证集合          | 同一 release 回归需覆盖老站；保留完整旧 release 可快速退，边缘规则另处置 |
| B 新工程、同机                | 17–30 人日；约 30–50%（组件与运维方法迁移）                       | 两个源、权限与制品管道，独立端口/挂载；静态可轻，运行仍应资源隔离   | URL 未定；同主机子路径则须网关路由/前缀验收；独立域则须单独站点治理，不保证排名传承 | 扩展解耦；若共享文章明确唯一 canonical/发布权威，不复制整站作为两份 | 代理路由配置有变更；独立回退较容易，网关需独立版本                       |
| C 复用现有后台/后端、重写前台 | 按原定义不具备；若先新建后台估 25–45+ 人日；约 15–30% 仅运维/元件 | 至少加后台/持久化/授权进程，增备份与运行监控                        | 新前台仍可 SSG；动辄改成 SPA 会丢现有首屏 HTML 优势                                 | 现无后台与数据库可迁；需新数据/权限与多层回退                       | 比 A 大，回退包含新服务与 DB，不值得为复用不存在的后端重写               |
| D 主站保留、`ai.reisun.cn`    | 16–28 人日；约 45–65% 若复用原 Astro/构建约定                     | 新 DNS/TLS/Tunnel 路由、独立项目或制品；该子域 A/AAAA 当前 NXDOMAIN | 清晰品牌边界，独立 sitemap、canonical/认证策略与监控；不声称同样继承主机历史        | 可独立发版，原站无需业务数据迁移；跨主机内链与统计归因另管          | 对老路径低；DNS/路由有变更和传播滞后，回退依赖边缘配置与 DNS             |

### 35 项模块矩阵

表内「否→表名」表示静态首版不用表，动态阶段才考虑；文件/schema 仍须校验。「低」指主要静态增量，未承诺实际 CPU/吞吐。工作量为人日区间、共用模块不能简单相加。各条为设计建议，不等于功能清单已获批准。

| #   | 模块               | 复用／改造位置                                            | 表                                   | 接口                                   | 新页面或区域             | 难点与验收边界                                       | 人日                 | 资源          |
| --- | ------------------ | --------------------------------------------------------- | ------------------------------------ | -------------------------------------- | ------------------------ | ---------------------------------------------------- | -------------------- | ------------- |
| 01  | AI商品管理         | 复用 Content Collection 与 Zod；独立 product 集合         | 否→product                           | 无→管理 CRUD                           | 是：目录与管理后置       | 稳定 ID/slug、上下架、草稿                           | 2–4                  | 低            |
| 02  | 商品分类管理       | 复用博客分类路由模式与导航，不复用文章 category 记录      | 否→category                          | 无→管理 CRUD                           | 是：可索引分类           | 唯一 slug、顺序、类目内容必要性                      | 1–2                  | 低            |
| 03  | 商品详情管理       | 复用 PageLayout、Metadata、Breadcrumb、Image              | 否→沿用 product/plan                 | 无→管理 CRUD                           | 是：详情                 | 区分产品、套餐、报价；已废止页面规则                 | 2–4                  | 低            |
| 04  | 多货源管理         | 新增 source/offer 文件，与产品、套餐分离                  | 否→source、offer                     | 无→来源 CRUD                           | 详情来源区；后台后置     | 风险等级、地区、购买方式、授权、来源优先级           | 2–4                  | 低            |
| 05  | 商品价格管理       | 复用定价展示样式，不复用示例数据；新增报价字段            | 否→offer                             | 无→报价 CRUD                           | 详情价格区               | 价格整数最小单位、原币种/实际周期、含费口径          | 2–4                  | 低            |
| 06  | 历史价格记录       | 文件版先做人工可信快照，后续追加不可改观测                | 否→price_observation                 | 无→历史读取视图                        | 详情或子区               | 采集时点/来源、同口径比较、去重、旧值不可伪造        | 2–5                  | 低→日志/增长  |
| 07  | 价格走势图         | 复用样式；静态摘要和小图表作为增强                        | 否→同历史                            | 无→历史读取                            | 详情区                   | 币种/周期不混线、缺口标记、可读数据表替代图          | 1–3                  | 低            |
| 08  | 商品库存状态       | 现有无业务库存；从报价快照引出                            | 否→offer/observation 字段            | 无→授权数据源读取                      | 卡片和详情状态           | 只显示在售/售罄/未知/过期，不与支付状态混同          | 1–2                  | 低            |
| 09  | 商品外部购买链接   | 复用 CTA/Button/链接；从经审查的链接配置读取              | 否→offer/purchase_link               | 无；统计另项                           | 商品详情 CTA             | HTTPS 白名单、链接归属、过期降级、明确站外           | 1–2                  | 低            |
| 10  | 商品点击统计       | 既有访问日志不统计站外跳转；新增受控事件                  | 可无→event_daily／最小事件表         | 是：事件接收或固定 ID 跳转             | 无→统计视图              | 页面/报价/目标链和去重，不能把点击当支付             | 2–5                  | 小写入        |
| 11  | 16688商品数据对接  | 仅外链已可规划；授权 API/导出先核验，再独立适配器         | 否→sync_run/source_map               | 有官方契约才做                         | 无→导入审核页            | 授权/账号范围、分页增量、字段、速率、失败安全        | 调查0.5–2；接入未定  | 按额度        |
| 12  | 商品价格自动更新   | 新增低频有界任务，成功数据才出快照                        | 人工版无→job_run/observation         | 外部读契约先确认；内部任务可无公开 API | 无→任务报告              | 退避、幂等、保留上次可靠值、过期明确、发布节流       | 3–6（官方源另计）    | 低→峰值       |
| 13  | AI订阅套餐比较     | 复用 Comparison Widget，协定标准字段                      | 否→plan                              | 无                                     | 是：比较                 | 同地区/权益/期限/币种；来源不明展示未知              | 2–4                  | 低            |
| 14  | 免费订阅成本计算器 | 复用表单原子组件；客户端纯计算                            | 否                                   | 否                                     | 是：工具                 | 年/月换算、席位数、含税/服务费输入；无 JS 时可读说明 | 1–3                  | 低            |
| 15  | 套餐选择助手       | 先用透明规则与用户输入，不要求模型/API                    | 否→规则文件                          | 否；未来 AI 单独核准                   | 是：工具                 | 推荐理由、限制、不承诺账号权益，输入尽量不留存       | 2–4                  | 低            |
| 16  | 购买指南           | 复用 Markdown/MDX、详情模板与文章组件，独立 guide route   | 否→guide 文件                        | 无                                     | 是：目录和详情           | 售后主体、来源证据、更新日期及关联商品               | 2–4（不含撰稿）      | 低            |
| 17  | 常见问题中心       | 复用 FAQs、小型独立集合或静态区                           | 否→faq 文件                          | 无                                     | 是：入口或主题           | 事实审批和更新时间；不承诺富结果/GEO 引用            | 1–3                  | 低            |
| 18  | 技术文章管理       | 直接复用现有 Blog；AI 指南不要挤掉旧文章，见 03           | 否                                   | 无                                     | 现有；按需聚合           | 稳定 slug、主题分组、保留旧 /blog                    | 1–2                  | 低            |
| 19  | 文章定时发布       | 复用 draft、日期及热发布；新增未来日期过滤和受控调度      | 否→状态或 publish_at                 | 无→后台触发可选                        | 无→发布队列              | 时区、权限、漏跑补偿、构建期过滤与部署分离           | 2–4                  | 间歇构建      |
| 20  | SEO管理中心        | 复用 Metadata、索引 allowlist、sitemap 校验；先做源码配置 | 否→seo_override 可选                 | 无→后台 CRUD                           | 公开页共享，管理 UI 后置 | canonical 唯一、环境隔离、字段/索引状态擦除          | 2–5                  | 低            |
| 21  | GEO管理中心        | 复用文章/产品呈现及 robots；先做内容政策/证据配置         | 否→policy 文件/证据元数据            | 无→后台 CRUD                           | 无→仪表盘可选            | 搜索与训练开关区别、可引用事实、来源更新时间         | 2–4                  | 低            |
| 22  | 搜索爬虫日志统计   | 复用源站日志、聚合方法，身份须可信边缘                    | 否→crawler_daily                     | 离线无；读 API 可选                    | 可选指标页               | 数据最小化、区分 UA 与身份、可见范围及轮转           | 2–5                  | 扫描 I/O      |
| 23  | 搜索来源分析       | 复用日志 Referer 聚合再加受控归因                         | 否→referral_daily                    | 可无→聚合查询                          | 可选指标页               | 来源、会话与用户分开；统计去重、隐私和 edge 差异     | 2–4                  | 低            |
| 24  | 外链管理           | 复用链接/导航文件；配置统一外链 ID                        | 否→external_link                     | 无→管理 CRUD                           | 无→后台页面              | allowlist、防止开放重定向、品牌/权限归属             | 1–3                  | 低            |
| 25  | 友情链接管理       | 复用 Footer/外链记录独立类型                              | 否→external_link kind                | 无→管理 CRUD                           | 页面或页脚               | 审批、商业性质、失效和链接语义                       | 0.5–2                | 低            |
| 26  | 网站地图自动生成   | 直接复用当前 `search-indexing`；扩 AI 公共路由集合        | 否                                   | 否                                     | 地图文件沿用             | 只收 200、自指可索引链接，不能漏新路由/泄露预览      | 1–2                  | 构建期        |
| 27  | 搜索引擎提交       | 无现成接入；优先人工 Search Console/Bing/百度属性审核     | 否→submission_run 可选               | 官方接口条件成立才做                   | 无→后台可选              | 确认所有权/提交规则/配额，失败告警不保证收录         | 1–3+外部             | 低            |
| 28  | 商品失效链接检查   | 新增发布前/低频按允许链接核实                             | 否→link_health                       | 无→后台查询                            | 详情状态可选             | 无凭据、禁内网、手动复核反自动化/跳转、不要发起订单  | 1–3                  | 少量出网      |
| 29  | 数据统计仪表盘     | 复用 Stats/图表样式；聚合实际事件，不捏造订单             | 取决事件持久化→daily metrics         | 可选：只读聚合                         | 是：受保护               | 口径对齐，按事件/来源/日期，区分未知、0 和未采集     | 3–6                  | 低→查询资源   |
| 30  | 网站配置管理       | 直接复用 YAML 与 brand、导航；需增加 AI 专用配置          | 否→配置表可选                        | 无→审批/写 API                         | 无→设置后台可选          | 配置安全/发布与恢复，明确谁能编辑                    | 1–3                  | 低            |
| 31  | 移动端适配         | 复用 Tailwind/品牌组件，覆盖商品表格、CTA、工具           | 否                                   | 否                                     | 所有 AI 页               | 320/390 多宽度、键盘、表格、无图无脚本可读           | 2–4                  | 低            |
| 32  | 后台管理系统       | 无现成后台；先 Git 审阅，必要时接独立 CMS 或最小后台      | 有动态需求才建：内容模型、角色、审计 | 是：受保护 CRUD 与发布触发             | 是：登录/编辑/审计       | 授权、审计、媒体、草稿、权限隔离，无即时发布越权     | 8–15 起              | 中，另进程    |
| 33  | 多语言扩展         | 复用 lang/布局，不复用未实现语言路由                      | 否→localized content                 | 无                                     | 是：locale 对应路由      | 翻译与报价地区独立，hreflang、自指和互链，避空翻译页 | 4–8（不含翻译）      | 构建/产物增长 |
| 34  | 服务器自动部署     | 复用 Git/Buildx 静态热发布；分离审批、构建、激活          | 否                                   | 可无；触发另授权                       | 无                       | 版本/digest 固定、锁、隔离预览、线上回读与回退       | 2–5                  | 间歇构建      |
| 35  | 数据库备份及回滚   | 目前复用 Git＋静态 release；动态 DB 后新增一致备份        | 仅在动态阶段                         | 可无公开 API                           | 无→受保护回执可选        | RPO/RTO、离机恢复与版本迁移兼容                      | 1–2 静态；动态另 3–6 | 备份 I/O/磁盘 |

### 16688 官方能力：公开宣传开放 API，未拿到可执行商品数据合同

- 【店铺已观测】`https://www.16688.com.cn/shop/S777854` 匿名直接 GET 返回 200（132ms、1914 B），只有脚本壳；使用独立匿名浏览器等待渲染后确认店名为「星核AI小铺」，可看到选购指南、商品界面和订单投诉入口。没有实测结账、库存准确性、单品深链接或履约。
- 【官方已观测】`https://www.16688.com.cn/` 渲染后公开宣传「开放 API 对接」；`https://www.16688.com.cn/products` 区分自营、分销和后台一键铺货；平台商家指南（`https://haofutech.feishu.cn/docx/ESdldD1FXouYQlxdcZycXxx2nOf`）有「API 开放平台」章节。`https://www.16688.com.cn/merchant` 的公开入口在浏览器最终进入 `/merchant/login`。上述证据确认官方对外介绍了 API 能力，不等于公布了可执行商品读取契约，不等于可用导出。
- 【仍待确认】未取得可核验的商品列表/价格/库存读取接口契约、CSV/xlsx 导出说明或该商家的实际权限；也未核实认证、环境、限额、字段和更新语义。未登录、未触发订单、未调用业务 API；不从页面脚本、私有请求或第三方插件推定授权。首版保持人工维护与站外购买导航，API 自动同步不作为依赖。
- 【实施优先顺序】① 已核准单品链接/店铺入口＋人工数据和更新时间，不控制支付；② 如商家后台提供明确可授权 CSV/xlsx/JSON 导出，取得脱敏列头与少量授权样例，先做只读离线导入审核、失败拒绝、字段映射/去重；③ 只有平台给出官方合同、账户 scope、频率/缓存/使用边界，才加入只读同步；④ 订单归因、签名回调、支付和发货不纳入当前阶段，缺权限不实施，近期只看本站出站点击。
- 【启用同步的门禁】平台商品/规格稳定 ID、实际销售期/区域/币种/价格类型、库存或停售语义、查询/分页/增量、认证与速率、许可保存字段/时长、重试及状态码。授权不足就保持人工文件。错误/缺货/未授权三者不得混写；价格上次可靠值和观测时间可以保留但必须标过期，未经校验不得自动发布或把 0 当异常替代值。

### 对标苏哲：公开信息架构，不复制售价、文案或后台假设

`https://suzhe.ai/` 与公开 `help` 入口显示订阅/充值分类、选购说明、售后、兑换与风险说明；帮助中心列出「购买须知」「充值说明」「售后政策」及 ChatGPT、Claude、Gemini 等主题；其对比指南给出产品层级/适用人群的组织方式。建议借鉴的是**商品入口与购买/售后文档分开、按品牌/产品/人群组织指南、明确购买前限制**。不依据竞品自述出具真实库存、资质、市场销量、SEO 成效、价格或后台架构结论。源码、交付环境与获取来源不同，不能按竞品外观反推必须引入后端。

### 可交给下一位 AI 的实现边界（建议，并未批准）

1. **URL 与索引**：`/ai` 频道、`/ai/products`、`/ai/products/<product>`、`/ai/categories/<category>`、`/ai/guides/<slug>`、`/ai/tools/{compare,cost,choose}`。`/ai` 与非首页无尾斜杠，真实无效 slug 返回 404；过滤参数不自行生成新的可索引详情。明确开索引的页面与生产 allowlist 同步，预览默认 noindex。保留实测旧路由；301/边缘改动需独立批准。
2. **最小模型与输入源**：建议 `Product(id,slug,name,provider,categoryIds,status,summary,body,images)`；`Plan(id,productId,name,termMonths,region,entitlements)`；`Source(id,kind,displayName,verifiedAt)`；`Offer(id,planId,sourceId,externalItemId?,purchaseUrl,priceMinor?,currency,stock,observedAt,expiresAt?,state)`；`Guide(slug,title,body,relatedProductIds,publishedAt,updatedAt,sources)`；历史观测以 `(offerId,source observation ID 或 validated timestamp)` 限制重复。各数据源需要来源与观测时间，不用旧价格覆盖未知、不因故障归零、无同币种同套餐口径不算涨跌。期初建议 `src/content.config.ts` 扩结构、`src/data/catalog/` 独立内容目录，页面/工具只是消费端。存储字段仅提案。
3. **构建连接**：schema + 交叉引用/重复 slug 校验 → 来源快照发布候选 → `getStaticPaths` 与 Metadata → canonical/JSON-LD/内部链接/RSS/地图 → 现有 hot release；结构化 Product/Offer 同正文价格/时间/库存，不给证据不足的库存声明，非本地成交首选适用商品展示策略而非承诺商家交易富结果。保留已实际存在的旧站 URL；不可编造迁移目标。
4. **用户旅程**：搜索/首页发现商品 → 看到套餐、来源、更新时间、费用与状态 → 用免费工具估算/比较 → 阅读购买及售后指南 → 明确提示站外，去 16688 HTTPS 核准链接。首版不要求访客登录，不保存凭据，不提交订单。可记录受控 `purchase_link_click` 与 `product_id/offer_id/landing/source`；拒绝把 click 当成交，保留未知来源，最小化数据及保留期。合规要求另行核定。
5. **交付顺序建议**：① 内容/数据规范和主页入口、保留 URL、边缘规范改造另批；② 商品/价格/指南/比较与基本埋点；③ 有真实需求才做可信统计、历史存储/排程；④ 获官方授权后才做同步；⑤ 管理、备份、多语言等按正式功能顺序独立批准。首批验收逐页看源 HTML、主标题、正确 URL、价格与外链错误行为、robots/sitemap、移动阅读和旧站回归；一条完整可恢复的版本记录是发布门槛。

外部资料复核定位：苏哲公开首页 `https://suzhe.ai/`；帮助 `https://suzhe.ai/help`。搜索特性参考 Google 商品结构化数据指南 `https://developers.google.com/search/docs/appearance/structured-data/product`；IndexNow 仅待平台授权与正式网站核对 `https://www.indexnow.org/documentation`。以上不等于本项目已启用或保证收录。

---

## 07｜自动化部署与回滚方案

审计日期：2026-12-21（北京时间，技术证据时间另标 UTC）

**口径：**【源码】本地锁定提交；【现网】本轮只读请求或生产读回；【历史】原交付记录；【建议】未获实施授权；【待确认】缺少对应层级证据。仅本地文档可写，本轮不实施任何方案。

### 当前能复用的发布链（已验证入口，未在本轮执行）

| 项           | 当前事实                                                                                                                                                                                                                                                                                                                      |
| ------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 本地路径     | 源码在 Git；正常变更可用 Node/npm 构建 `dist` 并预览，当前正式发布不是上传本地 `dist`                                                                                                                                                                                                                                         |
| CI           | `.github/workflows/actions.yaml`：main PR/push，npm ci→`npm run check`→`npm run build`；权限 contents:read，不触发 Oracle；历史曾有全仓 100 个既有 Prettier 问题，不把历史结果当今天的状态，本轮未重跑 CI/build                                                                                                               |
| 正式入口     | `/data/reisun-website/deploy-reisun.sh` 是 3 行 shim，实际 exec `scripts/deploy-reisun.sh`，本轮只读检查，未启动入口（包括 `status`，因为其通用入口也会创建/截断锁文件）                                                                                                                                                      |
| 日常部署     | `scripts/deploy-reisun.sh:63–116`：运行身份/端口/网络/只读 mount/配置一致性，锁、分支和干净 tracked 门禁，`git pull --ff-only`；固定 commit 的 `git archive` → `docker buildx build --target static-artifact ... --output type=tar,dest=-`（生产 `SITE_ENV=production`）→ Python stage/activate 全量 HTTP，成功才清理本次 tar |
| 容器与数据库 | `Dockerfile` `hot-runtime` 与 `static-artifact` 分离；节点镜像 `node:lts`/Nginx 默认稳定标签是模板参数，未来宜固定 digest 与实际 ARM64 版本。普通内容版本不重建/重启 Nginx，不运行数据库升级；网页发布无需 SCP；启动和镜像更新是另一类变更                                                                                    |
| 发布控制器   | `scripts/static_release.py`：校验 tar 路径与成员、文件大小摘要、HTML metadata/robots/canonical、RSS/sitemap，旧哈希资产保持，原子替换 current 符号链接，`previous` 指向上版，校验实际 HTTP 状态与摘要；当前基线 80 个构件、37 页 14 条地图                                                                                    |
| 回滚         | 既有入口支持 `rollback [release-id]`，默认上一版；校验基线和候选清单、同一锁和 compare-and-swap，切回后再验证真实 HTTP。不等价于容器镜像、边缘规则或 DB 的回退                                                                                                                                                                |
| 历史履历     | 2026-11-20，一次初始导入失败保留现场，修复后首次迁移只替换官网容器一次；真实热发布、回退、恢复新版时 ID/StartedAt/重启数及 Nginx 主工作进程不变、79 HTTP 校验；未做断电、强制结束、边缘规则或 DB 故障注入                                                                                                                     |

【现网】本会话仍具备本地源码、远端读回、原授权 SSH、读取 release 和 Docker 以及工具链的条件；已验证生产读取权限，不代表本轮获准实际发布，也未以写操作验证 Git 拉取、Docker 构建、OCI/Cloudflare 管理端权限或 GitHub 部署凭据。

### 建议的未来发布及回滚顺序（不执行）

1. **提交身份固定**：只批准指定 commit 和发布主体；CI 先基线化历史格式噪声，保留 lint/类型检查和生产/预览的 HTML 差异；预览落隔离地址并 noindex，避免预览 sitemap 被提交。绑定生产允许的 AI 路由、产品结构化数据、下单链接允许表。
2. **构建／预检**：人工批准的现有发布脚本先保留；后续批准再做 CI 到制品或私网发布触发；不把 SSH 密钥、Tunnel 配置或商家凭据放进仓库/前端构件。固定工具版本、专用工作目录，桩快照和上版容量可恢复，部署锁防并发；针对 /data 和根盘额外检查构建 cache 和重跑余量。
3. **上线门禁**：构建成完整只读 release，比较 manifest、当前基线和上一版；对商品、指南、历史 /blog、旧首页／服务、robots、地图、404、schema、CSS/图像/JS 确认。公网站点仍需独立测 www/裸域、HTTP/HTTPS、path/query、noindex、边缘刷新；不能只看 loopback。首次做新动态服务需独立 Compose、账户/授权、存储、回环监听、限额和日志；不使用共享数据库写权限。
4. **失败响应**：发现错误页面、canonical/地图漂移、CTA 错链、部分内容更新或服务资源异常时停止发布；仅内容问题优先回退 `current` 到上版并验证源站与公网，保留原因和版本。若 edge 路由变更，回滚 exact rule set；若基础镜像变更，只在独立批准后恢复精确镜像/配置，不重启无关服务；出现保护状态漂移且归属不清时停止自动操作。
5. **将来 DB**：扩展迁移与旧应用兼容；一致备份、离线恢复演练、应用与数据库版本门禁先于切权威；破坏性收缩另批准。静态回滚保留价源/事件数据；不要将指针切换冒充 DB 回滚。保留至少一份离机资料和恢复手册，明确 RPO/RTO、回退时长与维护窗口所有者。

---

## 08｜待确认事项及风险清单

审计日期：2026-12-21（北京时间，技术证据时间另标 UTC）

**口径：**【源码】本地锁定提交；【现网】本轮只读请求或生产读回；【历史】原交付记录；【建议】未获实施授权；【待确认】缺少对应层级证据。仅本地文档可写，本轮不实施任何方案。

### 已闭合 vs 尚未闭合

闭合：本地/远端/生产 commit 和实际发布身份；正式 Compose 与容器挂载、Nginx 有效配置；真实 80 文件校验；三页完整无脚本 HTML；DNS/TLS 与图；30 天容器源站日志。未闭合不代表未实现；具体缺口如下。

| ID  | 优先级                 | 观察、风险或待确认                                                                                                | 谁／下一条证据                                                                                                              | 不满足时                                               |
| --- | ---------------------- | ----------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------ |
| R01 | 高（网站规范）         | HTTP/裸域/部分尾斜杠仍返回 200，canonical 仅提示；重复可造成一致性与运维问题                                      | 未来由站点管理员从 Cloudflare 管理面读取具体 Redirect Rules/Tunnel，批准后用单跳 GET 验收路径/query 和 404                  | 本轮不修改规则，生产旧站不切换                         |
| R02 | 高（业务数据）         | 16688 官方公开宣传开放 API；本商家的商品读取契约、导出能力、字段和授权未确认                                      | 商家所有者提供官方接口合同、授权范围或脱敏导出列头；不发送凭据                                                              | 首版只用人工核准报价及站外链接                         |
| R03 | 高（真实性与销售边界） | SKU 期间、地区、权益、供货模式、价格定义、税费及售后归属未形成可验证数据                                          | 业务负责人给正式清单、商品链接和发布口径，核对平台及上游使用/转售/商标规则；不宣称官方授权                                  | 缺标示未知或不发布 Offer，站外成交与投诉主体清晰       |
| R04 | 高（自定义路由）       | `/ai` 新页默认不会被现有公开路径允许；发布校验不该破坏旧 URL                                                      | 维护方先冻结公开集合、route owner、预览 noindex、旧 URL 基线                                                                | 预览不入图，新增页不误放开；不批量切站                 |
| R05 | 高（数据恢复）         | 未确认离机备份、OCI 卷保护/恢复演练；指针双切不承诺断电事务                                                       | 运维提供只读备份策略、复原证据；先定义 RPO/RTO 和资源预算                                                                   | 仅承诺已历史实测静态回退，不承诺灾难恢复               |
| R06 | 中（爬虫身份）         | 无可信真实访客地址；UA 记录可伪造；WAF/Bot 与搜索引擎站点验证未做后台核查                                         | 管理者只读提供 Cloudflare Security Events/所用 bot 规则，Search Console/Bing/百度验证摘要（无 token），区分测试 UA/官方来源 | 保持不可验证身份与索引未知；不扩大日志个人数据范围     |
| R07 | 中（资源和构建确定性） | 42 个同机构件共享负载，单次容量不是峰值；Docker 发布使用浮动基础标签、历史全仓格式失败                            | 运维给低频 /data 峰值、构建工具版本和 CI 最新运行；先以现有流程最小验证                                                     | 初期 SSG，不新增 DB/常驻服务；不开高频构建             |
| R08 | 中（上线控制面）       | Cloudflare edge 规则、Tunnel 真实 ingress、续期后台和 OCI NSG/firewall 完整端口未确认；当前证书有效不证明后续续期 | 服务管理者用现有授权只读核查以上控制面                                                                                      | 不变更现站/域名/防火墙，不据 wildcard 监听判定公网开放 |
| R09 | 中（访问质量）         | 30 天源站 404 57.16% 多为未公开/其他请求；另有 35 个 `_astro`、10 个 `/images` 404 样本；公网样本有超时           | 站点运维先核对公开页面和实际引用，按已知资产/边缘事件降噪；移动真机/CWV另测                                                 | 不把全部 404 301 到首页；不认定攻击、断站或索引失败    |
| R10 | 中（增长与归因）       | 没有本站点击/订单事件闭环；46 条搜索来源是 referrer 请求非访客/成交                                               | 业务负责人定义曝光、会话、出站点击与平台可合法回执的归因合同；统计先聚合最小化                                              | 只报可确认点击/请求，不造转化率                        |
| R11 | 中（任务权限）         | 只读 SSH 和容器/Docker 检查可用；GitHub 部署、Cloudflare 写权限未验证                                             | 下一开发阶段按目标最小授权，另提发布批准                                                                                    | 不发版不写生产；禁止输入/外传登录口令或私钥            |
| R12 | 中（定时发布）         | `publishDate` 不自动阻止未来文章；产品价格不会自动同步                                                            | 开发期为两个任务分别设计时区、发布审批、失败停用、幂等                                                                      | 保持 draft 或人工，绝不可当自动保证                    |
| R13 | 可选（站点品牌边界）   | `/ai` 是建议，星核 AI 命名、是否未来独立站、语言/覆盖市场与销量目标待正式清单                                     | 等正式滚动功能清单决定；目前无需先问或预建                                                                                  | 老站主域、历史文章及服务保留不动                       |
| R14 | 中（发布文档保密）     | 报告包含脱敏后的运维拓扑与统计，放 `docs/` 是本地交付，不表示能公开                                               | 文档所有者决定谁能访问，不将本次报告和 ZIP 推向公共仓库                                                                     | 保持未跟踪/本地；不分发原始日志、密钥路径或生产源地址  |

本轮结束条件：不创建新工程、不改产品代码/生产数据库/Nginx/DNS/Tunnel、不更新版本/停止服务/删除网站、不购买付费服务、不发起交易。后续只有提供正式功能清单并明确批准后再进入开发。现在不要求提供密码、密钥、Token、Cookie 或数据库明文。如选择对接 16688，真正需要的额外输入是官方说明或已脱敏导出样例；不阻塞静态 MVP 设计。
