(() => {
  const key = Symbol.for('reisun.stellar.events.v1');
  if (Object.hasOwn(window, key)) return;
  Object.defineProperty(window, key, { value: true });
  const clickNames = new Set([
    'product_detail_click',
    'product_purchase_click',
    'store_entry_click',
    'plan_compare_use',
    'troubleshooting_use',
    'github_project_click',
  ]);
  const emit = (event, fields = {}) =>
    window.dispatchEvent(
      new CustomEvent('stellar:conversion', { detail: Object.freeze({ event, version: 1, ...fields }) })
    );
  const embedded = location.pathname.replace(/\/$/, '') === '/ai/embed/calculator';
  let copyObserver;
  document.addEventListener(
    'click',
    (event) => {
      if (!event.isTrusted || !(event.target instanceof Element)) return;
      const action = event.target.closest('a[data-stellar-event], summary[data-stellar-event]');
      const name = action?.dataset.stellarEvent;
      if (name === 'product_purchase_click') {
        const { saleId, saleMinor } = action.dataset;
        const validity = action.closest('[data-stellar]')?.querySelector('sale-validity');
        const now = Date.now();
        if (
          validity &&
          !validity.hasAttribute('data-preview') &&
          now >= Date.parse(validity.dataset.start) &&
          now < Date.parse(validity.dataset.end) &&
          saleId &&
          Number.isSafeInteger(Number(saleMinor)) &&
          Number(saleMinor) > 0
        )
          emit(name, { saleId, priceMinor: Number(saleMinor) });
      } else if (clickNames.has(name) && !action.matches('details[open] > summary')) emit(name);
      if (!embedded || !event.target.closest('#copy')) return;
      const notice = document.getElementById('notice');
      if (!notice) return;
      copyObserver?.disconnect();
      const observer = new MutationObserver(() => {
        observer.disconnect();
        if (['已复制。', 'Copied.'].includes(notice.textContent?.trim())) emit('embed_code_copy');
      });
      copyObserver = observer;
      observer.observe(notice, { childList: true, characterData: true, subtree: true });
      window.setTimeout(() => observer.disconnect(), 1500);
    },
    { capture: true }
  );
  if (embedded) {
    document.addEventListener('input', (event) => {
      if (
        event.isTrusted &&
        event.target instanceof Element &&
        event.target.closest('#calc') &&
        document.querySelector('#result li')
      )
        emit('calculator_use');
    });
  } else {
    document.addEventListener('stellar:calculator-result', (event) => {
      if (event.target instanceof HTMLFormElement && event.target.closest('stellar-cost')) emit('calculator_use');
    });
  }
})();
