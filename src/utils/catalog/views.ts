import type { Catalog, Category, Plan } from './schema.ts';
import { eligibleOffer } from './prices.ts';

export const tiers = ['Plus', 'Pro100', 'Pro200', 'Pro500'] as const;
export function publicProducts(catalog: Catalog) {
  const sources = new Set(catalog.sources.filter((source) => source.saleApproved).map((source) => source.id));
  const plans = new Set(
    catalog.offers
      .filter(
        (offer) =>
          offer.reviewedAt && sources.has(offer.sourceId) && !['candidate', 'retired', 'paused'].includes(offer.state)
      )
      .map((offer) => offer.planId)
  );
  const ids = new Set(catalog.plans.filter((plan) => plans.has(plan.id)).map((plan) => plan.productId));
  return catalog.products.filter((product) => product.status === 'reviewed' && ids.has(product.id));
}
export function matchesCategory(plan: Plan, category: Category) {
  return plan[category.dimension] === category.value;
}

export function publicCategories(catalog: Catalog, now: Date) {
  const sources = new Set(catalog.sources.filter((source) => source.saleApproved).map((source) => source.id));
  const ids = new Set(
    catalog.offers
      .filter((offer) => {
        const plan = catalog.plans.find((item) => item.id === offer.planId);
        return sources.has(offer.sourceId) && plan && eligibleOffer(offer, plan, now);
      })
      .map((offer) => offer.planId)
  );
  const eligible = catalog.plans.filter((plan) => ids.has(plan.id));
  const products = publicProducts(catalog);
  return catalog.categories
    .filter(
      (category) =>
        category.enabled &&
        products.some(
          (product) =>
            product.categoryIds.includes(category.id) &&
            eligible.some((plan) => plan.productId === product.id && matchesCategory(plan, category))
        )
    )
    .sort((a, b) => a.sort - b.sort || a.slug.localeCompare(b.slug));
}
