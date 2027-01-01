---
publishDate: 2026-10-14T00:00:00Z
updateDate: 2026-10-16T00:00:00Z
title: 'Modbus TCP 与 OPC UA 接入：统一模型，不抹平差异'
excerpt: '接入前先确认点表、节点语义与安全边界。用同一套业务数据模型承接不同设备，同时保留协议特有的质量与诊断信息。'
image: '/images/articles/modbus-tcp-opc-ua-integration.png'
imageAlt: 'Modbus TCP 点表和 OPC UA 节点分别接入统一采集模型，保留值、质量、时间和来源的原创图'
category: '工业互联'
tags:
  - Modbus TCP
  - OPC UA
  - 工业数据
author: '小斌opc 技术笔记'
draft: false
---

设备面板是 **26.5 °C**，换用 OPC UA 后看板却只有 **2.65 °C**。正好差十倍。旧 Modbus 驱动里的 `× 0.1`，是不是又算了一遍？

<div id="接入之前先拿到完整资料"></div>

## 先在同一个时刻抄三列数

先把两条链路的配置对齐。以下是同一支探头的模拟点表，地址和类型只适用于这个例子。

| 核对项     | Modbus TCP        | OPC UA                       |
| ---------- | ----------------- | ---------------------------- |
| 地址       | HR 0032，偏移 31  | `ns=2;s=Spindle.Temperature` |
| 类型       | Int16，有符号整数 | Float，浮点数                |
| 读到的值   | 265               | 26.5 °C                      |
| 转成摄氏度 | 乘 0.1            | 已换算，直接使用             |

等面板稳定，再同时抄下面三列。若节点值和面板都为 26.5，进入看板的值才变成 2.65，就沿节点之后的转换配置找第二次乘法。

| 面板 °C | HR 0032 原始整数 × 0.1 | OPC UA 节点值 °C |
| ------- | ---------------------- | ---------------- |
| 26.5    | 265 × 0.1 = 26.5       | 26.5             |
| 30.0    | 300 × 0.1 = 30.0       | 30.0             |
| −1.5    | −15 × 0.1 = −1.5       | −1.5             |

第一行能看出倍率，最后一行还能检查符号。只在常温下读正数，Int16 写成 UInt16 也可能一直没人发现。

<div id="modbus-tcp把点表当作配置契约"></div>

## HR 0032 到底从哪里读

本例设备手册把第一个保持寄存器标为 HR 0001，驱动参数接受从零开始的偏移量。所以 HR 0032 对应偏移 31，用功能码 03 读一个寄存器。换个驱动，如果它已经替你减过一，再填 31 就会读到隔壁点。

<figure class="article-sample" data-kind="code">
<figcaption>YAML</figcaption>

```yaml
point: spindle.temperature
modbus:
  function: 3
  offset: 31
  type: int16
  scale: 0.1
  unit: degC
opcua:
  namespaceUri: urn:demo:machine
  identifier: 's=Spindle.Temperature'
  type: Float
  scale: 1
  unit: degC
```

</figure>

这是点表片段，字段名由接入程序约定。数据字节 01 09 解成十进制 265，再乘 0.1。负温那一行的 FF F1 若按无符号解释，就成了 65521。碰到几千度的温度，先查原始字节。读跨两个寄存器的浮点数时，还要单独核对高低字的顺序。

<div id="opc-ua保留节点语义和安全边界"></div>

## 节点已经给了工程值

示例中 `ns=2` 是当前会话里 `urn:demo:machine` 的命名空间索引，`s=` 后是字符串标识符。节点返回 Float 26.5，单位为 °C。这里把倍率设成 1，保留原来的 StatusCode、SourceTimestamp 和 ServerTimestamp。节点配置里保存命名空间 URI 和标识符，重新建立会话时再解析当前索引，避免换服务器后仍把 ns=2 当成同一个命名空间。

如果返回 Bad，即使值字段还带着 26.5，我也不会让它刷新有效温度。Uncertain 是否允许展示要按用途约定，至少让使用者看见质量标记。联调使用只读账户，证书信任关系由双方确认。

<div id="统一业务数据但留下诊断出口"></div>

## 切回旧驱动再看一次

两条数据可以共用业务点名，但比对期间要标明来源，分开存放。否则一条链路每五秒写 26.5，另一条写 2.65，画出来就像温度持续振荡。

我会做一次单边断线。让 OPC UA 断开，Modbus 继续读。若画面仍然显示正常，要能从记录里看出当前取值来源、切换时间和原因。两个来源都过期时停止报新值。

<div id="相关方案与下一步"></div>

## 留一行能复算的点表

在[加工中心点位演示](/cases/industrial-iot-monitoring)里展开点位详情，原始值为 780。按[设备采集服务](/services#industrial-iot)里的同一套地址规则，取偏移 31 的整数，只换算一次，结果应为 78 °C。

若还要核对断线后的数据，见[工业接入方案](/solutions/industrial)。复算不一致时，可带上脱敏的原始字节和仪表读数[联系作者](/contact)。

## 官方参考

- [OPC Foundation：DataValue、状态与时间][3]
- [Schneider Electric：Modbus 地址与编码说明][8]
- [Schneider Electric：具体设备的数据类型与字序示例][9]
- [OPC Foundation：证书验证][15]
- [OPC Foundation：OPC UA 架构与安全机制][16]
- [Schneider Electric：Modbus Security 与 TLS][18]

[3]: https://reference.opcfoundation.org/specs/OPC-10000-4/7.11
[8]: https://www.se.com/nl/en/faqs/FA168406
[9]: https://productinfo.se.com/i-o_smart_link_user_guide/doca0302-i-o-smartlink-user-guide/English/DOCA0302_Smartlink_Modbus_Plus_User_Guide_0001141942.xml/$/SLMB_Modbus_Table_Formats_0001141927
[15]: https://reference.opcfoundation.org/specs/OPC-10000-4/6.1.3
[16]: https://opcfoundation.org/about/opc-technologies/opc-ua
[18]: https://blog.se.com/industry/machine-and-process-management/2018/08/30/modbus-security-new-protocol-to-improve-control-system-security
