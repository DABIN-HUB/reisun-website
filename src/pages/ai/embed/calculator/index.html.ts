import { SITE } from 'astrowind:config';
import html from '~/vendor/calculator/index.html?raw';
import { stellarBrand } from '~/data/stellar-brand';
import { shopOpenGraph } from '~/utils/catalog/shop-social';

const route = '/ai/embed/calculator';
const canonical = new URL(route, SITE.site).href;
const title = '多套餐与 API 成本计算器｜星核AI商城';
const description = '独立计算器：用同币种与同报价口径比较订阅成本，估算 API 用量并导出或分享结果。';
const image = shopOpenGraph(route);
const imageUrl = new URL(image.url, SITE.site).href;
const metadata = [
  `<title>${title}</title>`,
  `<link rel="canonical" href="${canonical}">`,
  `<meta name="description" content="${description}">`,
  `<meta property="og:title" content="${title}">`,
  `<meta property="og:description" content="${description}">`,
  `<meta property="og:url" content="${canonical}">`,
  `<meta property="og:site_name" content="${stellarBrand.shopName}">`,
  '<meta property="og:type" content="website">',
  `<meta property="og:image" content="${imageUrl}">`,
  `<meta property="og:image:url" content="${imageUrl}">`,
  `<meta property="og:image:width" content="${image.width}">`,
  `<meta property="og:image:height" content="${image.height}">`,
  `<meta property="og:image:alt" content="${image.alt}">`,
  '<meta name="twitter:card" content="summary_large_image">',
  `<meta name="twitter:image" content="${imageUrl}">`,
  `<meta name="twitter:image:alt" content="${image.alt}">`,
].join('\n');

export const GET = () =>
  new Response(
    html
      .replace(/<title>[^<]*<\/title>/, metadata)
      .replaceAll('href="https://www.reisun.cn/ai/"', 'href="https://www.reisun.cn/ai"')
      .replace('href="./calculator.css"', `href="${route}/calculator.css"`)
      .replace('src="./assets/browser.js"', `src="${route}/assets/browser.js"`)
      .replace('</body>', '<script src="/ai/stellar-events.js"></script></body>'),
    { headers: { 'Content-Type': 'text/html; charset=utf-8' } }
  );
