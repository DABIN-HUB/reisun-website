import { createHash } from 'node:crypto';
import { open, readFile, rename, unlink } from 'node:fs/promises';
import { isDeepStrictEqual } from 'node:util';
import { pathToFileURL } from 'node:url';
import { format, resolveConfig } from 'prettier';
import { SHOP_URL } from '../src/utils/catalog/links.ts';
import identities from './storefront-identities.json' with { type: 'json' };
import {
  BuyerError,
  categoryByTier,
  checkSource,
  parseCard,
  readStorefront,
  reviewedDetails,
  validPrice,
} from './storefront-buyer.mjs';
export { parseCard, readBuyerPage, groupCards, deniedFromCards } from './storefront-buyer.mjs';

const file = 'src/data/catalog/storefront-sales.json';
const day = 86_400_000;
const renewal = 6 * 60 * 60 * 1000;
const inStock = (item) => item.availability === 'IN_STOCK';
const validStock = (item) => inStock(item) || item.availability === 'OUT_OF_STOCK';
const utc = (value) => {
  const time = Date.parse(value);
  if (
    typeof value !== 'string' ||
    !Number.isFinite(time) ||
    new Date(time).toISOString() !== value.replace(/(\d\d:\d\d:\d\d)Z$/, '$1.000Z')
  )
    throw new BuyerError('invalid', 'timestamp');
  return time;
};

// Permit the pre-migration metadata for comparison only. Pin the exact previous
// spec (without price or stock); never copy fields from the previous version.
const previousSpecs = {
  'plus-ph-account': '8495b52ff1c8cd0e4b1b116a9fcff81ad2d8cd268567cf888278df52bc0d4345',
  'pro100-ph-code': '19a0bc80319d11532eb5b9f62d35913b13a6a11e93def068f855c48369fd359a',
  'pro500-cl-card': '3acc9140adf547d78a790f5d84d7c214f21f720b5f0e6fc363588d3a9cd45cd0',
  'gemini-pro-ios': '4e319d6cb74c11ca876cde6075fbbafbc130efcebca975e5f6f3a97d31062bc2',
};
function knownSpec(row, approved) {
  const { priceMinor, availability, ...spec } = row;
  if (isDeepStrictEqual(row, { ...approved, priceMinor, availability })) return true;
  const entries = Object.entries(spec).sort(([a], [b]) => a.localeCompare(b, 'en'));
  return previousSpecs[spec.id] === createHash('sha256').update(JSON.stringify(entries)).digest('hex');
}

// Keep the reviewed schema, anchors, units, region, delivery and conditions from the pinned version.
function validateBaseline(old, catalog, now) {
  if (
    !Number.isSafeInteger(now) ||
    old?.source !== SHOP_URL ||
    catalog.source !== SHOP_URL ||
    !Array.isArray(old.items) ||
    !old.items.length ||
    old.items.length !== catalog.items.length ||
    Object.keys(old).length !== 4
  )
    throw new BuyerError('invalid', 'baseline');
  const start = utc(old.observedAt),
    end = utc(old.validUntil);
  if (start > now || end <= start || end - start > day) throw new BuyerError('invalid', 'window');
  const previous = new Map(old.items.map((item) => [item.id, item]));
  const mapped = new Set(Object.values(identities));
  if (previous.size !== old.items.length || new Set(catalog.items.map((i) => i.id)).size !== catalog.items.length)
    throw new BuyerError('invalid', 'baseline-duplicate');
  for (const spec of catalog.items) {
    const row = previous.get(spec.id);
    if (
      !row ||
      !mapped.has(row.id) ||
      !reviewedDetails[row.id] ||
      !categoryByTier[row.tier] ||
      !knownSpec(row, spec) ||
      (!validStock(row) && !['DISCONTINUED', 'UNKNOWN'].includes(row.availability)) ||
      (!validPrice(row.priceMinor) && (row.priceMinor !== null || inStock(row))) ||
      (row.tier === 'codex'
        ? row.months !== null || !validPrice(row.points) || row.eligibility !== 'paid'
        : row.months !== 1 || row.points !== null || row.eligibility !== 'standard')
    )
      throw new BuyerError('invalid', 'baseline-item');
  }
  return previous;
}

function matchRows(catalog, rows, count, known, verifyTerms) {
  if (
    catalog.source !== SHOP_URL ||
    !count ||
    rows.length !== count ||
    count < catalog.items.length - Math.max(1, Math.floor(catalog.items.length / 5))
  )
    throw new BuyerError('incomplete', 'count-drop');
  const seen = new Map();
  for (const { key, priceMinor, availability, detail, group } of rows) {
    const id = known[key];
    const item = catalog.items.find((i) => i.id === id);
    if (!item) throw new BuyerError('unknown', 'unmapped', key);
    if (seen.has(id)) throw new BuyerError('incomplete', 'duplicate');
    if (!validPrice(priceMinor) || !validStock({ availability })) throw new BuyerError('invalid', 'sale');
    if (
      verifyTerms &&
      (group !== categoryByTier[item.tier] || (availability === 'IN_STOCK' && detail !== reviewedDetails[id]))
    )
      throw new BuyerError('unknown', 'terms-or-group', key);
    seen.set(id, { priceMinor, availability });
  }
  return catalog.items.map((item) => ({
    ...item,
    ...(seen.get(item.id) ?? { priceMinor: null, availability: 'UNKNOWN' }),
  }));
}
function snapshot(items, now, deadline) {
  const end = deadline === undefined ? now + day : Math.min(now + day, utc(deadline));
  if (end <= now) throw new BuyerError('invalid', 'source-expired');
  return { source: SHOP_URL, observedAt: new Date(now).toISOString(), validUntil: new Date(end).toISOString(), items };
}
// Compatibility helper for local card analysis. This alone cannot authorize a CLI write.
export function reconcile(old, rows, count, now, known = identities) {
  const items = matchRows(old, rows.map(parseCard), count, known, false);
  if (!items.some(inStock)) throw new BuyerError('incomplete', 'needs-confirmation');
  return snapshot(items, +now);
}

function failure(error, count = 0, deniedIds = []) {
  const known = error instanceof BuyerError;
  const status = known ? error.status : /net::|timeout|timed out/i.test(error?.message) ? 'network' : 'invalid';
  const result = { status, count, changes: [], reason: known ? error.message : status };
  if (known && /^[a-f0-9]{64}$/.test(error.key)) result.key = error.key;
  if (deniedIds.length) result.deniedIds = deniedIds;
  return result;
}

// A single verified batch powers both the diff and the immutable JSON candidate.
export async function acquire(old, { catalog, read = readStorefront, clock = Date.now } = {}) {
  const denied = new Set();
  let count = 0;
  try {
    catalog ??= await readBaseline();
    const start = clock();
    const previous = validateBaseline(old, catalog, start);
    const observe = async () => {
      const page = await read(denied);
      checkSource(page);
      count = page.rows.length;
      for (const row of page.rows) {
        if (row.availability === 'OUT_OF_STOCK' && identities[row.key]) denied.add(identities[row.key]);
      }
      const items = matchRows(catalog, page.rows, page.count, identities, true);
      // A twofold jump (including likely yuan/fen mistakes) requires a manual check.
      for (const item of items) {
        const prior = previous.get(item.id);
        if (
          inStock(item) &&
          inStock(prior) &&
          (item.priceMinor >= 2 * prior.priceMinor || prior.priceMinor >= 2 * item.priceMinor)
        )
          throw new BuyerError('invalid', 'price-jump');
      }
      const now = clock();
      if (!Number.isSafeInteger(now) || now < start || now - start > 120000) throw new BuyerError('invalid', 'clock');
      return snapshot(items, now, page.validUntil);
    };
    let candidate = await observe();
    const withdrawn = !candidate.items.some(inStock);
    if (withdrawn) {
      if (!candidate.items.every((i) => i.availability === 'OUT_OF_STOCK'))
        throw new BuyerError('incomplete', 'not-all-explicit');
      // readStorefront launches a new isolated browser for the confirmation.
      const confirmation = await observe();
      if (!isDeepStrictEqual(confirmation.items, candidate.items))
        throw new BuyerError('incomplete', 'withdrawal-conflict');
      if (utc(confirmation.observedAt) < utc(candidate.observedAt)) throw new BuyerError('invalid', 'clock');
      candidate = confirmation;
    }
    const changes = candidate.items
      .filter((item) => !isDeepStrictEqual(item, previous.get(item.id)))
      .map(({ id, priceMinor, availability }) => ({ id, priceMinor, availability }));
    const remaining = utc(old.validUntil) - utc(candidate.observedAt);
    let status = 'unchanged';
    if (withdrawn) status = 'withdrawn';
    else if (remaining <= 0) status = 'expired';
    else if (changes.length || utc(candidate.validUntil) < utc(old.validUntil)) status = 'changed';
    else if (remaining <= renewal) status = 'renew';
    return { status, candidate, count, changes };
  } catch (error) {
    // Never let an unconfirmed all-outage bypass the independent second read.
    const ids = [...denied].filter((id) => catalog?.items.some((i) => i.id === id));
    return failure(error, count, ids.length === catalog?.items.length ? [] : ids);
  }
}

export async function readBaseline(path = file, stdin = process.stdin) {
  if (path !== '-') return JSON.parse(await readFile(path, 'utf8'));
  let body = '';
  stdin.setEncoding('utf8');
  for await (const chunk of stdin) {
    body += chunk;
    if (body.length > 2_000_000) throw new BuyerError('invalid', 'baseline-size');
  }
  return JSON.parse(body);
}

// The legacy manual sync is the only local writer. JSON mode is always a dry run.
export async function replaceSnapshot(file, candidate, old, clock = Date.now) {
  const body = await format(JSON.stringify(candidate), { ...(await resolveConfig(file)), filepath: file });
  const temp = file + '.tmp';
  // Exclusive creation is also the local writer guard. Never unlink a contender's file.
  const handle = await open(temp, 'wx');
  let published = false;
  try {
    try {
      await handle.writeFile(body);
      await handle.sync();
    } finally {
      await handle.close();
    }
    const now = clock();
    if (
      !isDeepStrictEqual(await readBaseline(temp), candidate) ||
      !isDeepStrictEqual(await readBaseline(file), old) ||
      utc(candidate.observedAt) <= utc(old.observedAt) ||
      utc(candidate.observedAt) > now ||
      utc(candidate.validUntil) <= now
    )
      throw new BuyerError('invalid', 'stale-write');
    await rename(temp, file);
    published = true;
  } finally {
    if (!published) await unlink(temp);
  }
}

async function main(args) {
  const json = args.includes('--json');
  const write = args.includes('--write');
  let result;
  try {
    const rest = args.filter((a) => !['--json', '--dry-run', '--write'].includes(a));
    if (
      (write && (json || args.includes('--dry-run') || rest.length)) ||
      (rest.length && (rest.length !== 2 || rest[0] !== '--baseline' || !rest[1] || rest[1].startsWith('--')))
    )
      throw new BuyerError('invalid', 'arguments');
    const catalog = await readBaseline();
    const old = rest.length ? await readBaseline(rest[1]) : catalog;
    result = await acquire(old, { catalog });
    if (write && result.candidate) await replaceSnapshot(file, result.candidate, old);
  } catch (error) {
    result = failure(error);
  }
  if (json) console.log(JSON.stringify(result));
  else if (!result.candidate)
    console.error('停止同步', result.status, result.reason, result.key ?? '', result.deniedIds ?? []);
  else {
    console.table(result.changes);
    console.log(
      '公开商品',
      result.count,
      '可售',
      result.candidate.items.filter(inStock).length,
      '变动',
      result.changes.length,
      result.status
    );
  }
  if (!result.candidate) process.exitCode = 2;
  else if (!json && !write && result.status !== 'unchanged') process.exitCode = 1;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main(process.argv.slice(2));
