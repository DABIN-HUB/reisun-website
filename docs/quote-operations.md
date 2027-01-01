# 固定参考起价运维（V5.9）

V5.8 及更早的店铺采集、库存同步、续期、报价告警与发布批次步骤全部废止。不要安装或启用旧 timer，不运行旧同步、探活或补跑命令。通用站点监控保留。

## 人工改价

只编辑 `src/data/catalog/starting-prices.json` 的 `prices`。`currency` 固定 `CNY`，`unit` 固定 `fen`。按唯一的 `modelId` 找到对应行，只改正整数 `priceMinor`。例如 `{"modelId":"plus","priceMinor":11000}` 显示为“¥110 起”。非整元保留两位小数，不能填元、小数或字符串。点数和 Ultra 档位分别定价；地区只描述条件。`storefront-options.json` 保存规格、适用条件和旧锚点，不保存价格。历史数据和测试夹具不参与定价。

有意调价时由复核人同步更新测试中经批准的期望值，不要从配置反推测试结果。`npm ci` 后运行 `npm run catalog:validate`、`node --test tests/*.test.mjs`、`python3 -B -m unittest discover -s tests -p 'test_*.py'`，完成正式与预览构建及各自 SEO 校验。核对 HTML、无脚本链接、地区及点数切换、移动底栏和工具估算。打开页面不得访问店铺或发出报价请求；交易入口仅为访客主动点击的买家首页。

## 发布与回退

遵循 [静态热发布手册](static-hot-publishing.md)。设计分支与 main 的同一提交通过 CI 后，核对服务器归属、版本、锁、磁盘、备份和无在途写者。确认 `reisun-quotes.timer`、`reisun-quote-watch.timer` 未安装或停用，检查同用途 cron、CI 和外部调度。保护其他任务，不删锁、不强杀。

历史下载 API 保留记录日期。旧网页增强索引和分片是内部协议，随客户端退役，不生成伪批次。V5.8 仅离线备份，不能恢复为线上版本。首次切换要求 previous 指向已校验、无报价加载器的静态制品；切换失败恢复此安全版本。以后回退也不得重启采集。复核源站与公网 HTML、链接、HTTP、索引集合和网络记录。
