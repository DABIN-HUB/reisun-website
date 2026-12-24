import { SITE, METADATA } from 'astrowind:config';
import { stellarBrand } from '../../data/stellar-brand';
import { publicCatalog, publicDataPaths } from './public-data';

const url = (path: string) => new URL(path, SITE.site).href;
const link = (path: string, title: string, note: string) => `- [${title}](${url(path)}): ${note}`;

export function machineGuide(now: Date, full = false) {
  const { dataVersion, items } = publicCatalog(now);
  const dates = [...new Set(items.map((item) => item.verifiedAt))].sort();
  const lines = [
    `# ${SITE.name} · ${stellarBrand.shopName}`,
    '',
    '> 软件开发与工业数据采集服务，以及独立的 AI 订阅选购、商城参考报价与成本比较。',
    '',
    '## 软件开发与技术服务',
    '',
    link('/', SITE.name, String(METADATA.description)),
    link('/services', '服务范围', 'Java 软件定制、业务应用及系统集成。'),
    link('/solutions', '行业方案', '软件和工业数据采集的应用场景。'),
    link('/blog', '技术文章', '开发、工业通信和项目实践。'),
    link('/cases', '项目案例', '查看公开案例。'),
    link('/contact', '联系与需求沟通', '通过官网入口联系。'),
    '',
    '## AI 订阅选购',
    '',
    link('/ai', stellarBrand.shopName, '商城首页及套餐入口。'),
    link('/ai/products', '商品目录', '商品规格、购买资格、参考报价及库存口径。'),
    link('/ai/guides', '购买指南', '下单、续费和账号安全说明。'),
    link('/ai/tools/compare', '套餐对比', '按套餐、地区及规格比较公开商品。'),
    link('/ai/tools/cost', '订阅成本估算', '由输入和参考月费估算周期费用，不是结算价。'),
    '',
    '## 公开数据',
    '',
    link('/ai/data', '数据接口说明', '数据来源、单位和限制。'),
    link(publicDataPaths.catalog, '商品目录 JSON', `版本 ${dataVersion}；${items.length} 条已观测商品。`),
    link(publicDataPaths.prices, '参考报价 JSON', '与商品目录使用同一快照。'),
    link(publicDataPaths.schema, 'JSON Schema', '版本及公开字段约束。'),
    link('/ai/data/history', '价格历史说明', '同口径历史与使用限制。'),
    link(publicDataPaths.history, '价格历史 JSON', '保留实际观测时间；单次观测不构成趋势。'),
    '',
    dates.length ? `报价观测时间（UTC）：${dates.join('、')}。` : '当前构件没有可公开的已观测报价。',
    '金额使用货币最小单位，CNY 按分计。报价来自商城观测，不代表供应商官方定价、当前可购或结算金额。',
    '使用时请同时引用商品规格、购买资格、来源和观测时间。不得将未知库存理解为有货。',
    '本文件供查阅，不承诺搜索排名、收录或 AI 引用。',
  ];
  if (full) {
    lines.push(
      '',
      '## 数据使用规则',
      '',
      '- 商品由长期稳定的 `id` 区分；名称或价格相同不表示商品相同。',
      '- 仅在同币种、地区、套餐、期限、交付方式及资格可比时比较价格。',
      '- `verifiedAt` 是观测时刻；`priceValidUntil` 是已知有效截止时间，空值不是有效承诺。',
      '- `stockStatus` 为上次观测口径；具体库存与购买条件以原店铺为准。',
      '- 订阅与 API 用量计费是不同口径，订阅报价不包含 API 额度。',
      '- 已付款、退款和交易纠纷请联系原购买渠道。',
      '',
      '## 商品索引',
      '',
      ...items.map((item) => `- [${item.id} ${item.productName}](${item.detailUrl})`)
    );
  } else {
    lines.push('', '## Optional', '', link('/llms-full.txt', '扩展索引', '包含数据使用规则及商品索引。'));
  }
  return new Response(lines.join('\n') + '\n', { headers: { 'content-type': 'text/plain; charset=utf-8' } });
}
