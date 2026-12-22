export const SHOP_URL = 'https://www.16688.com.cn/shop/S777854';

// Navigation only: this list does not verify prices, authorization, stock or fulfillment.
const APPROVED_DETAILS: Readonly<Record<string, string>> = Object.freeze({
  G18590483: 'https://www.16688.com.cn/goods/G18590483',
  G24685768: 'https://www.16688.com.cn/goods/G24685768',
  G78818337: 'https://www.16688.com.cn/goods/G78818337',
});

export function checkDetailLink(
  source: string,
  raw: string | null,
  id: string | null,
  verified = APPROVED_DETAILS
): boolean {
  if (source !== SHOP_URL || !raw || !id || !Object.hasOwn(verified, id) || verified[id] !== raw) return false;
  try {
    const url = new URL(raw);
    return (
      raw === url.href &&
      url.origin === 'https://www.16688.com.cn' &&
      !url.username &&
      !url.password &&
      !url.search &&
      !url.hash &&
      /^G[0-9]{6,14}$/.test(id) &&
      url.pathname === `/goods/${id}`
    );
  } catch {
    return false;
  }
}
