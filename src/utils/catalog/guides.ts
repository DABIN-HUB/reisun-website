import { getCollection } from 'astro:content';
import { buildTime, catalog } from './site';

export async function publicGuides() {
  const all = await getCollection('guides');
  const known = new Set(catalog.products.map((product) => product.id));
  const slugs = new Set<string>();
  for (const { id, data } of all) {
    if (slugs.has(data.slug)) throw new Error(`guides:${id}: duplicate slug ${data.slug}`);
    slugs.add(data.slug);
    if (Date.parse(data.updatedAt) < Date.parse(data.publishedAt))
      throw new Error(`guides:${id}: update before publication`);
    if (data.relatedProductIds.some((key) => !known.has(key))) throw new Error(`guides:${id}: unknown product`);
  }
  return all
    .filter(
      ({ data }) =>
        !data.draft &&
        data.reviewed &&
        Date.parse(data.publishedAt) <= +buildTime &&
        Date.parse(data.updatedAt) <= +buildTime &&
        data.sources.every((s) => Date.parse(s.checkedAt) <= +buildTime)
    )
    .sort((a, b) => Date.parse(b.data.updatedAt) - Date.parse(a.data.updatedAt));
}
