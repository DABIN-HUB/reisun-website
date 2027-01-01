import { observedAt, shopItems, type PublicShopItem, type Tier } from './shop-view.ts';

export const providerSources = {
  chatgpt: { label: 'ChatGPT 套餐与定价', url: 'https://chatgpt.com/pricing/' },
  pro: {
    label: 'OpenAI 帮助中心：ChatGPT Pro 各档',
    url: 'https://help.openai.com/en/articles/9793128-about-chatgpt-pro-tiers',
  },
  codex: { label: 'ChatGPT 文档：额度与费用', url: 'https://learn.chatgpt.com/docs/pricing' },
  codexAccess: {
    label: 'OpenAI 帮助中心：各套餐的 Codex 使用资格',
    url: 'https://help.openai.com/en/articles/11369540-using-codex-with-your-chatgpt-plan',
  },
  google: { label: 'Google One：Google AI 各档方案', url: 'https://one.google.com/about/google-ai-plans/' },
  promotion: {
    label: 'OpenAI 帮助中心：Plus 官方促销与资格',
    url: 'https://help.openai.com/en/articles/8381046-chatgpt-promotional-subscriptionsfree-trial-invites-faq',
  },
  billing: {
    label: 'OpenAI 帮助中心：网页与应用商店计费',
    url: 'https://help.openai.com/en/articles/10421635-multicurrency-billing',
  },
  renewal: {
    label: 'OpenAI 帮助中心：避免跨平台重复扣款',
    url: 'https://help.openai.com/en/articles/20001043-how-do-i-avoid-being-charged-twice-if-i-subscribe-to-chatgpt-on-ios-android-and-the-web',
  },
} as const;
export const providerCheckedOn = '2026-12-24';
const updatedAt = '2026-12-22T02:55:00.000Z';
interface Landing {
  slug: string;
  title: string;
  nav: string;
  description: string;
  answer: string;
  audience: string;
  notes: string[];
  question: string;
  response: string;
  guide: string;
  related: string[];
  source: keyof typeof providerSources;
  tiers: Tier[];
  region?: string;
  renewalOnly?: boolean;
}
export const landings: Landing[] = [
  {
    slug: 'chatgpt-plus',
    nav: 'ChatGPT Plus',
    title: 'ChatGPT Plus 一个月多少钱？充值与开通条件',
    description: '先确认账号和地区，再核对 ChatGPT Plus 月费、网页与 App 内购账单，以及第三方充值的交付条件。',
    answer:
      '准备开通 ChatGPT Plus，先查账号是否已有订阅，再核对使用地和付款渠道。官方页面列出的标价为每月 20 美元，实际金额以适用的结账页为准；商城按型号列出参考起价，地区只用于区分开通条件。',
    audience: '写作、学习和文件分析的用量限制请在本人账号内核对。商品名称不代表固定的可用次数。',
    notes: [
      '订阅周期以所选规格为准。已有订阅，请先在原付款渠道核对到期日和下次扣款日。',
      '新用户专享价只适用于符合活动条件的账号。付款前确认本人账号是否适用。',
    ],
    question: '选月卡时先看价格还是账号条件？',
    response: '先筛除地区或资格不合的卡；支付前核对最终金额及交付方式。',
    guide: 'price-differences',
    related: ['chatgpt-plus-ph', 'chatgpt-plus-us', 'chatgpt-plus-renew'],
    source: 'chatgpt',
    tiers: ['plus'],
  },
  {
    slug: 'chatgpt-plus-ph',
    nav: 'ChatGPT Plus 菲律宾区',
    title: 'ChatGPT Plus 菲律宾区充值价格与购买条件',
    description: '查看菲律宾区 ChatGPT Plus 月卡、个人账号充值、卡密及半价资格限制。',
    answer: '菲区月卡有个人账号充值与卡密等不同选项。半价优惠仅适用于符合活动条件的账号。',
    audience: '菲律宾区个人代充和卡密兑换的要求可能不同。下单前请确认账号所在地区和当前会员状态。',
    notes: [
      '确认账号地区与目前的付款渠道，不要仅凭账号语言判断。',
      '卡密充值与直接充值是不同交付方式，需核对兑换步骤和失败时的售后规则。',
    ],
    question: 'ChatGPT Plus 半价优惠资格怎么确认？',
    response:
      '不要凭「菲区」或付款失败判断。官方活动要用自己的账号核对活动条款和官方确认页，部分活动到结算才检查资格；折扣未显示就先不要付款。商城的半价资格标签只描述外部商品条件，不证明它是 OpenAI 的官方活动或你的账号适用，也不能用来推断续订价。',
    guide: 'philippines-vs-us',
    related: ['chatgpt-plus-us', 'chatgpt-plus', 'chatgpt-plus-renew'],
    source: 'promotion',
    tiers: ['plus'],
    region: '菲律宾',
  },
  {
    slug: 'chatgpt-plus-us',
    nav: 'ChatGPT Plus 美国区',
    title: 'ChatGPT Plus 美国区充值价格与会员选购指南',
    description: '查看 ChatGPT Plus 型号起价、美国区 iOS 渠道和订阅账期的核对方法。',
    answer: '美国区 iOS 渠道的月卡由 Apple 账户扣款。先核对原账单和订阅归属，再决定是否更换渠道。',
    audience: '在 iPhone 上购买时，Apple 账户负责扣款，会员开在当时登录的 ChatGPT 账号上。',
    notes: [
      '先确认苹果账户地区、已有订阅归属和续费条件。',
      '与菲律宾区比价时，分别列出 iOS 和卡充渠道；不能只凭价差认定商品可互换。',
    ],
    question: '可以延续另一渠道的订阅吗？',
    response: '先检查原付款渠道和下一账单日期，再确认目标渠道能否衔接。',
    guide: 'philippines-vs-us',
    related: ['chatgpt-plus-ph', 'chatgpt-plus-renew'],
    source: 'billing',
    tiers: ['plus'],
    region: '美国',
  },
  {
    slug: 'chatgpt-pro-100',
    nav: 'ChatGPT Pro 100',
    title: 'ChatGPT Pro100 充值价格与适用人群',
    description: '查看 ChatGPT Pro100 的人民币参考起价与各地区开通条件，比较月卡、卡密和 Pro200。',
    answer:
      'Pro 100 适合已经感到 Plus 额度受限、想先控制预算的人。优先比较自己的使用记录，而不是按上游标题中的旧倍数选档。',
    audience: '如果 Plus 的额度经常在工作中途用完，可以从 Pro 100 开始比较。偶尔一次用完，可以等额度恢复。',
    notes: [
      'OpenAI 将 Pro 100 列为三个 Pro 档中周用量最低的一档。',
      '优先核验适用地区及卡密交付；交易方描述的额外条款不是 OpenAI 权益保证。',
    ],
    question: '仅偶尔遇到额度不足，需要升档吗？',
    response: '先查看设置中的用量和重置时间；若只是偶发高峰，不应单凭商品名称升级。',
    guide: 'compare-pro-tiers',
    related: ['chatgpt-plus', 'chatgpt-pro-200', 'codex-credits'],
    source: 'pro',
    tiers: ['pro100'],
  },
  {
    slug: 'chatgpt-pro-200',
    nav: 'ChatGPT Pro 200',
    title: 'ChatGPT Pro200 充值价格与订阅条件',
    description: '查看 ChatGPT Pro200 的参考起价，对比菲律宾区和美国区的交付方式与续费条件。',
    answer: 'Pro 200 的周用量高于 Pro 100；已有订阅时，先确认续费会延长账期还是覆盖原有天数。',
    audience: 'Pro 100 经常提前用完时，再看 Pro 200 是否提高了你常用模型的额度。',
    notes: [
      'OpenAI 文档列出此档在特定模型上的 Ultrafast 支持，以当前官方说明为准。',
      '未到期续费要求已有符合条件的订阅，不应当作首购路径。',
    ],
    question: '同价条目可以互换吗？',
    response: '不能仅按价格判断；先比较资格、交付方式和适用账号。',
    guide: 'compare-pro-tiers',
    related: ['chatgpt-pro-100', 'chatgpt-pro-500', 'codex-credits'],
    source: 'pro',
    tiers: ['pro200'],
  },
  {
    slug: 'chatgpt-pro-500',
    nav: 'ChatGPT Pro 500',
    title: 'ChatGPT Pro500 充值价格与重度使用指南',
    description: '核对 ChatGPT Pro500 商品的参考费用、已知期限及适合高负载使用时的选购条件。',
    answer: 'Pro 500 是当前三个 Pro 档中周用量最高的一档；是否值得选择，取决于持续的额度瓶颈及你实际使用的模型。',
    audience: '同时跑多个长任务时，先看中断原因。若是网络超时或工具报错，提高订阅档位未必有用。',
    notes: [
      '核对 Ultrafast 支持的模型，而不是沿用卖家标题中的倍数宣传。',
      '渠道地区和账号注册地不是一回事。请核对本人账号能否使用。',
    ],
    question: '可以只按商家旧倍数购买吗？',
    response: '不建议。请以 OpenAI 当前权益说明和账号内用量为准，并确认交付及费用。',
    guide: 'compare-pro-tiers',
    related: ['chatgpt-pro-200', 'chatgpt-pro-100'],
    source: 'pro',
    tiers: ['pro500'],
  },
  {
    slug: 'chatgpt-go',
    nav: 'ChatGPT Go',
    title: 'ChatGPT Go 会员充值价格与 Plus 区别',
    description: '查看 ChatGPT Go 菲区及埃及条目，比较 Go 和 Plus 的适用需求。',
    answer: 'Go 适合日常问答、上传和轻量编码；需要 Codex Cloud 时，再比较符合资格的 Plus 账号。',
    audience: '平时主要提问、看图片、读文件，可以从 Go 开始。需要云端编程时，请先查账号里的可用工具。',
    notes: [
      'OpenAI 将 Codex Cloud 与一般 Codex 使用区分开：Go 不含 Codex Cloud；符合资格的 Plus 账号仍受开放进度及设置影响。',
      '对订阅期限或地区未明确的商品，先向交易方核对书面条件。',
    ],
    question: 'Go 和 Plus 是同一个会员吗？',
    response: '不是。预算与可用功能都应独立比较。',
    guide: 'compare-pro-tiers',
    related: ['chatgpt-plus', 'chatgpt-price', 'codex-credits'],
    source: 'codexAccess',
    tiers: ['go'],
  },
  {
    slug: 'codex-credits',
    nav: 'Codex 点数',
    title: 'Codex 点数购买、额度价格与使用成本',
    description: '按每包点数对照 Codex 参考起价，区分 ChatGPT 内含额度、额外点数和 API。',
    answer:
      'Codex 商品按点数核对，不是会员月卡。比较前先确认点数适用账号、数量、有效期，以及当前订阅是否已经包含用量。',
    audience: '偶尔超出套餐额度，可以按次加购点数。API 调用单独计费。',
    notes: [
      '官方文档区分套餐内使用额度、额外点数或按量付费，以及 API 独立计费。',
      '每种点数包单独列出起价，比较时同时查看整包金额和点数。',
    ],
    question: '点数能直接当成 API 余额吗？',
    response: '不能。具体用途和账号限制请分别核对，点数到账后再查看余额。',
    guide: 'compare-pro-tiers',
    related: ['chatgpt-pro-100', 'chatgpt-pro-200', 'chatgpt-plus'],
    source: 'codex',
    tiers: ['codex'],
  },
  {
    slug: 'gemini-pro',
    nav: 'Gemini Pro',
    title: 'Gemini Pro 会员充值价格与订阅指南',
    description: '查看 Gemini Pro 参考起价、个人账号开通条件及 Google AI Pro 权益。',
    answer: 'Gemini Pro 订阅可能由不同渠道扣款。不同地区及渠道显示的期限和存储权益需用账号实际结算页面确认。',
    audience: '常用 Gmail 或 Google 文档时，可以先查工作账号是否已有相关权益，避免重复订阅。',
    notes: [
      'Google One 官方页面列出 Google AI Pro 与 Ultra。不能把商家名称里的权益视为本站兑现承诺。',
      '如果主要使用 Google 系应用，先比较集成场景，再与 ChatGPT Plus 的工具需求比较。',
    ],
    question: '不同渠道的权益相同吗？',
    response: '不是同一渠道，比较前先对齐账号地区、会员期限和售后主体。',
    guide: 'account-safety',
    related: ['gemini-ultra', 'chatgpt-plus'],
    source: 'google',
    tiers: ['gemini-pro'],
  },
  {
    slug: 'gemini-ultra',
    nav: 'Gemini Ultra',
    title: 'Gemini Ultra 订阅价格、购买条件与套餐区别',
    description: '比较 Gemini Ultra 5x 与 200 美元档的参考起价和条件，了解与 Google AI Pro 的区别。',
    answer: 'Gemini Ultra 5x 与 200 美元档分别列出起价。请先比较用量、存储空间和交付方式。',
    audience: '需要更高用量时，在 Google 账号内查看各档的模型限额和存储空间。',
    notes: [
      'Google One 官方列表把 Ultra 与 Pro 分列。不同地区实际权益和可订购条件由账号页面确定。',
      '若不需要 Ultra 的用量或存储规格，先比较 Pro。',
    ],
    question: 'Gemini Pro 和 Ultra 有什么区别？',
    response:
      'Google One 的方案表显示，Google AI Pro 已提供扩展的 Gemini 用量和文档工具集成，Ultra 的 Gemini 用量和存储更高。只需常规文档与分析先核对 Pro；已有使用记录证明 Pro 上限不足，再核对 Ultra 的当地档位、功能和结算价。',
    guide: 'account-safety',
    related: ['gemini-pro'],
    source: 'google',
    tiers: ['gemini-ultra'],
  },
  {
    slug: 'chatgpt-plus-renew',
    nav: 'ChatGPT Plus 续费',
    title: 'ChatGPT Plus 怎么续费？到期与未到期条件',
    description: '查看 ChatGPT Plus 的账单渠道、到期日、优惠资格及续费条件。',
    answer: '先看原付款渠道和下一账期。已过期与未过期不是同一资格；普通月卡不一定能接续已有会员。',
    audience: '打开上一笔收据，找到扣款方和下一账单日。已开启自动续费时，请勿重复购买。',
    notes: [
      '未到期：核对现有下一扣款和剩余时间，确认新购买是否延长或会同时扣费。',
      '已到期：确认账户中的订阅已结束，再核对新渠道能否对同一账号生效。',
    ],
    question: '半价资格能保留到下一期吗？',
    response: '优惠不一定延续。以当前账户和交易页面明确列出的优惠条件为准。',
    guide: 'first-purchase-renewal',
    related: ['chatgpt-plus', 'chatgpt-plus-ph', 'chatgpt-plus-us'],
    source: 'renewal',
    tiers: ['plus'],
    renewalOnly: true,
  },
  {
    slug: 'chatgpt-price',
    nav: 'ChatGPT 会员价格表',
    title: 'ChatGPT 会员多少钱一个月？Go、Plus 与 Pro 价格对比',
    description: '用一个月的口径对照 ChatGPT Go、Plus、Pro 官方标价和商城参考价，区分汇率、税费、历史报价和实际结算。',
    answer: '表中按型号列出人民币参考起价。历史仅比较同一商品、地区、期限及购买条件；只有一笔记录时不绘制趋势。',
    audience: '比较月费时选同一地区和相同开通条件。Codex 按点数收费，单独计算。',
    notes: [
      '历史标价不能当作今天的结算金额，也不能用一个地区的结算金额推断另一个地区。',
      '计算年费时，仅把明确的一月套餐按恒价估算，不把一次性点数或期限不明的套餐乘以 12。',
    ],
    question: '不同地区的月卡可以直接比价吗？',
    response: '各地区的渠道和资格可能不同。先看账号是否适用，再比较同周期、同资格的结算金额。',
    guide: 'price-differences',
    related: ['chatgpt-plus', 'chatgpt-pro-100', 'chatgpt-pro-200', 'chatgpt-pro-500'],
    source: 'chatgpt',
    tiers: ['go', 'plus', 'pro100', 'pro200', 'pro500'],
  },
];
export function landingItems(page: Landing, items: readonly PublicShopItem[] = shopItems) {
  return items.filter(
    (item) =>
      page.tiers.includes(item.tier) &&
      (!page.region || item.region === page.region) &&
      (!page.renewalOnly || item.eligibility === 'active' || item.eligibility === 'expired')
  );
}
export const landingIndexEntries = (now: Date) =>
  landings.flatMap((page) =>
    landingItems(page).length && Date.parse(observedAt) <= +now && Date.parse(updatedAt) <= +now
      ? [[`/ai/${page.slug}`, new Date(Math.max(Date.parse(observedAt), Date.parse(updatedAt))).toISOString()] as const]
      : []
  );
