import { apiDifferenceMicroUsd, apiRates } from './api.js';
import { comparisonPng } from './image.js';
import { currencies, parseAmountMinor, priceBases, regions } from './cost.js';
import { calculate, makeShareUrl, maxPlans, periods, readShareHash } from './share.js';

const copy = {
  title: ['订阅成本计算器', 'Subscription cost calculator'],
  language: ['语言', 'Language'],
  theme: ['主题', 'Theme'],
  auto: ['跟随系统', 'System'],
  light: ['浅色', 'Light'],
  dark: ['深色', 'Dark'],
  intro: [
    '比较同币种、同口径的月价。输入不会上传。',
    'Compare monthly prices in one currency on the same basis. Inputs are not uploaded.',
  ],
  period: ['估算周期', 'Estimate period'],
  currency: ['统一币种', 'Common currency'],
  basis: ['价格口径', 'Price basis'],
  base: ['基础价（不含费用）', 'Base price (excludes fees)'],
  allIn: ['含费价', 'All-in price'],
  plan: ['方案', 'Plan'],
  region: ['地区', 'Region'],
  price: ['输入月价', 'Entered monthly price'],
  fee: ['额外月费', 'Additional monthly fee'],
  remove: ['移除', 'Remove'],
  add: ['添加方案', 'Add plan'],
  api: ['比较 API 用量成本（可选）', 'Compare API usage costs (optional)'],
  model: ['API 模型', 'API model'],
  off: ['不估算', 'Do not estimate'],
  input: ['每月输入 Token', 'Monthly input tokens'],
  output: ['每月输出 Token', 'Monthly output tokens'],
  apiNote: [
    '按未缓存的输入和输出用量估算，不计税费或其他 API 费用。订阅额度不等于 API Token。',
    'Uses uncached input and output rates, excluding taxes and other API fees. Subscription allowances are not API tokens.',
  ],
  rate: ['官方定价', 'Official pricing'],
  inRate: ['输入', 'Input'],
  outRate: ['输出', 'Output'],
  perM: ['每百万 Token', 'per million tokens'],
  result: ['估算结果', 'Estimated costs'],
  gap: ['比最低价多', 'Above lowest cost'],
  note: ['按月价不变估算，不换汇，不代表实际报价。', 'Assumes constant monthly prices. No FX. Not a quote.'],
  invalid: [
    '请输入有效月价及费用（最多两位小数），并检查 API 用量为非负整数。',
    'Enter valid monthly prices and fees (up to two decimal places) and nonnegative whole API token counts.',
  ],
  apiTotal: ['同期 API 成本', 'API cost for the same period'],
  noDiff: ['仅对 USD 基础价显示 API 差额。', 'API differences are shown only against USD base prices.'],
  delta: ['API 成本减去方案成本', 'API cost minus plan cost'],
  share: ['复制分享链接', 'Copy share link'],
  png: ['下载 PNG', 'Download PNG'],
  embed: ['嵌入到网站', 'Embed on a website'],
  embedNote: [
    '复制代码。框架宽度随容器变化，内容可滚动。',
    'Copy the code. The frame fits its container and the content scrolls.',
  ],
  copy: ['复制嵌入代码', 'Copy embed code'],
  copied: ['已复制。', 'Copied.'],
  manual: ['无法自动复制，请手动复制选中的文字。', 'Automatic copy unavailable. Copy the selected text manually.'],
  badLink: [
    '无法读取分享链接。请输入价格开始比较。',
    'Could not read the share link. Enter prices to start a comparison.',
  ],
  noImage: ['无法生成图片。', 'Could not generate the image.'],
  brand: ['星核AI商城', 'Reisun AI Store'],
  source: ['计算器源代码', 'Calculator source code'],
};
const get = (id) => document.getElementById(id);
const field = (id) => get(id);
const query = new URL(location.href).searchParams;
let lang = query.get('lang') === 'en' ? 'en' : 'zh';
const t = (key) => copy[key][lang === 'zh' ? 0 : 1];
const opt = (value, label = value) => new Option(label, value);
const select = (id) => get(id);
const pane = get('plans');
const form = get('calc');
const shareField = get('share-text');
const embedField = get('code');
const notify = (key) => {
  get('notice').textContent = key ? t(key) : '';
};
const button = (id) => get(id);
const money = (currency, minor) => `${currency} ${(minor / 100).toFixed(2)}`;
const usd = (micro) => `USD ${(micro / 1_000_000).toFixed(6)}`;
const labels = ['CN', 'US', 'PH', 'OTHER'];
function regionLabel(region) {
  return (lang === 'zh' ? ['中国', '美国', '菲律宾', '其他'] : ['China', 'United States', 'Philippines', 'Other'])[
    labels.indexOf(region)
  ];
}
function slot(key) {
  const span = document.createElement('span');
  span.dataset.text = key;
  return span;
}
function appendRow(initial) {
  const outer = document.createElement('fieldset');
  const legend = document.createElement('legend');
  const grid = document.createElement('div');
  grid.className = 'grid';
  const region = document.createElement('select');
  region.name = 'region';
  region.append(...regions.map((id) => opt(id, regionLabel(id))));
  region.value = initial?.region ?? 'OTHER';
  const amount = (name, value) => {
    const input = document.createElement('input');
    input.name = name;
    input.value = value;
    input.inputMode = 'decimal';
    input.autocomplete = 'off';
    input.maxLength = 10;
    return input;
  };
  const base = amount('base', initial ? (initial.baseMinor / 100).toFixed(2) : '');
  const fee = amount('fee', initial ? (initial.feeMinor / 100).toFixed(2) : '0');
  for (const [key, input] of [
    ['region', region],
    ['price', base],
    ['fee', fee],
  ]) {
    const label = document.createElement('label');
    label.append(slot(key), input);
    grid.append(label);
  }
  const remove = document.createElement('button');
  remove.type = 'button';
  remove.dataset.text = 'remove';
  remove.onclick = () => {
    if (pane.children.length > 2) {
      outer.remove();
      render();
      (pane.querySelector('input[name=base]') ?? button('add')).focus();
    }
  };
  outer.append(legend, grid, remove);
  pane.append(outer);
  return base;
}
function state() {
  const basis = field('basis').value;
  const tokens = (id) => (/^\d{1,10}$/.test(field(id).value) ? Number(field(id).value) : NaN);
  return {
    months: Number(field('months').value),
    currency: field('currency').value,
    basis,
    plans: Array.from(pane.children, (row) => ({
      region: row.querySelector('[name=region]').value,
      baseMinor: parseAmountMinor(row.querySelector('[name=base]').value) ?? NaN,
      feeMinor: basis === 'base' ? 0 : (parseAmountMinor(row.querySelector('[name=fee]').value) ?? NaN),
    })),
    api: field('model').value
      ? { rateId: field('model').value, inputTokens: tokens('in'), outputTokens: tokens('out') }
      : null,
  };
}
function address() {
  const url = new URL(location.origin);
  url.pathname = location.pathname;
  url.searchParams.set('lang', lang);
  url.searchParams.set('theme', field('theme').value);
  return url;
}
function render() {
  notify();
  document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en';
  document.documentElement.dataset.theme = field('theme').value;
  document.title = t('title');
  for (const el of document.querySelectorAll('[data-text]')) el.textContent = t(el.dataset.text);
  shareField.setAttribute('aria-label', t('share'));
  shareField.hidden = true;
  embedField.setAttribute('aria-label', t('embed'));
  embedField.value = `<iframe src="${address().href.replaceAll('&', '&amp;').replaceAll('"', '&quot;')}" title="${t('title')}" width="100%" height="850" loading="lazy" allow="clipboard-write" referrerpolicy="no-referrer" style="border:0;max-width:100%"></iframe>`;
  for (const option of select('months').options) {
    option.textContent = `${option.value} ${lang === 'zh' ? '个月' : option.value === '1' ? 'month' : 'months'}`;
  }
  select('basis').options[0].textContent = t('base');
  select('basis').options[1].textContent = t('allIn');
  select('model').options[0].textContent = t('off');
  const s = state();
  for (const [i, row] of Array.from(pane.children).entries()) {
    row.querySelector('legend').textContent = `${t('plan')} ${i + 1}`;
    const remove = row.querySelector('button');
    remove.disabled = pane.children.length <= 2;
    remove.setAttribute('aria-label', `${t('remove')} ${t('plan')} ${i + 1}`);
    for (const option of row.querySelector('select').options) option.textContent = regionLabel(option.value);
    row.querySelector('[name=fee]').closest('label').hidden = s.basis === 'base';
  }
  button('add').disabled = pane.children.length >= maxPlans;
  field('in').disabled = field('out').disabled = !s.api;
  const rate = s.api && apiRates[s.api.rateId];
  get('rate').replaceChildren();
  if (rate) {
    const link = document.createElement('a');
    link.href = rate.source;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.textContent = t('rate');
    get('rate').append(
      `${t('inRate')} USD ${rate.input} / ${t('outRate')} USD ${rate.output} ${t('perM')} (${rate.checked}). `,
      link
    );
  }
  const result = calculate(s);
  const list = get('result');
  list.replaceChildren();
  const usage = get('api-result');
  usage.replaceChildren();
  get('result-note').textContent = t(result ? 'note' : 'invalid');
  button('share').disabled = button('png').disabled = !result;
  if (!result) return;
  for (const row of result.comparison.plans) {
    const li = document.createElement('li');
    const label = document.createElement('span');
    label.textContent = `${t('plan')} ${row.id} · ${regionLabel(row.region)}`;
    const total = document.createElement('strong');
    total.textContent = money(s.currency, row.totalMinor);
    const gap = document.createElement('small');
    gap.textContent = `${t('gap')}: ${money(s.currency, row.differenceFromCheapestMinor)}`;
    li.append(label, total, gap);
    list.append(li);
  }
  if (result.usage) {
    const r = result.usage;
    const total = document.createElement('p');
    total.textContent = `${t('apiTotal')}: ${usd(r.totalMicroUsd)} (${t('inRate')} ${usd(r.inputMicroUsd)} / ${t('outRate')} ${usd(r.outputMicroUsd)})`;
    const diff = document.createElement('p');
    diff.textContent =
      s.currency === 'USD' && s.basis === 'base'
        ? `${t('delta')}: ${result.comparison.plans.map((p) => `${t('plan')} ${p.id}: ${usd(apiDifferenceMicroUsd(r, s.currency, s.basis, p.monthlyMinor))}`).join('; ')}`
        : t('noDiff');
    usage.append(total, diff);
  }
}
async function copyText(from) {
  try {
    await navigator.clipboard.writeText(from.value);
    notify('copied');
  } catch {
    from.hidden = false;
    from.focus();
    from.select();
    notify('manual');
  }
}
function load() {
  const restored = readShareHash(location.hash);
  const initial = restored ?? { months: 12, currency: 'USD', basis: 'base', plans: [], api: null };
  field('months').value = String(initial.months);
  field('currency').value = initial.currency;
  field('basis').value = initial.basis;
  field('model').value = initial.api?.rateId ?? '';
  field('in').value = String(initial.api?.inputTokens ?? 0);
  field('out').value = String(initial.api?.outputTokens ?? 0);
  get('api').open = initial.api !== null;
  pane.replaceChildren();
  if (initial.plans.length) initial.plans.forEach(appendRow);
  else {
    appendRow();
    appendRow();
  }
  render();
  if (location.hash.startsWith('#calc-') && !restored) notify('badLink');
}
select('months').append(...periods.map((m) => opt(String(m))));
select('currency').append(...currencies.map((c) => opt(c)));
select('basis').append(...priceBases.map((b) => opt(b)));
select('model').append(opt(''), ...Object.entries(apiRates).map(([id, rate]) => opt(id, rate.model)));
field('lang').value = lang;
const theme = query.get('theme');
field('theme').value = theme === 'light' || theme === 'dark' ? theme : 'auto';
field('lang').onchange = () => {
  lang = field('lang').value === 'en' ? 'en' : 'zh';
  render();
};
field('theme').onchange = render;
form.addEventListener('input', render);
form.addEventListener('change', (event) => {
  if (event.target instanceof HTMLSelectElement) render();
});
form.addEventListener('submit', (e) => e.preventDefault());
button('add').onclick = () => {
  if (pane.children.length < maxPlans) {
    const base = appendRow();
    render();
    base.focus();
  }
};
button('share').onclick = () => {
  const url = makeShareUrl(address(), state());
  if (!url) return;
  const display = address();
  display.hash = new URL(url).hash;
  shareField.value = display.href;
  void copyText(shareField);
};
button('copy').onclick = () => {
  void copyText(embedField);
};
button('png').onclick = () => {
  const r = calculate(state());
  const uri = r && comparisonPng(r, lang);
  if (!uri) {
    notify('noImage');
    return;
  }
  const bytes = Uint8Array.from(atob(uri.slice('data:image/png;base64,'.length)), (ch) => ch.charCodeAt(0));
  const objectUrl = URL.createObjectURL(new Blob([bytes], { type: 'image/png' }));
  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = 'subscription-costs.png';
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(objectUrl), 30_000);
};
window.addEventListener('hashchange', load);
load();
form.hidden = false;
get('preferences').hidden = false;
