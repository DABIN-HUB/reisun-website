import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { load } from 'js-yaml';
import { guideSchema, type Catalog, type GuideMeta } from './schema.ts';
import { publicCategories, publicProducts } from './views.ts';

export function canPublishGuide(data: GuideMeta, now: Date) {
  return (
    !data.draft &&
    data.reviewed &&
    Date.parse(data.publishedAt) <= +now &&
    Date.parse(data.updatedAt) <= +now &&
    data.sources.every((s) => Date.parse(s.checkedAt) <= +now)
  );
}

export function indexPlan(catalog: Catalog, now: Date, guideDirectory: string) {
  const plan: Record<string, string | null> = Object.fromEntries(
    [
      '/ai',
      '/ai/about',
      '/ai/products',
      '/ai/guides',
      '/ai/tools/compare',
      '/ai/tools/cost',
      '/ai/tools/choose',
      '/ai/data',
      '/ai/data/history',
      '/ai/archive',
      '/ai/price-history',
      '/ai/status',
      '/ai/opensource',
    ].map((route) => [route, null])
  );
  const guideDates = new Map<string, string>();
  const slugs = new Set<string>();
  for (const filename of readdirSync(guideDirectory)
    .filter((name) => name.endsWith('.md'))
    .sort()) {
    const lines = readFileSync(join(guideDirectory, filename), 'utf8')
      .split('\n')
      .map((line) => (line.endsWith('\r') ? line.slice(0, -1) : line));
    const end = lines.indexOf('---', 1);
    const front = lines[0] === '---' && end > 1 ? lines.slice(1, end).join('\n') : null;
    const parsed = guideSchema.safeParse(front && load(front));
    if (!parsed.success) throw new Error(`${filename}: ${parsed.error.message}`);
    const { data } = parsed;
    if (slugs.has(data.slug)) throw new Error(`${filename}: duplicate guide slug ${data.slug}`);
    slugs.add(data.slug);
    if (Date.parse(data.updatedAt) < Date.parse(data.publishedAt)) throw new Error(`${filename}: invalid guide dates`);
    if (canPublishGuide(data, now)) {
      plan[`/ai/guides/${data.slug}`] = new Date(data.updatedAt).toISOString();
      guideDates.set(data.slug, data.updatedAt);
    }
  }
  for (const product of publicProducts(catalog))
    plan[`/ai/products/${product.slug}`] = new Date(product.updatedAt).toISOString();
  for (const category of publicCategories(catalog, now)) plan[`/ai/categories/${category.slug}`] = null;
  const latest = [...guideDates.values()].sort((a, b) => Date.parse(b) - Date.parse(a))[0];
  if (latest) plan['/ai/guides'] = new Date(latest).toISOString();
  return plan;
}
