/** Blog presentation only; keep collection dates and RSS values unchanged. */
export const formatChineseDate = (date: Date): string =>
  new Intl.DateTimeFormat('zh-CN', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    timeZone: 'Asia/Shanghai',
  }).format(date);

export const formatReadingTime = (minutes?: number): string | undefined =>
  minutes && Number.isFinite(minutes) ? `约 ${Math.max(1, Math.ceil(minutes))} 分钟阅读` : undefined;

// Article metadata, RSS and canonical page headings keep the original titles.
const teasers: Record<string, [string, string]> = {
  'java-industrial-collection-architecture': [
    'Java 工业采集系统里的连接、调度与存储',
    '采集任务跑得好好的，为什么画面上的温度还是昨天的？',
  ],
  'modbus-tcp-opc-ua-integration': [
    'Modbus TCP 和 OPC UA 如何共用一张点位表',
    '同一个温度点，寄存器里存的是整数，OPC UA 节点可能直接给出小数。两边要保留哪些原始信息？',
  ],
  'docker-deployment-practice': [
    'Docker 发布前要留好哪些回退资料',
    '旧镜像还在，能不能退回上一版？还得看配置文件和数据库改了什么。',
  ],
  'enterprise-digital-transformation': [
    '企业数字化改造怎样选第一个试点',
    '把同一份数据填进两张表的人，往往最清楚哪一步值得改。',
  ],
  'spring-boot-enterprise-architecture': [
    'Spring Boot 合同审批的事务和权限设计',
    '合同已经提交，通知却没发出去。哪些数据应该保留，哪些操作可以重试？',
  ],
  'ai-blind-evaluation-evidence': [
    '做 AI 盲测时，怎样识别误放行和假证据',
    '十个结果里八个通过。剩下两次如果放过了严重错误，单看通过率会漏掉什么？',
  ],
};
export const articleLabel = (post: { slug: string; title: string }) => teasers[post.slug]?.[0] ?? post.title;
export const articleIntro = (post: { slug: string; excerpt?: string }) => teasers[post.slug]?.[1] ?? post.excerpt;
