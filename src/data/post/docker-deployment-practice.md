---
publishDate: 2026-10-10T00:00:00Z
updateDate: 2026-10-16T00:00:00Z
title: 'Docker 部署实践：让一次发布可追溯、可配置、可回退'
excerpt: '容器启动只是发布的一部分。从镜像版本、配置与数据分离，到运行权限、健康状态和回退清单，整理应用交接前应确认的工程细节。'
image: '/images/articles/docker-deployment-practice.png'
imageAlt: '构建产物进入可追溯发布单元，再进入运行环境，并保留回退路径的原创 Docker 部署概念图'
category: '工程实践'
tags:
  - Docker
  - 工程实践
  - 系统架构
author: '小斌opc 技术笔记'
draft: false
---

<figure class="article-sample" data-kind="log">
<figcaption>模拟回退日志 · Text</figcaption>

```text
orders release=previous config=cfg-17 migration=042
GET /orders/PO-101 500
OrderQuery: Unknown column 'customer_name'
```

</figure>

新版能登录、能查订单，却没法导出。换回旧镜像，原来的订单详情也报错了。先看日志第一行：程序和配置退了，迁移编号仍是 `042`。这是回退后新增的故障，不能据此断定新版导出失败也由缺列引起。

<div id="把发布定义成一个可识别的产物"></div>

## 旧版本究竟指什么

这个例子里，新程序把客户名拆成了两列，迁移脚本顺手删掉了原列。旧镜像一点没变，变的是它读的那张表。

对照下面这份模拟发布记录，`cfg-17` 对应的数据库原本在 `041`。表中摘要仅作示意，执行时必须使用完整镜像摘要。

| 版本   | 镜像摘要节选 | 配置版本 | 数据库迁移 |
| ------ | ------------ | -------- | ---------- |
| 上一版 | a62d91       | cfg-17   | 041        |
| 候选版 | e390c8       | cfg-18   | 042        |

<div id="将镜像环境配置和业务数据分开"></div>

## 在空目录里还原一次配置

只复制 compose.yaml 到一台空机器上，很快就能发现还有哪些东西藏在原服务器上。下面的片段要求调用方明确传入镜像引用和配置路径。

<figure class="article-sample" data-kind="code">
<figcaption>YAML</figcaption>

```yaml
services:
  orders:
    image: ${ORDERS_IMAGE:?missing image digest}
    volumes:
      - type: bind
        source: ${ORDERS_CONFIG:?missing config path}
        target: /app/config.yml
        read_only: true
    ports:
      - '127.0.0.1:18080:8080'
```

</figure>

`ORDERS_IMAGE` 填仓库名加完整的 `@sha256` 摘要。这里的插值只检查缺值，发布脚本还得核对摘要。用 `docker compose config --quiet` 检查配置能否解析，另外确认挂载源是可读文件。交接记录只保存密钥引用和恢复方式。就[升级维护](/services#system-upgrade)问题[联系作者](/contact)时，请提供版本组合和脱敏报错，不要发送生产配置。

<div id="给运行环境设定清楚的边界"></div>

## 给演练留一套隔离数据

端口只绑定回环地址，应用仍然可能访问外部数据库。演练前把连接指向脱敏副本，隔离消息和邮件出口。尤其要检查应用启动时会不会自动跑迁移，否则刚启动候选容器，旧版验证用的表就已经变了。

<div id="区分启动就绪和业务可用"></div>

## 把导出放进发布检查

预先放一张带中文客户名和两行明细的测试订单。等应用就绪后，以普通业务账号导出这张单，打开文件检查客户名、行数和金额。只看容器状态或首页返回码，根本走不到报错那段查询。

<div id="回退不只是切换旧镜像"></div>

## 迁移 042 可以分两次做

第一版保留原列，添加新列并回填。过渡期间新程序写入时同步维护原列，旧程序写入后也要有补齐新列的办法。用新程序创建一张订单，再切回旧程序导出它。反过来也试一次。等回退窗口结束、确认没有旧实例依赖原列，再安排删列。

如果已经删列，回退就要多走几步。以下按隔离演练说明，不能直接拿旧备份覆盖现库：

1. 暂停订单写入和同步任务，记录最后一笔已提交的订单，保留当前库的可恢复副本。
2. 在副本上核对迁移记录和实际列名。若能无损重建 `customer_name`，用补丁恢复兼容列并回填，逐笔比对发布前后的订单。若拆列已丢失原文，就要从备份和增量记录核对；缺了记录先停在这一步。
3. 在修复后的副本上配对旧镜像和 `cfg-17`，验证查询、导出和新建。记录实际补丁版本，不能把修过的 `042` 改标成 `041`。
4. 核对新增订单无遗漏、读写验证通过后，再由发布负责人按批准的方案切换、恢复写入。若旧版仍报错，保留写入暂停状态，交由维护人处理。

<div id="相关方案与下一步"></div>

## 用哪张单做演练

按照[企业应用方案](/solutions/enterprise)的逐批对账规则，选[采购单示例](/cases/enterprise-erp)里的 PO-101。让新版写、旧版读，再让旧版写、新版读。两份导出都应能找到客户名和 50 件、30 件两行明细。只剩一行 80 件，即使总数没错，也不能算回退验证通过。

## 官方参考

- [Docker Compose：启动顺序与就绪条件][4]
- [Docker Compose：secrets 的使用边界][5]
- [Docker Compose：变量插值][6]
- [Docker Engine：容器重启策略][7]
- [Docker：构建最佳实践与镜像摘要][13]
- [Docker Compose：容器环境变量][14]

[4]: https://docs.docker.com/compose/how-tos/startup-order
[5]: https://docs.docker.com/compose/how-tos/use-secrets
[6]: https://docs.docker.com/compose/how-tos/environment-variables/variable-interpolation
[7]: https://docs.docker.com/engine/containers/start-containers-automatically
[13]: https://docs.docker.com/build/building/best-practices
[14]: https://docs.docker.com/compose/how-tos/environment-variables/set-environment-variables
