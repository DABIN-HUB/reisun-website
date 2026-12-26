/** Published fragments take precedence over a previous selection on the same page. */
export function selectedSku(url: URL, defaultId: string, legacyId?: string) {
  if (url.hash.startsWith('#sale-')) return url.hash.slice(6);
  if (url.hash.startsWith('#item-')) return legacyId ?? '';
  return url.searchParams.get('sku') ?? defaultId;
}

export function selectionUrl(current: URL, id: string) {
  const next = new URL(current);
  if (/^#(?:item|sale)-/.test(next.hash)) next.hash = '';
  next.searchParams.set('sku', id);
  return next;
}
