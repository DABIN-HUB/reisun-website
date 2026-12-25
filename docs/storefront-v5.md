# REISUN V5 发布前核对

商城继续使用静态构建。目录、首页、帮选和对比共用 `src/data/catalog/storefront-sales.json`，历史档案不参与定价。构建时排除超过 24 小时的销售快照；已生成的 HTML 不会在用户浏览时自行刷新。

## 同步买家页

在有 Chrome 的开发机和独立发布工作树执行。Node 版本见 package.json。如系统没有默认 Chrome，指定环境变量 CHROME_PATH 为本机 Chrome 或 Edge 可执行文件绝对路径。

1. `npm ci` 后运行 `npm run store:check`。读取公开的店铺首页，列出差异，金额为分。差异、过期或读取失败都返回非零。脚本不会登录、读取个人浏览器资料、点选商品、修改店铺或提交订单。
2. 浏览器成功读到完整商品清单时，核对变化，再用 `npm run store:sync` 写入本地快照。复查 Git 差异，并再次执行 `npm run store:check`。不要手工延长有效期。若同名商品条件或地区发生变化，同步前先核对详情与台账。
3. 去掉空格并做 NFKC 规范化的完整商品名经 SHA-256 映射到已核对 SKU。缺货退出销售，缺失项标为 UNKNOWN。若页面被拦截、计数不符、商品重复、新增或改名，停止写入。先在买家页确认地区、周期、渠道和购买条件，用脚本报告的标识补充 scripts/storefront-identities.json 与对应销售记录，再同步。不能仅按金额识别。
4. 运行 `npm run check`、`npm run check:stellar-style`、`npm run catalog:validate` 和 `npm run test:catalog`。以 SITE_ENV=production 构建后执行 `npm run test:seo -- production dist`。与基线核对 44 个可索引页面和 71 个 HTML（含新增 noindex 订单帮助）。确认商城在售数量与本轮同步一致。仅在用户授权部署后交付正式构建。
5. 预览模式延续原项目 Plus 110 元示例覆盖，不向生产发布预览目录。若库存变化须重新同步和构建。脚本未配置定时发布。

## 验收入口

- 官网首页、/solutions/industrial、/cases/industrial-iot-monitoring、/contact。检查移动菜单、切换模拟工位、微信和需求提纲复制。
- /ai、/ai/products、/ai/chatgpt-plus。核对快速分类、组合筛选、清除、浏览器后退、地区价格和购买资格。外跳到买家首页后选择相应规格，不自动下单。
- /ai/order-help 直接前往查单页。原 Plus 到账指南仍可访问。购买点击沿用站内 stellar:conversion 事件，只表示点击，无付费结果或个人资料。
