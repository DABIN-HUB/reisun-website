import { SITE } from 'astrowind:config';
import html from '~/vendor/calculator/index.html?raw';
import { stellarBrand } from '~/data/stellar-brand';
import { shopOpenGraph } from '~/utils/catalog/shop-social';
import { SHOP_URL } from '~/utils/catalog/links';
import { saleAmount, saleCatalog, salePrice } from '~/utils/catalog/sales';

const route = '/ai/embed/calculator';
const canonical = new URL(route, SITE.site).href;
const title = '多套餐与 API 成本计算器｜星核AI商城';
const description = '按型号参考起价或自填月费比较订阅成本，估算 API 用量并导出或分享结果。';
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

const appearance = `<style>
  :root { --paper: #fff; --panel: #fff; --ink: #101828; --muted: #475467; --line: #e1e7f0; --accent: #0057df; --action: #edf4ff; --estimate: #f5f7fb; }
  @media (prefers-color-scheme: dark) { :root:not([data-theme='light']) { --paper: #111827; --panel: #192338; --ink: #f8fafc; --muted: #becbe0; --line: #52637e; --accent: #a7c8ff; --action: #243c62; --estimate: #192338; } }
  :root[data-theme='dark'] { --paper: #111827; --panel: #192338; --ink: #f8fafc; --muted: #becbe0; --line: #52637e; --accent: #a7c8ff; --action: #243c62; --estimate: #192338; }
  main { max-width: 69rem; padding: clamp(1rem, 4vw, 2rem); }
  header { border-top: 0; padding: 0 0 1rem; }
  h1 { font-size: clamp(1.75rem, 4vw, 2.65rem); letter-spacing: -.035em; }
  #calc { display: grid; grid-template-columns: minmax(0, 6fr) minmax(0, 5fr); gap: 1rem; align-items: start; }
  #calc > section, .v4-embed-inputs { border: 1px solid var(--line); border-radius: .85rem; padding: clamp(.85rem, 3vw, 1.35rem); margin: 0; }
  #calc > section { background: var(--estimate); }
  #calc > details, #notice { grid-column: 1 / -1; margin: 0; }
  #notice:empty { display: none; }
  .input-source { color: var(--muted); overflow-wrap: anywhere; }
  html:lang(en) .input-source [lang="zh-CN"], html:lang(zh) .input-source [lang="en"] { display: none; }
  #calc .grid { grid-template-columns: repeat(auto-fit, minmax(min(100%, 8rem), 1fr)); }
  .monthly-preset { margin-top: .65rem; }
  button { color: var(--accent); }
  footer { border-top: 1px solid var(--line); padding-top: .75rem; }
  @media (max-width: 48rem) { #calc { grid-template-columns: minmax(0, 1fr); } }
</style>`;

const monthly = saleCatalog().filter(({ months, eligibility }) => months === 1 && eligibility === 'standard');
const models = [...new Map(monthly.map((item) => [item.modelId, item])).values()].map((item) => ({
  id: item.modelId,
  minor: item.priceMinor,
  zh: `${item.title} · ${salePrice(item.priceMinor)}`,
  en: `${item.title} · from ${saleAmount(item.priceMinor)}`,
}));
// The calculator creates rows on load, on shared-link navigation and when a plan is added.
// Append after its region control: the original renderer owns the first select in each row.
const presets = `<script type="module">
  const models = ${JSON.stringify(models).replaceAll('<', '\\u003c')};
  const currency = document.getElementById('currency');
  const lang = document.getElementById('lang');
  const plans = document.getElementById('plans');
  function syncPresets(defaults = false) {
    const english = lang.value === 'en';
    const cny = currency.value === 'CNY';
    for (const [index, row] of Array.from(plans.children).entries()) {
      const base = row.querySelector('[name=base]');
      let select = row.querySelector('[name=preset]');
      if (!select) {
        const label = document.createElement('label');
        label.className = 'monthly-preset';
        select = document.createElement('select');
        select.name = 'preset';
        select.append(new Option('', ''), ...models.map(model => new Option('', model.id)));
        label.append(document.createElement('span'), select);
        row.querySelector('.grid').after(label);
        base.addEventListener('input', () => { select.value = ''; });
        const fill = () => {
          const model = models.find(item => item.id === select.value);
          base.value = model ? (model.minor / 100).toFixed(2) : '';
        };
        select.addEventListener('input', fill);
        select.addEventListener('change', fill);
      }
      select.parentElement.hidden = !cny;
      select.parentElement.firstChild.textContent = english ? 'Monthly starting price' : '月卡参考起价';
      select.options[0].textContent = english ? 'Enter manually' : '手动输入';
      models.forEach((model, i) => { select.options[i + 1].textContent = english ? model.en : model.zh; });
      if (!cny && select.value) {
        select.value = '';
        base.value = '';
      }
      if (defaults) {
        const model = models.find(item => item.id === ['plus', 'pro100'][index]);
        if (model) {
          select.value = model.id;
          base.value = (model.minor / 100).toFixed(2);
        }
      }
    }
  }
  const start = () => {
    const defaults = !location.hash && models.length > 0;
    if (defaults) currency.value = 'CNY';
    syncPresets(defaults);
    if (defaults) currency.dispatchEvent(new Event('change', { bubbles: true }));
  };
  currency.addEventListener('input', () => syncPresets());
  currency.addEventListener('change', () => syncPresets());
  lang.addEventListener('change', () => syncPresets());
  document.getElementById('add').addEventListener('click', () => syncPresets());
  window.addEventListener('hashchange', start);
  start();
</script>`;

export const GET = () =>
  new Response(
    html
      .replace(/<title>[^<]*<\/title>/, metadata)
      .replaceAll('href="https://www.reisun.cn/ai/"', 'href="https://www.reisun.cn/ai"')
      .replace('href="./calculator.css"', `href="${route}/calculator.css"`)
      .replace('src="./assets/browser.js"', `blocking="render" src="${route}/assets/browser.js"`)
      .replace('</head>', `${appearance}</head>`)
      .replace('<form novalidate hidden id="calc">', '<form novalidate hidden id="calc"><div class="v4-embed-inputs">')
      .replace('<section aria-labelledby="result-title">', '</div><section aria-labelledby="result-title">')
      .replace(
        'This calculator requires JavaScript.</noscript>',
        `This calculator requires JavaScript. <a href="/ai/tools/cost#cost-formula">查看计算公式 / View the formula</a></noscript>
         <p class="input-source"><span lang="zh-CN">选择 CNY 可带入型号参考起价。地区只作标记，分享链接沿用保存的金额。实际售价以店铺为准。<a href="${SHOP_URL}" rel="nofollow noopener noreferrer" data-astro-prefetch="false" data-astro-reload data-stellar-event="store_entry_click">去店铺查看</a></span>
         <span lang="en">Choose CNY for estimated starting prices by plan. Region is a label only. Shared links retain saved amounts. <a href="${SHOP_URL}" rel="nofollow noopener noreferrer" data-astro-prefetch="false" data-astro-reload data-stellar-event="store_entry_click">去店铺查看</a></span></p>`
      )
      .replace('</body>', `${presets}<script src="/ai/stellar-events.js"></script></body>`),
    { headers: { 'Content-Type': 'text/html; charset=utf-8' } }
  );
