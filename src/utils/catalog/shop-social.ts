const descriptions = {
  home: '星核AI商城：AI 订阅选购，配有星核与交叠轨道图案',
  plus: '星核AI商城：ChatGPT Plus，配有双轨与加号图案',
  pro: '星核AI商城：ChatGPT Pro，配有三阶套餐图案',
  codex: '星核AI商城：Codex 点数，配有代码括号与点数组合图案',
  gemini: '星核AI商城：Gemini 会员，配有两颗星核图案',
  compare: '星核AI商城：套餐对比与参考价，配有对照表图案',
  guides: '星核AI商城：购买与续费指南，配有打开的书与书签图案',
};

function familyFor(pathname: string): keyof typeof descriptions {
  const route = pathname.replace(/\/+$/, '');
  // Guide topics can mention products or prices, but are always editorial pages.
  if (/^\/ai\/guides(?:\/|$)/.test(route)) return 'guides';
  if (
    ['/ai/chatgpt-price', '/ai/archive', '/ai/price-history'].includes(route) ||
    /^\/ai\/(?:products|categories|tools|data)(?:\/|$)/.test(route)
  )
    return 'compare';
  if (/^\/ai\/chatgpt-plus(?:-|$)/.test(route)) return 'plus';
  if (/^\/ai\/chatgpt-pro(?:-|$)/.test(route)) return 'pro';
  if (/^\/ai\/codex(?:-|$)/.test(route)) return 'codex';
  if (/^\/ai\/gemini(?:-|$)/.test(route)) return 'gemini';
  return 'home';
}

export function shopOpenGraph(pathname: string): { url: string; width: number; height: number; alt: string } {
  const family = familyFor(pathname);
  return {
    url: `/images/stellar-og/${family}.png`,
    width: 1200,
    height: 630,
    alt: descriptions[family],
  };
}
