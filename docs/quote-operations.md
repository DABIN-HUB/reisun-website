# 星核 AI 报价值守

生产采用**已批准源码提交 + 不可变销售批次**。不定时提交 Git。工作树中的历史 `storefront-sales.json` 只提供规格、旧锚点和首轮比较基线，不是线上价格证明。只有公开买家页完整读取、身份与购买前提匹配且仍在有效期内的记录可用。按分计算，按同档期、点数、变体及资格比较。网页标示可售不等于实际库存件数、结算或履约承诺。

## 边界

- `npm run store:check` 只读，差异可返回 1；`node scripts/storefront-sync.mjs --json --dry-run` 返回独立状态（健康候选 0，异常 2）。`npm run store:sync` 仅用于获准的离线仓库快照迁移；不要在部署工作树运行。改名、渠道或条件改变须复查公开分类与详情、更新映射与脱敏夹具，再走代码审核，不能根据金额或缺失项猜测。
- 读取器按镜像 ID 启动，非 root、临时浏览器，无主机挂载、账号或 Docker 套接字。仅 stdin 输入旧数据，stdout 返回受检结果，不执行网页文本。主机使用既有部署账号及其 Docker 授权，**非**对不可信提交的安全隔离。系统管理员必须保护该账号、批准代码、根目录入口和固定版本配置。定时写者无法跟随远端新代码；任务启动前核对 Git，锁内再次核对 current 和 SHA。保留发布脚本原有站点、容器、清单及 HTTP 门禁。
- 每整点及半点 UTC 检查；重启错过由 Persistent 补一次。网络失败退避 2/5/10 分钟，单次读限 110 秒，整轮上限 29 分钟。拦截和解析错误不重试写入。仅变化、提前截止、余期不超过 6 小时或已过期恢复才发布。UTC 有效期取来源与 24 小时上限的较早者。缺失标 UNKNOWN；不完整名单不覆盖，可信局部缺货可在旧截止内仅撤相应行。全停必须两次独立完整明确确认，不能发布空列表。
- 只有一个销售写者。`site/quotes/cycle.lock` 为内核锁，进程结束自动释放，不要删除锁文件。按内容地址不可覆盖写入；实际生效指针仍然只有 `site/current`。普通 `publish` 默认取现网批次，决不回落到仓库价格；初次迁移或现网批次已过期，须先 prepare 并显式传递摘要。后续任一改版先停 timer 并确认服务结束，在新代码上复核映射和镜像后重新固定版本。新旧规格不兼容时停止，另行审核迁移。
- 热发布 HTML 永远是无价安全页。第二次构建只输出按路由、版本、批次和摘要绑定的展示片段；不输出内部台账或当前 Offer。过期 JSON 即使还能下载也不是当前报价。线上到期时无脚本访问无需等待重建，启用脚本的页面在到期、恢复、可见及点击时复查，在线每 5 分钟重取索引。摘要不符、禁脚本或首次离线仅显示用途和查询。之前下载的离线旧文档无法由服务器追回；断网时无法即时获知提前停售，终端时钟错误或浏览器冻结亦有限制。不要将长期缓存套到报价 JSON。

## 安装与升级

仅在现有热发布主机项目目录执行，先看 `docs/static-hot-publishing.md`。需 Python 3.9+、systemd、已校时、Docker Buildx；核对账号、路径、磁盘、无同类任务。用已验收 main 完整 SHA 赋值 `EXPECTED_COMMIT` 并导出。不要把参数、私有配置、回执或日志提交。入口脚本升级会在快进后拒绝继续；回读 status、current、SHA、脚本摘要及锁，确认未切换再做下列步骤。不能重复执行已成功的发布。

```bash
set -euo pipefail
test "$(git rev-parse HEAD)" = "${EXPECTED_COMMIT:?}"
test -z "$(git status --porcelain -uno)"
export EXPECTED_COMMIT
reader="reisun-quotes:${EXPECTED_COMMIT}"
git archive "$EXPECTED_COMMIT" -- deploy/quotes.Dockerfile package.json package-lock.json scripts/storefront-sync.mjs scripts/storefront-buyer.mjs scripts/storefront-identities.json src/utils/catalog/links.ts src/data/catalog/storefront-sales.json |
  sudo -n docker buildx build --load --file deploy/quotes.Dockerfile --tag "$reader" -
QUOTE_IMAGE=$(sudo -n docker image inspect --format '{{.Id}}' "$reader")
export QUOTE_IMAGE
python3 -B scripts/quote_cycle.py dry-run
python3 -B scripts/quote_cycle.py prepare
```

检查 `observedBatch`、在售数和有效期，与买家页、人工发布前读数核对。仅在需要新批次时，把 prepare 返回的完整摘要作为 `EXPECTED_BATCH` 与 `EXPECTED_COMMIT` 同时传给 `bash deploy-reisun.sh publish`。先 `bash deploy-reisun.sh status`，核对源站与公网 `/ai/quotes.json`、分价、到期与真实浏览器，确认初次发布成功后再安装。若已有文件，先查归属及差异，仅管理同名的本项目文件；以下安装可重复执行，不创建第二个触发器。安装前检查四个单元文件和 tmpfiles 内容，不能从未受信工作树复制系统配置。

```bash
systemd-analyze verify deploy/reisun-*.service deploy/reisun-*.timer
sudo -n install -m 0644 deploy/reisun-*.service deploy/reisun-*.timer /etc/systemd/system/
sudo -n install -m 0644 deploy/reisun-quotes.tmpfiles /etc/tmpfiles.d/reisun-quotes.conf
printf 'EXPECTED_COMMIT=%s\nQUOTE_IMAGE=%s\n' "$EXPECTED_COMMIT" "$QUOTE_IMAGE" | sudo -n install -m 0600 /dev/stdin /etc/reisun-quotes.conf
sudo -n systemctl daemon-reload
sudo -n systemctl enable --now reisun-quotes.timer reisun-quote-watch.timer
systemctl list-timers --all 'reisun-*'
```

确认是否已补跑，未运行过才 `sudo -n systemctl start reisun-quotes.service`。观察下次自然触发，核对 journal 的结果、current 和公网，不以手动启动作为调度证据。`reisun-quote-watch` 每 5 分钟独立比对，不发布。用 `python3 -B scripts/quote_cycle.py status`、`systemctl show reisun-quotes.timer -p LastTriggerUSec -p NextElapseUSecRealtime` 和 `journalctl -u reisun-quotes.service -u reisun-quote-watch.service --since today` 查状态。`site/quotes/health.json` 是写者回执，`monitor.json` 是监测快照，`alerts.json` 保存最近 100 次状态变化，告警集合清空记一次恢复。连续两次失败、来源异常、两周期无心跳、余期低于两小时、全停、发布或公网异常分别处理。未接外部通知，若主机或整个调度器离线须从外部检查；不要把机器日志发送给买家。

## 故障与留存

先 `sudo -n systemctl disable --now reisun-quotes.timer`，核对正在运行的 service、锁及指针；不要中断激活、盲目重发或删锁。监测可独立保留；完整停用另停 `reisun-quote-watch.timer`。排除故障后校时、复核 SHA 和镜像、dry-run，按上面 enable 恢复。公网延迟先比对正常请求、防缓存和源站，不清 CDN。仅对已确认本次严重回归、没有自动恢复、无并发且旧制品完整安全的情况，核对 `OLD_RELEASE` 后执行一次 `bash deploy-reisun.sh rollback "${OLD_RELEASE:?}"`，随后复验 status、源站、公网。保留自动写入暂停，直到代码和生效版本重新对齐；不得恢复曾被否定的可买价格。

只自动移除本次成功构建的暂存 tar、临时写入及一次性容器。保留 current、previous、已验证回退目标、不可变资源、已发布批次、失败现场及构建日志。检查 `df -h`、`du -sh site/quotes site/releases site/.staging`；空间异常先停写，按清单逐项审核可归属的临时制品，不自动 prune 或按时间清理共享资源。
