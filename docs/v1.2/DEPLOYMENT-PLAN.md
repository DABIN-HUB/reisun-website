# V1.2 甲骨文 ARM64 发布及回滚

**仅候选验证及开发分支；未合并 main、覆盖生产、修改 DNS／Cloudflare 或 Nginx。**

继续用 Dockerfile 的 `static-artifact` 阶段，从完整 Git 提交归档构建 `linux/arm64`，使用原有 lockfile。生产保留经核对的 `compose.prod.yaml`、只读 `site` 父目录挂载和 Nginx `site/current` 读取方式；不使用通用 Compose 替换现网配置。保留共享的内容哈希资产和上一版本。

上线需获得独立授权。先核对批准的远端 `main` 完整 SHA、服务器架构、磁盘、既有容器/挂载/配置摘要、当前和上一发布 ID。正式命令保留精确 SHA、制品结构、SEO、资源和实际 HTTP 门禁，不跳过失败项。回滚后复核旧指针、旧页及静态资源，并核对 Nginx 容器身份、启动时间和重启次数。

```bash
cd /data/reisun-website
bash ./deploy-reisun.sh status
EXPECTED_COMMIT='<批准且与远端 main 一致的完整 SHA>' bash ./deploy-reisun.sh publish
bash ./deploy-reisun.sh status
```

必要时按发布前核对的具体版本回滚：

```bash
cd /data/reisun-website
bash ./deploy-reisun.sh rollback '<发布前核对的上一 release-id>'
bash ./deploy-reisun.sh status
```

候选构建可用 `git archive --format=tar <SHA> | docker buildx build --platform linux/arm64 --target static-artifact --output type=tar,dest=<本地候选制品> -`。不在本轮启动生产切换或提交搜索通知。

## 隔离演练证据

在本地用 Buildx 的 `linux/arm64` 构建导出静态产物；用 WSL 的临时站点、回环 HTTP 服务和实际控制器完成 V1.1 → 候选 → V1.1 → 候选。校验旧版首页和共享资源的内容哈希，并验证错误 canonical、缺失或多余地图条目、缺失资产、发布锁、清单不符均阻挡发布。此演练不验证甲骨文在线容器身份、边缘 TLS 或生产变更。
