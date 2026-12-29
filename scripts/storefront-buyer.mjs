// Only the public shop grid, its category filters and the selected product description.
import { createHash } from 'node:crypto';
import { chromium } from 'playwright-core';
import { SHOP_URL } from '../src/utils/catalog/links.ts';
import identities from './storefront-identities.json' with { type: 'json' };

// Pin the full reviewed description (including fulfillment tags), not just a few keywords.
// Changes to conditions under the same name require another buyer-side review.
export const reviewedDetails = {
  'plus-ph-account': '7205f31bdb6d1bd868f386007807247a8a52dc6e5422afe27f03ea7780455ea3',
  'plus-us-ios': 'd945df92550776c4ed26cb2c8f803fa1a2a72b885a2485f8fff862209f3fd83b',
  'pro100-se-code': '5887f2620dbe3857184f211d7d8f89d1f8623df9e4006a945e1e8e5dbddfa01f',
  'pro100-ph-code': '6b9ec24d7fb6c14f31e128e14807b1a14cf75015604a1b9ab38bfb1bdd83f205',
  'pro100-cl-code': '85b3f6675b2bc11fc091e23c2107125846edbabfb4faae55f9a84a21d71a39df',
  'pro200-ph-code': 'fe654a93dc70e715de08d39a1905c3a9135d73b4ac901d7c3de3ad46378613b1',
  'pro500-cl-card': 'b46d25f1c3837470da6a00e5e265811e504a1ea942424a0067879eeec7cd8ea8',
  'codex-250': '631578558fe696a977ed1b78bcd092c98887624fe28c70767f8214075a15f609',
  'go-account': 'bc0cab031842f025a021704860b8f7508cac7ad03a126df962e087d5947d21a8',
  'codex-500': '00df8586342476bdf2b28d708ccffe9d36051388f78b06c866603e6096d78c17',
  'codex-2500': 'f668ed43d114c068e358ef15cc4bc6c039683c204389e7ee6ad17ec84bdcda21',
  'gro-premium-card': 'bd32d80180f7194eb800d672fef8be7240bb3c80637f5f81c5ab9dd1f1000f90',
  'go-ph-card': 'bd32d80180f7194eb800d672fef8be7240bb3c80637f5f81c5ab9dd1f1000f90',
  'gro-plus-card': '4f040d8bdc6bf52d7f67cb7cdb90947cba7cbd1a0c286c80c1218781c997ebf5',
  'go-eg-card': 'bd32d80180f7194eb800d672fef8be7240bb3c80637f5f81c5ab9dd1f1000f90',
  'pro100-us-ios': 'd945df92550776c4ed26cb2c8f803fa1a2a72b885a2485f8fff862209f3fd83b',
  'gemini-pro-ios': '5334763eb05c4a9e23d2a3cf603996203a4ab82a2fee8ca01bac5badab4c3988',
  'codex-1000-ph': 'e171107489eac49a918ccc696e7bfe88c547f7dac0e1d9a0252e7e7d32c19b5a',
  'gemini-ultra-200': 'bb9e062c092b5dbd2c4b9892d935b2e520e8fb2e2cd759edfedf7c3b27ee3b4d',
  'gemini-ultra-5x': 'cb2c5e8a9dbfe66cb2db628a8c1a195d641681b610bb03b620647a0a8e7504b5',
  'pro200-us-ios': '270b213aaa2b7bb806595ad0e87e86ec315ebf9ca88308c9ec6f6e12487ae91a',
};
export const categoryByTier = {
  plus: 'Plus 月卡｜菲区 / 美区',
  pro100: 'Pro100 月卡｜美区 / 菲区 / 智利 / 瑞典',
  pro200: 'Pro200 月卡｜美区 / 菲区',
  pro500: 'Pro500 月卡｜智利',
  go: 'Go 月卡｜菲区 / 埃及 / 其他',
  codex: 'Codex 编程点数（非月卡）',
  'gemini-pro': 'Gemini｜Pro / Ultra',
  'gemini-ultra': 'Gemini｜Pro / Ultra',
  'gro-premium': 'Gro 月卡｜Plus / Premium',
  'gro-plus': 'Gro 月卡｜Plus / Premium',
};
export class BuyerError extends Error {
  constructor(status, reason, key) {
    super(reason);
    this.status = status;
    this.key = key;
  }
}
export function checkSource({ url, httpStatus, blocked }) {
  if (url !== SHOP_URL || blocked || [401, 403, 429, 567].includes(httpStatus))
    throw new BuyerError('source', 'shop-or-access');
  if (httpStatus !== 200) throw new BuyerError(httpStatus >= 500 || httpStatus === 408 ? 'network' : 'source', 'http');
}
const digest = (text) => createHash('sha256').update(text.normalize('NFKC').replace(/\s+/gu, '')).digest('hex');
export const validPrice = (price) => Number.isSafeInteger(price) && price > 0 && price <= 100_000_000;
const unavailableLabels = new Set(['缺货', '售罄', '已售罄', '已下架', '停售']);
// An explicit denial is independent of the price field and other cards' validity.
export function deniedFromCards(rows) {
  const ids = new Set();
  for (const raw of rows) {
    const [label, name] = raw.trim().split(/\r?\n/, 2);
    if (!name || !unavailableLabels.has(label.trim())) continue;
    const id = identities[digest(name)];
    if (id) ids.add(id);
  }
  return [...ids];
}
export function parseCard(raw) {
  const lines = raw
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean);
  const unavailable = unavailableLabels.has(lines[0]);
  if (unavailable) lines.shift();
  const [name, price, paid] = lines;
  if (!name || !price || lines.length > 3 || (paid && !/^\d+人付款$/.test(paid)))
    throw new BuyerError('incomplete', 'card-layout');
  const match = /^¥\s*(0|[1-9]\d*)(?:\.(\d{1,2}))?$/.exec(price);
  if (!match) throw new BuyerError('invalid', 'currency-or-price');
  const priceMinor = Number(match[1]) * 100 + Number((match[2] ?? '').padEnd(2, '0'));
  if (!validPrice(priceMinor)) throw new BuyerError('invalid', 'price-range');
  return { key: digest(name), priceMinor, availability: unavailable ? 'OUT_OF_STOCK' : 'IN_STOCK' };
}

export function groupCards(rows, groups) {
  const byName = new Map();
  const labels = new Set();
  for (const { name, count, rows: members } of groups) {
    if (!name || labels.has(name) || count !== members.length) throw new BuyerError('incomplete', 'group-count');
    labels.add(name);
    for (const raw of members) {
      const card = parseCard(raw);
      if (byName.has(card.key)) throw new BuyerError('incomplete', 'duplicate-member');
      byName.set(card.key, { ...card, group: name });
    }
  }
  if (byName.size !== rows.length) throw new BuyerError('incomplete', 'group-total');
  return rows.map((raw) => {
    const { key, priceMinor, availability } = parseCard(raw);
    const entry = byName.get(key);
    if (!byName.delete(key) || entry.priceMinor !== priceMinor || entry.availability !== availability)
      throw new BuyerError('incomplete', 'group-mismatch');
    return entry;
  });
}

const categorySelector = '.cat-grid > button.cat-card[type="button"]:visible';
const cardSelector = '.goods-grid > button.goods-card[type="button"]:visible';
async function checkPage(page) {
  const blocked = await page.evaluate(() => {
    const challenges = document.querySelectorAll('[class*="captcha" i],iframe[src*="captcha" i],[id*="challenge" i]');
    return (
      [...challenges].some((e) => e.getClientRects().length) ||
      /验证码|人机验证|安全验证|访问受限|captcha|access denied/i.test(document.title) ||
      (!document.querySelector('.cat-grid') &&
        /验证码|人机验证|安全验证|访问受限|captcha|access denied/i.test(document.body?.innerText.slice(0, 300)))
    );
  });
  checkSource({ url: page.url(), httpStatus: 200, blocked });
}
async function grid(page, denied) {
  await checkPage(page);
  const section = page.locator('section:visible').filter({ has: page.locator('.cat-grid') });
  if ((await section.count()) !== 1 || (await section.locator('.goods-grid:visible').count()) !== 1)
    throw new BuyerError('incomplete', 'grid');
  const pagers = section.locator('.pagination:visible,[class*="pager"]:visible,[aria-label*="分页"]:visible');
  const more = section.getByText(/^(?:下一页|加载更多|查看更多商品|更多商品)$/);
  const cards = section.locator(cardSelector);
  const rows = await cards.allInnerTexts();
  for (const id of deniedFromCards(rows)) denied.add(id);
  if (
    (await pagers.count()) ||
    (await more.count()) ||
    (await section.locator('.goods-grid > *:visible').count()) !== (await cards.count())
  )
    throw new BuyerError('incomplete', 'pagination-or-layout');
  return rows;
}

async function select(button) {
  if (
    !(await button.evaluate(
      (e) => !e.form && e.type === 'button' && !e.disabled && e.getAttribute('aria-disabled') !== 'true'
    ))
  )
    throw new BuyerError('incomplete', 'inactive');
  if (!(await button.evaluate((e) => e.classList.contains('active')))) await button.click({ timeout: 3000 });
  if (!(await button.evaluate((e) => e.classList.contains('active')))) throw new BuyerError('incomplete', 'selection');
}

// Keep rows/count available for the original local inspection workflow.
export async function readBuyerPage(page, denied = new Set()) {
  const categories = page.locator(categorySelector);
  await categories
    .first()
    .waitFor({ timeout: 12000 })
    .catch(async () => {
      await checkPage(page);
      throw new BuyerError('incomplete', 'missing-categories');
    });
  await checkPage(page);
  // The category skeleton can become visible before the buyer grid exists.
  // Wait for the real listing, then still require the complete grouped census.
  await page
    .locator(cardSelector)
    .first()
    .waitFor({ timeout: 12000 })
    .catch(async () => {
      await checkPage(page);
      throw new BuyerError('incomplete', 'missing-listing');
    });
  const rows = await grid(page, denied);
  const labels = (await categories.allInnerTexts()).map((text) => {
    const m = /^([^\n]+)\n共\s*(\d+)\s*种商品$/.exec(text.trim());
    if (!m) throw new BuyerError('incomplete', 'category-layout');
    return { name: m[1], count: Number(m[2]) };
  });
  const [{ name, count }, ...groups] = labels;
  if (
    name !== '全部分类' ||
    !(await categories.first().evaluate((e) => e.classList.contains('active'))) ||
    count > 500 ||
    labels.length > 100
  )
    throw new BuyerError('incomplete', 'not-all');
  if (!count || count !== rows.length || groups.reduce((n, g) => n + g.count, 0) !== count)
    throw new BuyerError('incomplete', 'total');
  const cards = page.locator(cardSelector);
  const details = new Map();
  for (const [i, raw] of rows.entries()) {
    const { key, availability } = parseCard(raw);
    if (!identities[key]) throw new BuyerError('unknown', 'unmapped', key);
    if (availability !== 'IN_STOCK') continue;
    const card = cards.nth(i);
    if ((await card.innerText()) !== raw) throw new BuyerError('incomplete', 'unstable-card');
    await select(card);
    if (page.url() !== SHOP_URL) throw new BuyerError('source', 'selection-url');
    const detail = page.locator('.goods-detail:visible');
    if (
      (await detail.count()) !== 1 ||
      (await detail.locator('.goods-desc-text:visible').count()) !== 1 ||
      (await detail.locator('img:not(.goods-desc-icon), .goods-desc-text img').count()) ||
      (await card.innerText()) !== raw
    )
      throw new BuyerError('incomplete', 'description-layout');
    details.set(key, digest(await detail.innerText()));
  }
  for (const [i, group] of groups.entries()) {
    group.rows = [];
    if (!group.count) continue;
    const button = categories.nth(i + 1);
    if ((await button.locator('.cat-name').innerText()) !== group.name)
      throw new BuyerError('incomplete', 'unstable-group');
    await select(button);
    group.rows = await grid(page, denied);
  }
  await select(categories.first());
  const finalRows = await grid(page, denied);
  const items = groupCards(rows, groups);
  groupCards(finalRows, groups);
  const limits = page.locator('.goods-valid-until:visible,[data-valid-until]:visible');
  const cutoffs = await limits.evaluateAll((elements) =>
    elements.map((e) => e.getAttribute('data-valid-until') ?? e.getAttribute('datetime') ?? e.innerText.trim())
  );
  const validUntil = cutoffs.length ? cutoffs.sort((a, b) => Date.parse(a) - Date.parse(b))[0] : undefined;
  if (cutoffs.some((value) => !value.endsWith('Z') || !Number.isFinite(Date.parse(value))))
    throw new BuyerError('invalid', 'source-expiry');
  return { rows, count, validUntil, items: items.map((item) => ({ ...item, detail: details.get(item.key) })) };
}

export async function readStorefront(denied) {
  const options = process.env.CHROME_PATH
    ? { executablePath: process.env.CHROME_PATH }
    : process.platform === 'win32'
      ? { channel: 'chrome' }
      : {};
  const browser = await chromium.launch(options);
  try {
    const page = await browser.newPage({ serviceWorkers: 'block' });
    page.setDefaultTimeout(5000);
    const response = await page.goto(SHOP_URL, { waitUntil: 'domcontentloaded', timeout: 25000 });
    const httpStatus = response?.status();
    checkSource({ url: page.url(), httpStatus });
    const { items, count, validUntil } = await readBuyerPage(page, denied);
    return { url: page.url(), httpStatus, rows: items, count, validUntil };
  } finally {
    await browser.close();
  }
}
