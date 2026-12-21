import data from '../../data/catalog/catalog.json';
import { validateCatalog, type Product } from './schema.ts';
import { eligibleOffer, lowestComparable, shanghai } from './prices.ts';
import { publicCategories, publicProducts } from './views.ts';
import { BUILD_AT } from 'virtual:stellar-build';

export const buildTime = new Date(BUILD_AT);
export const catalog = validateCatalog(data, buildTime);
export const products = publicProducts(catalog);
export const categories = publicCategories(catalog, buildTime);
export function planRows(product: Product) {
  return catalog.plans
    .filter((plan) => plan.productId === product.id)
    .map((plan) => {
      const offers = catalog.offers.filter(
        (offer) =>
          offer.planId === plan.id &&
          offer.reviewedAt !== null &&
          (offer.state === 'approved' || offer.state === 'expired') &&
          catalog.sources.some((source) => source.id === offer.sourceId && source.saleApproved)
      );
      const eligible = offers.filter((offer) => eligibleOffer(offer, plan, buildTime));
      const available = eligible.length > 0;
      const fee = lowestComparable(
        offers.map((offer) => ({ offer, plan })),
        plan,
        'CNY',
        buildTime
      );
      const approved = offers.filter(
        (offer) => offer.state === 'approved' && offer.expiresAt && Date.parse(offer.expiresAt) > +buildTime
      );
      const stock = available
        ? 'in_stock'
        : approved.length && approved.every((offer) => offer.stock === 'out')
          ? 'out'
          : 'unknown';
      const checkedStock = (stock === 'in_stock' ? eligible : stock === 'out' ? approved : []).sort(
        (a, b) => Date.parse(b.observedAt) - Date.parse(a.observedAt)
      )[0]?.observedAt;
      const status = checkedStock
        ? `${shanghai(checkedStock)}（北京时间）核对为${stock === 'in_stock' ? '有货' : '缺货'}；当前供货以平台为准`
        : '待核实';
      return { plan, available, stock, status, fee, checked: fee?.observedAt, offers };
    })
    .filter((row) => row.offers.length > 0);
}
