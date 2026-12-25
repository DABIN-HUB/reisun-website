interface DecisionSection {
  id: string;
  title: string;
  answer: string;
  table?: { columns: readonly string[]; rows: readonly (readonly string[])[] };
  next?: { href: string; label: string };
}

export const topicDecisions: Readonly<Record<string, readonly DecisionSection[] | undefined>> = {
  'chatgpt-plus-ph': [
    {
      id: 'ph-plus-month',
      title: '菲律宾区 ChatGPT Plus：先看币种和交付',
      answer:
        '菲区 Plus 的官方结算金额和商城人民币参考价不是同一个数字。下单前先核对原价币种、一个月是否从兑换起算，以及店铺显示的交付方式；有日期的报价不代表当前价格。',
      next: { href: '/ai/guides/philippines-vs-us', label: '比较两地区的账单与资格' },
    },
    {
      id: 'ph-plus-eligibility',
      title: '首次购买与菲区 Plus 续费要查什么？',
      answer:
        '菲律宾 Plus 购买条件先查实际使用地、账号显示的资格和支付渠道。首次能买不等于还可以续费；没有确认原渠道接受该商品时，不用新开月卡尝试续订。',
      table: {
        columns: ['现状', '先核对', '暂停条件'],
        rows: [
          ['初次付费', '账号资格、支付条件、卡密用途与兑换期', '仅限优惠资格但账号未出现资格'],
          ['已有订阅', '管理续费的渠道、到期时间、是否允许延长', '有下一次扣款或未确认可衔接'],
        ],
      },
    },
  ],
  'chatgpt-plus-us': [
    {
      id: 'us-plus-invoice',
      title: '美区 ChatGPT Plus 的账单怎么看？',
      answer:
        '美区 Plus 订阅先看付款确认页的美元标价，再核对结账是否另计销售税及最后扣款币种。本站曾记录美区 iOS 月卡参考价，不代表网页或 Google Play 的同价承诺。',
    },
    {
      id: 'us-plus-renewal',
      title: '从原收据查下一次续订',
      answer:
        '美区 Plus 续费先找上一笔收据的商户：Apple 收据去 Apple 订阅，ChatGPT 网页收据从 ChatGPT 账单查。下一次扣款或取消状态以原管理入口显示为准。',
      next: { href: '/ai/guides/first-purchase-renewal#renewal-status', label: '按订阅状态核对续费' },
    },
  ],
  'chatgpt-pro-100': [
    {
      id: 'pro100-workload',
      title: '从 Plus 升到 Pro 100 值不值？',
      answer:
        '记录一周内因额度被迫停下的次数和等待时间。一次等 15 分钟不一定值得升级；如果类似任务每周中断四次，就是一小时，再把省下的时间和增量月费比较。不要将模型推理慢算作额度中断。',
      next: { href: '/ai/tools/cost#cost-formula', label: '算升档后的月预算' },
    },
    {
      id: 'pro100-spec',
      title: 'Pro 100 官方标价与商城参考金额',
      answer:
        'OpenAI 当前列出的 Pro 100 标价为每月 100 美元。表中的人民币是外部参考记录，不是按汇率换出来的官方实付价。商家所称 Pro 10X、卡密规格和官方 ChatGPT Pro 100 权益要分别核对。',
      next: { href: '/ai/guides/compare-pro-tiers#pro-naming', label: '对照 Pro 档位命名' },
    },
    {
      id: 'pro100-upgrade',
      title: '菲区 Plus 能直接升级 Pro 100 吗？',
      answer:
        '先用原账号在订阅管理页查看能否变更方案，再核对新账期和实付额。外部菲区月卡的可用不等于能升档；没确认现有权益怎么处理之前，不按新开价格重复下单。',
    },
  ],
  'chatgpt-pro-200': [
    {
      id: 'pro200-spec',
      title: 'ChatGPT Pro 200 一个月多少钱？',
      answer:
        '官方 Pro 200 标价为每月 200 美元；可否购买及含费总额由当前账号和购买渠道确认。外部商品写的 20X 不是官方权益保证，也不能从 20X 换算固定消息次数。',
      next: { href: '/ai/guides/compare-pro-tiers#pro-naming', label: '核对美元档与权益区别' },
    },
    {
      id: 'pro200-development',
      title: '多项目代码开发要从 Pro 100 升档吗？',
      answer:
        '例如一周做三次跨仓评审，每次因额度中断 20 分钟，合计影响一小时。把这个时间成本与 Pro 100、Pro 200 的月费差比较；构建速度、测试失败或审批等待不能作为升档收益。',
      next: { href: '/ai/codex-credits#codex-usage', label: '判断中断是不是额度导致' },
    },
    {
      id: 'pro200-switch',
      title: '从 Plus 或 Pro 100 升到 Pro 200 怎么结算？',
      answer:
        '先在账号的方案管理页看是否实际允许切换，再核对旧账期截止、是否抵扣与新账期起点。旧订阅还有剩余天数不代表必定按天退款，未显示抵扣金额不报差价。',
      table: {
        columns: ['原套餐', '实际需要确认'],
        rows: [
          ['Plus → Pro 200', '是否允许直接升档；旧账期如何结束，新账期从哪天开始'],
          ['Pro 100 → Pro 200', '是否有账单抵扣；变更时间和当前用量窗口是否同时改变'],
        ],
      },
    },
  ],
  'chatgpt-pro-500': [
    {
      id: 'pro500-budget',
      title: 'ChatGPT Pro 500 的月费和使用上限',
      answer:
        '官方 Pro 500 标价为每月 500 美元。商城人民币记录按商品和核价日另列，商家旧称 50X 不能代表当期有效价格或单位额度。',
      next: { href: '/ai/guides/compare-pro-tiers#pro-naming', label: '核对 Pro 档位与速度条件' },
    },
    {
      id: 'pro500-peaks',
      title: '只有忙的时候才需要高一档吗？',
      answer:
        '示例：高峰周八次额度中断、每次 20 分钟，合计 160 分钟；普通周一次只有 20 分钟。若高峰只偶尔出现，先判断能否调度低优先级任务，不用把高峰费用当成长期固定开支。最高档仍有模型与用量条件，并非无限。',
      next: { href: '/ai/tools/cost#cost-tradeoff', label: '比较偶发支出与持续月费' },
    },
    {
      id: 'pro500-switch',
      title: 'Pro 500 新开与 Pro 200 升档怎么判断？',
      answer:
        '新开先查账号与渠道是否接受这个档，原 Pro 200 用户先确认是否有可用变更选项、何时生效、下次扣多少钱。商家的“仅限新开”不能推成平台通用条件。',
    },
  ],
  'codex-credits': [
    {
      id: 'codex-usage',
      title: 'Codex 额度用完，先等恢复还是加购？',
      answer:
        '先查当前套餐内的 Codex 用量、剩余额度和恢复时间。只在已有用量不够、不能等到重置且账号支持积分加购时，才比较额外成本；买了 ChatGPT Plus 不等于必须再买 Codex。',
      table: {
        columns: ['当前使用方式', '在哪里查'],
        rows: [
          ['CLI、桌面版或 Agent 用 ChatGPT 账号登录', '先查订阅所含用量与账号的 Codex 使用设置'],
          ['当前工具用 API 密钥或独立项目计费', '看对应 API 项目的账单；不要用订阅额度抵扣公式'],
        ],
      },
      next: { href: '/ai/tools/cost#cost-tradeoff', label: '比较加购和升级成本' },
    },
    {
      id: 'codex-credit-spec',
      title: 'Codex Credits 从哪里买，最少可以买多少？',
      answer:
        'Codex 积分购买前，先看套餐额度何时恢复，再在本人账号的用量设置核对最小可买规格、结算金额和期限。外部商品此前记录的 250 或 500 点只是对应规格，不证明官方最低量，也不是 API 余额。若卖家交付的是另一个账号，不能当作给本人账号加积分；未确认积分归属不付款。',
    },
    {
      id: 'codex-credit-duration',
      title: '积分能用多久，过期怎么查？',
      answer:
        '用可用积分除以最近的非零日均消耗，再和距离到期的天数取较短者。举例：250 点、日均用 25 点，约能用 10 天；若 7 天后到期，就按 7 天安排。官方购买积分通常自购买起 12 个月到期；在日本于 2026 年 11 月 13 日之后购买的积分为 180 天，促销积分另查条款。100 美元能买多少积分看本人结账页。',
      table: {
        columns: ['类型', '核实位置'],
        rows: [
          ['未兑换卡密', '原订单里的最迟兑换日，不能当作积分已入账'],
          ['已购买积分', '查用量页的积分状态及官方积分条款'],
          ['套餐周期配额', '查对应窗口和重置时间，不把已付费积分当周期配额'],
        ],
      },
      next: {
        href: 'https://help.openai.com/en/articles/12642688-chatgpt-rate-card-for-plus-pro-and-business',
        label: 'OpenAI：积分与用量规则',
      },
    },
  ],
  'gemini-pro': [
    {
      id: 'gemini-pro-eligibility',
      title: 'Gemini Pro 订阅前，认准 Google AI Pro',
      answer:
        '看到 Gemini Pro 代充报价时，先分清 Gemini 产品和模型与 Google AI Pro 订阅。用本人账号在 Google One 核对可订方案、当期价格、地区、账号类型和已有订阅，并在付款前确认有效期及试用结束后是否扣款。开通后回原账号核对方案状态和下次付款；第三方代充不能替代资格验证。',
      next: { href: '/ai/gemini-ultra#ultra-family', label: '查看 Ultra 权益与家庭成员条件' },
    },
    {
      id: 'gemini-pro-terms',
      title: '三个月的价格和到期处理怎么核对？',
      answer:
        'Gemini Pro 三个月可能是体验、预付或承诺按月扣款，先看是否一次付清、由谁续订、何时恢复原价。没有可核实的三个月同口径报价时，不按单月价乘三；Google AI Pro 的卡密续费能力也需单独确认。',
      table: {
        columns: ['交付类型', '到期前要查'],
        rows: [
          ['试用或活动', '是否自动转付费，首笔费用和取消入口'],
          ['预付或兑换码', '兑换截止、会员起算和能否延长现有订阅'],
          ['连续订阅', '实际收款方、下期金额和管理平台'],
        ],
      },
    },
  ],
  'chatgpt-go': [
    {
      id: 'go-start',
      title: 'ChatGPT Go 的开通条件和价格',
      answer:
        '先确认实际所在地与账号能使用 Go，再从账号的升级方案查看月费、结算币种和下次扣款。目录中的记录不代表当前有货，未核实的期限定价不算月费。',
      next: { href: 'https://help.openai.com/en/articles/11989085-what-is-chatgpt-go', label: 'OpenAI：Go 订阅与开通' },
    },
    {
      id: 'go-light-usage',
      title: '偶尔问答和写作，要不要长期订 Go？',
      answer:
        '如果一周只做几次翻译、问答和短文改写，免费额度够用就先不订。经常上传文件再比较 Go；必须使用 Codex Cloud 再查看符合资格的 Plus。官方按月订阅和外部单次月卡分别核对，不假定两者都可单独续订。',
      next: { href: '/ai/tools/compare#plan-upgrade', label: '按任务对照 Go 和 Plus' },
    },
  ],
  'gemini-ultra': [
    {
      id: 'ultra-price',
      title: 'Gemini Ultra 先核实版本、期限和价格',
      answer:
        'Google AI Ultra 的实际价格以当前地区和账号的购买页为准。外部商品写的 20X 不是对所有模型或功能的承诺；此页只保留有日期的报价信息，不把上次缺货的记录当作可买。',
    },
    {
      id: 'ultra-family',
      title: 'Google AI Pro、Ultra 与家庭组怎么选？',
      answer:
        '先按实际任务对照 Pro 和 Ultra，常规文档和分析能由 Pro 完成时不用升档。Google One 开启家庭共享后，符合条件的功能使用共享 AI 积分，并非每个成员各有一份；具体功能的用量上限仍要分别核对。',
      table: {
        columns: ['角色', '购买前先核对'],
        rows: [
          ['个人方案', '本人账号能用的模型、功能与用量；每项以当前方案页为准'],
          ['家庭管理员', '管理订阅和成员的责任，哪些可共享，取消后何时失效'],
          ['家庭成员', '本人是否合格、是否能使用对应功能，以及用量是否共享'],
        ],
      },
      next: {
        href: 'https://support.google.com/googleone/answer/16287445?hl=en',
        label: 'Google One：核对家庭 AI 积分规则',
      },
    },
  ],
};
