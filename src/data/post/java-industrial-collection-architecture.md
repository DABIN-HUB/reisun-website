---
publishDate: 2026-10-15T00:00:00Z
updateDate: 2026-10-16T00:00:00Z
title: 'Java 工业采集架构：先划清边界，再连接设备'
excerpt: '从设备连接、采集调度到数据质量与存储，梳理一个可维护的 Java 工业采集系统应当如何分层，以及现场异常该由谁负责。'
image: '/images/articles/java-industrial-collection-architecture.png'
imageAlt: '设备信号经过 Java 调度、解码和质量标记，形成标准化事件并进入存储应用的原创架构图'
category: '工业互联'
tags:
  - Java
  - 工业数据
  - 系统架构
author: '小斌opc 技术笔记'
draft: false
---

<figure class="article-sample" data-kind="log">
<figcaption>模拟轮询日志 · Text</figcaption>

```text
T01 seq=81 due=07:59:55 start=07:59:55 end=07:59:55 OK value=62
T01 seq=82 due=08:00:00 start=08:00:00 end=08:00:03 TIMEOUT lastGood=07:59:55
T01 seq=83 due=08:00:05 start=08:00:05 end=08:00:08 TIMEOUT lastGood=07:59:55
```

</figure>

第二行里，计划时间 `due` 和实际发起时间 `start` 相同，三秒后才在 `end` 处报超时。第三行也是如此。两轮都按时启动，等待发生在发起读取之后。此时只能定位到读取环节，不能单凭超时断定设备断电。

最后一次读到 62 °C 是 07:59:55。为什么刷新看板却看到“08:00:08，62 °C”？

<div id="先把采到了说清楚"></div>

## 把时钟拨回最后一次成功读取

这个示例里，Java 采集器每五秒读一次温度，设备没有返回自己的时间戳。对照接口返回的 `lastGood` 和页面上的时间就能发现：网页把接口响应时间当成了采样时间。把页面刷新得越勤，这个旧值看起来反而越新。我会让看板显示“读取超时，上次 62 °C，07:59:55”。值班人员还能看到断线前的温度，也知道现在没有新数据。

<div id="给四类职责各留一个位置"></div>

## 在 Java 里给失败留一个位置

Java 17 可以用两个记录分别装最近一次尝试和最近一次有效读数。这个简化模型里，连接刚建立、还没读成功时，温度可以缺席。

<figure class="article-sample" data-kind="code">
<figcaption>Java</figcaption>

```java
import java.time.Instant;
import java.util.Optional;

record Reading(double celsius, Instant readAt) {}
enum Result { OK, TIMEOUT, BAD_DATA }
record PointState(long sequence, Instant attemptedAt,
                  Result result, Optional<Reading> lastGood) {}
```

</figure>

驱动解码成功才替换 `lastGood`。超时只更新尝试时间、序号和结果。这里的 `readAt` 指采集器收到有效响应的时刻。如果协议还提供设备源时间，另外保存，排查两端时钟偏差时用得上。

按[工业接入方案](/solutions/industrial)的规则，第 82、83 次尝试只写进通信记录，温度曲线留下空档。补两个 62 会把均值拉向旧读数，补两个零又凭空造出一次降温。

<div id="把现场故障限制在局部"></div>

## 一台慢设备能拖住多少点

换一个配置：两台独立设备共用一个工作线程，T01 失败时在原线程连续试三次，T02 排在它后面。给两台设备安排同一轮任务，预期会看到这样的阻塞记录：

<figure class="article-sample" data-kind="log">
<figcaption>单线程阻塞示例 · Text</figcaption>

```text
worker=1 T01 due=08:10:00 start=08:10:00 end=08:10:09 attempts=3 TIMEOUT
worker=1 T02 due=08:10:00 start=08:10:09 end=08:10:10 attempts=1 OK
```

</figure>

T02 从计划到完成用了十秒，排队九秒，读取只占一秒。把 T02 的读取超时调大，不能让它提前开始。改用独立的执行线程再跑一轮，先检查 T02 的 `start` 是否回到计划时间附近，再查读取耗时。

我的做法是按独立连接分配执行机会，同一条串行链路保持顺序。上一轮还没结束就记一次跳过，给重试设上限。写库另走有界队列，队列满时记录积压量和丢弃或落盘的结果，否则数据库卡住也会被看成设备掉线。

<div id="让运行状态可以解释"></div>

## 恢复连接后，故意让旧响应晚到

给模拟驱动安排一次乱序。第 84 次先返回 63 °C，第 82 次的迟到回调随后才到。要在同一连接代次内按点位原子比较序号，丢弃迟到的覆盖请求。重连若会重置序号，比较时还要带上连接代次。

最后停掉整个调度器。此时连超时日志都不会产生，看板仍要依据最后采样时间和约定的有效期标出过期。这个测试很容易漏掉，只拔网线测不出来。

<div id="相关方案与下一步"></div>

## 对照工位记录

在[工位记录演示](/cases/industrial-iot-monitoring)里，把游标移到 08:40。上料机同时报了速度零和停机信号，检测工位最后一条有效记录却停在 08:30。交班时，前者可以写“停机”，后者只能写“断线，状态待核实”。

[设备采集服务](/services#industrial-iot)列出了点表字段。[联系作者](/contact)排查阻塞时，请一并保留计划、发起和结束时间，隐去现场地址。

## 官方参考

- [OPC Foundation：DataValue、状态与时间][3]
- [Oracle Java 17：Record Classes][17]

[3]: https://reference.opcfoundation.org/specs/OPC-10000-4/7.11
[17]: https://docs.oracle.com/en/java/javase/17/language/records.html
