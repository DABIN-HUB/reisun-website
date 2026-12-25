// Read public buyer cards only. Never click products, log in, or reuse a browser profile.
import { createHash } from 'node:crypto';
import { readFile, rename, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';
import { format, resolveConfig } from 'prettier';
import { SHOP_URL } from '../src/utils/catalog/links.ts';
import identities from './storefront-identities.json' with { type: 'json' };

export function parseCard(raw) {
  const lines = raw
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean);
  const unavailable = lines[0] === '缺货';
  if (unavailable) lines.shift();
  const [name, price, ...extra] = lines;
  const match = /^¥\s*(\d+)(?:\.(\d{1,2}))?$/.exec(price);
  if (!name || !match || extra.some((s) => !/^\d+人付款$/.test(s))) throw Error('商品卡结构变更，请人工核对');
  const priceMinor = Number(match[1]) * 100 + Number((match[2] ?? '').padEnd(2, '0'));
  if (!Number.isSafeInteger(priceMinor) || priceMinor <= 0 || priceMinor > 100000000) throw Error('无效金额');
  const key = createHash('sha256').update(name.normalize('NFKC').replace(/\s+/gu, '')).digest('hex');
  return { key, priceMinor, availability: unavailable ? 'OUT_OF_STOCK' : 'IN_STOCK' };
}
export function reconcile(old, rows, count, now, known = identities) {
  if (
    old.source !== SHOP_URL ||
    !rows.length ||
    rows.length !== count ||
    rows.length < old.items.filter((i) => i.availability === 'IN_STOCK').length / 2
  )
    throw Error('商品列表不完整，保留原数据');
  const seen = new Map();
  for (const raw of rows) {
    const { key, ...sale } = parseCard(raw);
    const id = known[key];
    if (!id || !old.items.some((i) => i.id === id))
      throw Error('发现新增或改名商品，请先核实规格与购买条件，再映射 ' + key);
    if (seen.has(id)) throw Error('重复商品 ' + id);
    seen.set(id, sale);
  }
  const items = old.items.map((item) => ({ ...item, ...(seen.get(item.id) ?? { availability: 'UNKNOWN' }) }));
  if (!items.some((i) => i.availability === 'IN_STOCK')) throw Error('没有可售记录，需人工检查');
  return { ...old, items, observedAt: now.toISOString(), validUntil: new Date(+now + 86400000).toISOString() };
}

export async function readBuyerPage(page) {
  await page.waitForFunction(() => /全部分类\s*共\s*[1-9]\d*\s*种商品/.test(document.body.innerText));
  const count = Number((await page.locator('body').innerText()).match(/全部分类\s*共\s*(\d+)\s*种商品/)?.[1]);
  const rows = await page.locator('button:visible,[role="button"]:visible').filter({ hasText: '¥' }).allInnerTexts();
  return { rows, count };
}

async function sync() {
  const file = 'src/data/catalog/storefront-sales.json';
  const old = JSON.parse(await readFile(file, 'utf8'));
  const browser = await chromium.launch(
    process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' }
  );
  try {
    const page = await browser.newPage();
    await page.goto(SHOP_URL, { waitUntil: 'domcontentloaded' });
    const { rows, count } = await readBuyerPage(page);
    if (
      new URL(page.url()).origin !== new URL(SHOP_URL).origin ||
      new URL(page.url()).pathname !== new URL(SHOP_URL).pathname
    )
      throw Error('店铺地址变更');
    const next = reconcile(old, rows, count, new Date());
    const changes = next.items.filter(
      (i, k) => i.priceMinor !== old.items[k].priceMinor || i.availability !== old.items[k].availability
    );
    console.table(changes.map(({ id, priceMinor, availability }) => ({ id, priceMinor, availability })));
    console.log(
      '公开商品',
      count,
      '可售',
      next.items.filter((i) => i.availability === 'IN_STOCK').length,
      '变动',
      changes.length
    );
    if (process.argv.includes('--write')) {
      const body = await format(JSON.stringify(next), { ...(await resolveConfig(file)), filepath: file });
      await writeFile(file + '.tmp', body, { flag: 'wx' });
      await rename(file + '.tmp', file);
    } else if (changes.length || Date.parse(old.validUntil) <= Date.now()) process.exitCode = 1;
  } finally {
    await browser.close();
  }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await sync();
