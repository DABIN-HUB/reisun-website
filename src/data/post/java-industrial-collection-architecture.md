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
<figcaption>采集日志 · Text</figcaption>

```text
07:59:55  T01  seq=81  ok       value=62
08:00:00  T01  seq=82  timeout  lastGood=07:59:55
08:00:05  T01  seq=83  timeout  lastGood=07:59:55
```

</figure>

07:59:55 读到 62 °C，随后两次读取都超时了。为什么看板却写着“08:00:05，62 °C”？

<div id="先把采到了说清楚"></div>

## 把时钟拨回最后一次成功读取

采集器每五秒读一次温度，设备没有返回自己的时间戳。网页却把接口响应时间当成了采样时间。把页面刷新得越勤，这个旧值看起来反而越新。我会让看板显示“读取超时，上次 62 °C，07:59:55”。值班人员还能看到断线前的温度，也知道现在没有新数据。

<div id="给四类职责各留一个位置"></div>

## 在 Java 里给失败留一个位置

Java 17 可以用两个记录分别装最近一次尝试和最近一次有效读数。这个简化模型里，连接刚建立、还没读成功时，温度可以缺席。

<figure class="article-sample" data-kind="code">
<figcaption>Java</figcaption>

```java
record Reading(double celsius, Instant readAt) {}
enum Result { OK, TIMEOUT, BAD_DATA }
record PointState(long sequence, Instant attemptedAt,
                  Result result, Optional<Reading> lastGood) {}
```

</figure>

驱动解码成功才替换 `lastGood`。超时只更新尝试时间、序号和结果。这里的 `readAt` 指采集器收到有效响应的时刻。如果协议还提供设备源时间，另外保存，排查两端时钟偏差时用得上。

写历史库时我会把第 82、83 次尝试写进通信记录，温度曲线留下空档。补两个 62 会把均值拉向旧读数，补两个零又凭空造出一次降温。

<div id="把现场故障限制在局部"></div>

## 一台慢设备能拖住多少点

假设十台设备共用一条轮询线程，第一台每次超时三秒，连续试三次。排在它后面的九台至少要等九秒，五秒一轮的配置已经做不到了。看日志时，可以把计划执行、实际发起、收到响应三个时刻并排放。发起得晚，去查调度队列。发起准时却迟迟收不到响应，再看连接和设备。

我的做法是按独立连接分配执行机会，同一条串行链路保持顺序。上一轮还没结束就记一次跳过，给重试设上限。写库另走有界队列，队列满时记录积压量和丢弃或落盘的结果，否则数据库卡住也会被看成设备掉线。

<div id="让运行状态可以解释"></div>

## 恢复连接后，故意让旧响应晚到

给模拟驱动安排一次乱序。第 84 次先返回 63 °C，第 82 次的迟到回调随后才到。要在同一连接代次内按点位原子比较序号，丢弃迟到的覆盖请求。重连若会重置序号，比较时还要带上连接代次。

最后停掉整个调度器。此时连超时日志都不会产生，看板仍要依据最后采样时间和约定的有效期标出过期。这个测试很容易漏掉，只拔网线测不出来。

<div id="相关方案与下一步"></div>

## 对照工位记录

上料机在 08:40 报了速度零，检测工位最后一条有效记录停在 08:30。交班时，前者可以写“停机”，后者只能写“断线，状态待核实”。

**相关资源**　[工位记录演示](/cases/industrial-iot-monitoring) · [工业接入方案](/solutions/industrial) · [设备采集服务](/services#industrial-iot) · [联系作者](/contact)

## 官方参考

- [OPC Foundation：DataValue、状态与时间][3]
- [Oracle Java 17：Record Classes][17]

[3]: https://reference.opcfoundation.org/specs/OPC-10000-4/7.11
[17]: https://docs.oracle.com/en/java/javase/17/language/records.html
