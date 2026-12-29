// Never export the second Astro tree: only checked, route-bound fragments leave it.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'parse5';
import { SHOP_URL } from '../src/utils/catalog/links.ts';

const [, , shell, live, file] = process.argv;
const sha = (bytes) => createHash('sha256').update(bytes).digest('hex');
const source = readFileSync(file);
const batch = sha(source);
const code = process.env.QUOTE_CODE;
assert.match(code, /^[a-f0-9]{40}$/);
assert.equal(batch, process.env.QUOTE_BATCH);
const { source: shop, items, observedAt, validUntil } = JSON.parse(source);
assert.equal(shop, SHOP_URL);
const start = Date.parse(observedAt);
const end = Date.parse(validUntil);
assert(start <= Date.now() && Date.now() < end && end - start <= 86400000);
const prices = Object.fromEntries(items.filter((i) => i.availability === 'IN_STOCK').map((i) => [i.id, i.priceMinor]));
assert(Object.values(prices).every((n) => Number.isSafeInteger(n) && n > 0));
const pages = {};
const mandatory = new Set(['/ai/products', '/ai/tools/choose', '/ai/tools/compare']);
function inspect(html, route, cold = false) {
  let surface;
  const links = new Set();
  const scripts = [];
  function visit(node, inside = false) {
    const attrs = Object.fromEntries((node.attrs ?? []).map(({ name, value }) => [name, value]));
    if ('data-quote-surface' in attrs) {
      assert(!surface);
      surface = node.sourceCodeLocation;
      inside = true;
    }
    if (node.tagName === 'script' && attrs.src) scripts.push(attrs.src);
    if ('data-purchase' in attrs) {
      assert(!cold, `static purchase at ${route}`);
      assert(
        inside && node.tagName === 'a' && attrs.href === SHOP_URL && 'data-astro-reload' in attrs && !attrs.target,
        route
      );
      const id = attrs['data-sale-id'];
      assert.equal(prices[id], Number(attrs['data-sale-minor']), `${route}: ${id}`);
      links.add(id);
    }
    for (const child of node.childNodes ?? []) visit(child, inside);
  }
  visit(parse(html, { sourceCodeLocationInfo: true }));
  if (mandatory.delete(route)) assert.deepEqual(links, new Set(Object.keys(prices)), route);
  return { fragment: surface && html.slice(surface.startTag.endOffset, surface.endTag.startOffset), scripts };
}
for (const path of readdirSync(join(shell, 'ai'), { recursive: true })) {
  if (!path.endsWith('index.html')) continue;
  const route = '/ai/' + path.replaceAll('\\', '/');
  const key = route.slice(0, -'/index.html'.length);
  const base = readFileSync(join(shell, route), 'utf8');
  assert(!/"@type"\s*:\s*"Offer"/.test(base), key);
  const rendered = readFileSync(join(live, route), 'utf8');
  const { fragment, scripts } = inspect(rendered, key);
  const cold = inspect(base, key, true);
  if (!fragment || !Object.keys(prices).length) continue;
  if (cold.fragment === fragment) continue;
  assert(base.includes(`data-code="${code}"`), key);
  assert(base.includes(`data-quote-route="${key}"`), key);
  for (const src of scripts) assert(cold.scripts.includes(src), `missing script ${key} ${src}`);
  const bytes = JSON.stringify({ route: key, batch, html: fragment });
  pages[key] = sha(bytes);
  writeFileSync(join(shell, key, 'offers.json'), bytes, { flag: 'wx' });
}
assert.equal(mandatory.size, 0);
const index = { code, batch, observedAt, validUntil, prices, pages };
writeFileSync(join(shell, 'ai/quotes.json'), JSON.stringify(index), { flag: 'wx' });
console.log('Verified quote bundle', code, batch, Object.keys(prices).length, Object.keys(pages).length);
