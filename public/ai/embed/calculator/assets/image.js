export function comparisonPng(result, lang) {
  const { comparison, usage } = result;
  const zh = lang === 'zh';
  const canvas = document.createElement('canvas');
  canvas.width = 960;
  canvas.height = 230 + comparison.plans.length * 76 + (usage ? 108 : 0);
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const { currency, months, basis, plans } = comparison;
  const money = (n) => `${currency} ${(n / 100).toFixed(2)}`;
  const max = Math.max(...plans.map((p) => p.totalMinor));
  const text = (value, x, y, size = 24) => {
    ctx.font = `${size}px system-ui, sans-serif`;
    ctx.fillText(value, x, y);
  };
  ctx.fillStyle = '#f3f8f6';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#12322c';
  text(zh ? '订阅成本对比' : 'Subscription cost comparison', 48, 67, 39);
  const basisText = basis === 'base' ? (zh ? '基础价' : 'Base price') : zh ? '含费价' : 'All-in price';
  text(`${months} ${zh ? '个月' : 'months'} / ${currency} / ${basisText}`, 48, 109);
  for (const [i, plan] of plans.entries()) {
    const y = 156 + i * 76;
    ctx.fillStyle = '#12322c';
    text(`${zh ? '方案' : 'Plan'} ${plan.id} (${plan.region})`, 48, y);
    text(`${money(plan.totalMinor)}  (+${money(plan.differenceFromCheapestMinor)})`, 345, y);
    ctx.fillStyle = '#0e725b';
    ctx.fillRect(48, y + 14, (864 * plan.totalMinor) / max, 10);
  }
  let y = 142 + plans.length * 76;
  ctx.fillStyle = '#12322c';
  if (usage) {
    const usd = (n) => (n / 1_000_000).toFixed(6);
    text(`${usage.rate.model} API / USD ${usd(usage.totalMicroUsd)}`, 48, y);
    text(
      `${zh ? '输入' : 'Input'} ${usd(usage.inputMicroUsd)} / ${zh ? '输出' : 'Output'} ${usd(usage.outputMicroUsd)} (${usage.rate.checked})`,
      48,
      y + 40,
      21
    );
    y += 108;
  }
  text(
    zh
      ? '星核AI商城 · 估算结果，非报价；括号内为与最低价之差。'
      : 'Reisun AI Store / Estimate, not a quote. Parentheses show the gap from the lowest total.',
    48,
    y + 44,
    18
  );
  const png = canvas.toDataURL('image/png');
  return png.startsWith('data:image/png;base64,') ? png : null;
}
