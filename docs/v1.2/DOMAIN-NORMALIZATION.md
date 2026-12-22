# V1.2 域名规范化（T21，待审批）

目标：对公开页面，将裸域 HTTP、裸域 HTTPS、`www` HTTP 一次性重定向到 `https://www.reisun.cn` 的相同路径与查询串。`www` HTTPS 不命中规范化规则。本文仅记录只读基线和待审方案；未更改 DNS、TLS、Cloudflare、源站或应用配置。

## V1.1 现网实测

2026-12-22 11:22–11:24（北京时间），匿名 GET，逐跳记录状态和 `Location`，未自动跨出两域。`Q` 表示原样的 `?seo_audit=1&source=domain&dup=%2f&dup=&plus=a+b`。下表是**不使用环境代理**的观察；`200（终止）` 表示首个 HTTP 响应为 `200`，无 `Location`、无后续跳转，不代表已完成规范化。

| 输入                    | `/` 的完整观察链                                                 | `/ai/products` + Q 的完整观察链                         |
| ----------------------- | ---------------------------------------------------------------- | ------------------------------------------------------- |
| `http://reisun.cn`      | `http://reisun.cn/` → `200`（终止）                              | `http://reisun.cn/ai/products` + Q → `200`（终止）      |
| `https://reisun.cn`     | 首次超时，无 HTTP；独立重试 `https://reisun.cn/` → `200`（终止） | `https://reisun.cn/ai/products` + Q → `200`（终止）     |
| `http://www.reisun.cn`  | `http://www.reisun.cn/` → `200`（终止）                          | `http://www.reisun.cn/ai/products` + Q → `200`（终止）  |
| `https://www.reisun.cn` | `https://www.reisun.cn/` → `200`（终止）                         | `https://www.reisun.cn/ai/products` + Q → `200`（终止） |

- 环境代理通道：四个 HTTPS 请求均直接 `200`、无 `Location`；四个 HTTP 请求均显示 `503`、无 `Location`。该通道的 `503` 不作为生产响应结论；直连对应四个 HTTP 请求均为 `200`。
- 裸域 HTTPS 两个样本虽返回 HTML canonical（分别为 `https://www.reisun.cn/`、`https://www.reisun.cn/ai/products`），但 HTML canonical 不是重定向。当前没有经过跳转的样本；不能用该基线证明跳转中的路径/查询保留或上线后无循环。
- 本机及 Cloudflare、Google 公共 DoH 均观测到两域的 A/AAAA（Cloudflare 裸域 A 首次失败，补测成功），域区的公开 NS 属于 Cloudflare。以各自原主机名和 SNI 直连，两域的证书均通过默认信任库验证；公开证书覆盖 `reisun.cn` 和 `*.reisun.cn`。公开响应含 Cloudflare 标识，但这些信息不证明源站平台或控制台中的当前规则。
- `https://www.reisun.cn/robots.txt` 声明 `https://www.reisun.cn/sitemap-index.xml`，索引指向 `https://www.reisun.cn/sitemap-0.xml`。该子地图有 26 个唯一 URL，全部为 `www` HTTPS；12 个 AI URL 均为 `200`、自指 canonical。查询和目录尾斜杠抽样均为 `200`，canonical 指向无查询、无尾斜杠的 `/ai/products`；不把路径整形纳入本条域名规则。

## 更安全的一跳方案（仅设计）

1. 由域区管理员确认两域均由 Cloudflare 代理、证书和 HTTPS 端点可用，并在授权后查看现有 Single/Bulk Redirects、Page Rules、Workers、Always Use HTTPS、URL Normalization 及源站跳转。保存当前规则及顺序的回滚记录；不盲改 DNS、证书、加密模式或全域 HTTPS 开关。在可用的测试域区或经授权的测试窗口使用 Trace 和真实 GET，确认没有规则先把裸域 HTTP 跳向裸域 HTTPS，也没有 www 回跳。若已有域级策略覆盖本规则，先确定责任与影响，不为消除一跳而关闭其他站点的保护。
2. 审核一条 Cloudflare **Single Redirect**（控制台 Redirect Rule）：精确主机，不用通配子域，不从请求拼接目标主机。HTTPS www 不进入匹配。优先用临时 `302` 验证，审批后只把状态改为 `301`；`301` 可能被客户端缓存。先确认两个主机上没有依赖原 scheme/host 的写入、Webhook 或有签名的回调；未经单独评审，不对这类请求强制使用可能改变方法的 `301`。

   **Custom filter expression**

   ```text
   (http.host eq "reisun.cn") or (http.host eq "www.reisun.cn" and not ssl)
   ```

   **Dynamic target URL expression**

   ```text
   concat("https://www.reisun.cn", raw.http.request.uri.path)
   ```

   启用 **Preserve query string**；不要把查询串再拼进目标表达式。`raw.http.request.uri.path` 避免前序改写污染，但 Cloudflare 仍可能做基础规范化；转义、大小写及查询值是否原样保留，以真实 `Location` 验收，不作字节保留承诺。查询仍可用于访问，HTML canonical 继续指向不带跟踪参数的规范 URL。

3. 若无 Cloudflare 边缘执行权限或不能确认现有规则顺序，保持不变。用已确认的托管层实现等价规则须单独授权；不要叠加多个重定向层。回滚时恢复该规则的先前状态与顺序，不改其他规则、DNS、MX/TXT 或证书；用新客户端验证，不能假设已缓存的 `301` 会立即消失。

## 上线验收（本次未上线）

| 用例                                                                  | 通过条件                                                                                                                                                                                                                     |
| --------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 四入口 × `/`、`/ai/products` + Q、`/services?seo_audit=1&source=apex` | 前三种非规范入口首跳 `301`（试运行 `302`），`Location` 精确为 `https://www.reisun.cn` + 完整路径/查询串；下一跳 `200`，无第三跳或循环。HTTPS www 直接 `200`，无规范化 `Location`。                                           |
| 保真与路径兼容                                                        | 校验重复键、空值、原顺序、`+`、`%2f`（以及经确认安全的编码路径样本）。覆盖有/无尾斜杠、历史指南、`robots.txt`、sitemap 和 RSS；不由域名规则改写路径或把所有 URL 跳到首页。若其他层再整形，单列第二跳并阻止「一跳」验收通过。 |
| 不存在的 URL                                                          | 保留路径，非规范入口至多一跳后仍为 `404`；规范入口直接 `404`。不返回首页 `200`。                                                                                                                                             |
| SEO 与范围回归                                                        | 重跑 canonical、robots、X-Robots-Tag、子地图和有限 UA 对照；既有规范页面与相关子域无意外变更。HTTPS 三项检查包括证书验证、主机名验证和最终响应；在独立网络复测。                                                             |

首跳用匿名、无 Cookie 的 GET 检查，保留原始 `Location`，不要只看 `curl -L` 的最终状态。例如：

```bash
curl -q --noproxy '*' --silent --show-error --path-as-is --max-time 10 \
  -o /dev/null -D - 'http://reisun.cn/ai/products?seo_audit=1&source=domain&dup=%2f&dup=&plus=a+b'
```

手动访问允许的目标并核对下一跳；以已访问 URL 集和最大跳数防回环。不要把未经筛选的响应头保存或发布。在原生 Windows `curl.exe` 使用 `-o NUL` 代替 `/dev/null`。DNS/TLS 超时导致拿不到首跳时，标为未验证，不算通过。

### Cloudflare 参考

- [Single Redirects settings：动态目标、状态码与查询保留](https://developers.cloudflare.com/rules/url-forwarding/single-redirects/settings/)
- [Rules：规则评估顺序、终止操作与原始字段](https://developers.cloudflare.com/ruleset-engine/about/rules/)
- [原始路径字段与规范化限制](https://developers.cloudflare.com/ruleset-engine/rules-language/fields/reference/raw.http.request.uri.path/)
- [`ssl` 字段](https://developers.cloudflare.com/ruleset-engine/rules-language/fields/reference/ssl)
