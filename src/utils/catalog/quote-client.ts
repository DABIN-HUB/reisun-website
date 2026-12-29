import { SHOP_URL } from './links.ts';

type Batch = {
  code: string;
  batch: string;
  observedAt: string;
  validUntil: string;
  prices: Record<string, number>;
  pages: Record<string, string>;
};

export function current(batch: Batch, code: string, now: number) {
  const start = Date.parse(batch.observedAt);
  const end = Date.parse(batch.validUntil);
  return (
    batch.code === code && /^[a-f0-9]{64}$/.test(batch.batch) && start <= now && now < end && end - start <= 86400000
  );
}

// Only same-origin build output may replace the price-free view. The component
// that owns the request survives the swap; page navigation disposes it.
export function connectQuotes(status: HTMLElement, root: HTMLElement, signal: AbortSignal) {
  const surface = root.querySelector<HTMLElement>('[data-quote-surface]');
  const code = status.dataset.code;
  // Astro can connect the destination element before updating browser history.
  // Fetch only the fragment belonging to the incoming document.
  const route = status.dataset.quoteRoute;
  if (!surface || !code || !route) return;
  const onRoute = () => location.pathname.replace(/\/index\.html$|\/$/, '') === route;
  const shell = surface.cloneNode(true) as HTMLElement;
  let active: Batch | undefined;
  let last = 0;
  let running = false;
  let expiry: number | undefined;
  let poll: number | undefined;
  const clear = () => {
    clearTimeout(expiry);
    if (active) surface.replaceChildren(...(shell.cloneNode(true) as HTMLElement).childNodes);
    active = undefined;
    status.hidden = true;
    delete status.dataset.start;
    delete status.dataset.end;
    delete status.dataset.batch;
  };
  const valid = () => {
    if (active && onRoute() && current(active, code, Date.now())) return true;
    clear();
    return false;
  };
  const read = async (path: string) => {
    const response = await fetch(path, {
      signal: AbortSignal.any([signal, AbortSignal.timeout(12000)]),
      cache: 'no-store',
      redirect: 'error',
      credentials: 'omit',
    });
    if (!response.ok || !response.headers.get('content-type')?.includes('application/json')) throw Error('Unavailable');
    return response;
  };
  const refresh = async () => {
    valid();
    if (running || signal.aborted || document.hidden) return;
    running = true;
    try {
      const index = await read('/ai/quotes.json');
      const next: Batch = await index.json();
      const observed = Date.parse(next.observedAt);
      const server = Date.parse(index.headers.get('date') ?? '');
      if (signal.aborted || observed < last) return;
      if (!current(next, code, Date.now()) || (Number.isFinite(server) && server >= Date.parse(next.validUntil)))
        return clear();
      last = observed;
      if (active?.batch === next.batch) return;
      clear();
      const digest = next.pages[route];
      if (!digest || !/^[a-f0-9]{64}$/.test(digest)) return;
      const bytes = await (await read(`${route}/offers.json?batch=${next.batch}`)).arrayBuffer();
      const actual = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)), (n) =>
        n.toString(16).padStart(2, '0')
      ).join('');
      if (actual !== digest || signal.aborted || !onRoute() || !current(next, code, Date.now())) return;
      const data = JSON.parse(new TextDecoder().decode(bytes));
      if (data.batch !== next.batch || data.route !== route) return;
      const template = document.createElement('template');
      template.innerHTML = data.html;
      for (const link of template.content.querySelectorAll<HTMLAnchorElement>('[data-purchase]')) {
        if (
          link.href !== SHOP_URL ||
          !link.dataset.saleId ||
          next.prices[link.dataset.saleId] !== Number(link.dataset.saleMinor)
        )
          return;
      }
      active = next;
      status.dataset.start = next.observedAt;
      status.dataset.end = next.validUntil;
      status.dataset.batch = next.batch;
      const stamp = new Intl.DateTimeFormat('zh-CN', {
        timeZone: 'Asia/Shanghai',
        month: 'numeric',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      });
      status.querySelector('span')!.textContent =
        `北京时间 ${stamp.format(observed)} 核价，最晚至 ${stamp.format(Date.parse(next.validUntil))}。`;
      status.hidden = false;
      surface.replaceChildren(template.content);
      if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();
      expiry = window.setTimeout(
        () => {
          clear();
          void refresh();
        },
        Math.max(0, Date.parse(next.validUntil) - Date.now())
      );
    } catch {
      // Transient errors never renew a price. Keep only the still-current view.
      valid();
    } finally {
      running = false;
      clearTimeout(poll);
      if (!signal.aborted) poll = window.setTimeout(refresh, 300000);
    }
  };
  for (const type of ['click', 'auxclick', 'contextmenu'])
    root.addEventListener(
      type,
      (event) => {
        if (event.target instanceof Element && event.target.closest('[data-purchase]') && !valid()) {
          event.preventDefault();
          event.stopImmediatePropagation();
        }
      },
      { capture: true, signal }
    );
  window.addEventListener('online', refresh, { signal });
  window.addEventListener('pageshow', refresh, { signal });
  document.addEventListener('visibilitychange', refresh, { signal });
  signal.addEventListener(
    'abort',
    () => {
      clearTimeout(poll);
      clearTimeout(expiry);
      clear();
    },
    { once: true }
  );
  void refresh();
}
