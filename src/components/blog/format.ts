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

const teasers: Record<string, [title: string, summary: string, figure?: string]> = {
  'java-industrial-collection-architecture': [
    '断网后，采集看板上的时间为什么还在走？',
    '用三行轮询日志分开最近尝试和有效采样，再让一次迟到的回调检验重连逻辑。',
    'Java 采集任务与数据去向',
  ],
  'modbus-tcp-opc-ua-integration': [
    '从 26.5 °C 到 2.65 °C，查一次重复换算',
    '把面板读数、寄存器原值和 OPC UA 节点值放在同一张表里，找出谁多乘了一次倍率。',
    'Modbus TCP 与 OPC UA 点位映射',
  ],
  'docker-deployment-practice': [
    'Docker 镜像退回去了，旧程序却读不到订单',
    '用一张带两行明细的测试订单，检验镜像、配置和数据库迁移能否一起回退。',
    'Docker 发布与回退流程',
  ],
  'enterprise-digital-transformation': [
    '采购收了 80 件，仓库为什么记了 104 件？',
    '选一张分批到货的单据做试点，跟着收货凭证查余额，再推演一次退货。',
    '从业务问题到流程试点',
  ],
  'spring-boot-enterprise-architecture': [
    'Spring Boot 合同提交成功，审批消息却没发出去',
    '用 Spring Boot 的条件更新和发件表，把审批提交、请求重试和补发通知分开处理。',
    'Spring Boot 企业应用的分层与职责',
  ],
  'ai-blind-evaluation-evidence': [
    'AI 盲测：八道答对，两次误放行',
    '附件 B 写的是测试计划，评审助手却引用它批准了发布。看看这道题该怎么算分。',
  ],
};
export const articleLabel = (post: { slug: string; title: string }) => teasers[post.slug]?.[0] ?? post.title;
export const articleIntro = (post: { slug: string; excerpt?: string }) => teasers[post.slug]?.[1] ?? post.excerpt;
export const articleFigure = (slug: string) => teasers[slug]?.[2];
export const articleExample = (slug: string) => (teasers[slug] ? '模拟示例' : undefined);
export const articleAuthor = (post: { slug: string; author?: string }) =>
  teasers[post.slug] ? '小斌opc' : post.author;

// fetchPosts returns newest first. Keep every unique recommendation reachable exactly once.
export function readingLinks<T extends { slug: string }>(current: T, posts: T[], recommendations: T[]) {
  const index = posts.findIndex((item) => item.slug === current.slug);
  const previous = index >= 0 ? posts[index + 1] : undefined;
  const next = index > 0 ? posts[index - 1] : undefined;
  const seen = new Set([current.slug, previous?.slug, next?.slug]);
  const related = recommendations.filter((item) => {
    if (seen.has(item.slug)) return false;
    seen.add(item.slug);
    return true;
  });
  return { previous, next, related };
}
