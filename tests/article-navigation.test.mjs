import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as format from '../src/components/blog/format.ts';

const posts = [
  'ai-blind-evaluation-evidence',
  'docker-deployment-practice',
  'spring-boot-enterprise-architecture',
  'enterprise-digital-transformation',
  'modbus-tcp-opc-ua-integration',
  'java-industrial-collection-architecture',
].map((slug) => ({ slug, title: '原始 SEO 标题' }));

test('article titles stay consistent without rewriting the source title', () => {
  assert.deepEqual(posts.map(format.articleLabel), [
    'AI 盲测：八道答对，两次误放行',
    'Docker 镜像退回去了，旧程序却读不到订单',
    'Spring Boot 合同提交成功，审批消息却没发出去',
    '采购收了 80 件，仓库为什么记了 104 件？',
    '从 26.5 °C 到 2.65 °C，查一次重复换算',
    '断网后，采集看板上的时间为什么还在走？',
  ]);
  assert.ok(posts.every((post) => post.title === '原始 SEO 标题'));
});

test('reading links exclude self and neighbors, preserve order and keep all unique targets', () => {
  assert.equal(typeof format.readingLinks, 'function');
  const [newest, current, older, a, b] = posts;
  assert.deepEqual(format.readingLinks(current, posts, [older, a, { ...a }, newest, current, b]), {
    previous: older,
    next: newest,
    related: [a, b],
  });
  assert.deepEqual(format.readingLinks(newest, posts, [a, current]), {
    previous: current,
    next: undefined,
    related: [a],
  });
  assert.deepEqual(format.readingLinks(posts.at(-1), posts, [b, a]), { previous: undefined, next: b, related: [a] });
});
