// Local examples only. No customer, device or order records are read by these views.
export const sampleTime = (i: number) => `08:${String(i * 5).padStart(2, '0')}`;
export const stations = [
  {
    label: '上料机',
    metric: '上料速度',
    protocol: 'Modbus TCP',
    address: 'HR 0016',
    type: 'UInt16',
    unit: '件/分',
    readings: [24, 26, 25, 26, 26, 24, 25, 26, 0],
    status: '停机',
    event: '08:40 停机信号已送达，连接正常。',
  },
  {
    label: '加工中心',
    metric: '主轴温度',
    protocol: 'Modbus TCP',
    address: 'HR 0032',
    type: 'Int16 × 0.1',
    unit: '°C',
    threshold: 75,
    readings: [48, 49, 52, 57, 61, 66, 72, 78],
    status: '运行中',
    event: '08:35 温度超过 75°C，请检查冷却回路。',
  },
  {
    label: '检测工位',
    metric: '抽检合格率',
    protocol: 'OPC UA',
    address: 'ns=2;s=QC.Yield',
    type: 'Float',
    unit: '%',
    readings: [99, 99, 98, 98, 99, 100, 99],
    status: '断线',
    event: '08:35 连接中断，无法判断设备是否停机。',
  },
].map((station) => {
  const samples = Array.from({ length: station.status === '断线' ? 9 : station.readings.length }, (_, i) => {
    const value = station.readings[i] ?? null;
    const quality =
      value === null
        ? '断线，当前无数据'
        : station.threshold !== undefined && value > station.threshold
          ? '有效，超温'
          : '有效';
    return { time: sampleTime(i), value, quality };
  });
  return { ...station, samples };
});
export const purchases = [
  {
    code: 'PO-101',
    material: '轴承',
    ordered: 100,
    batches: [
      { serial: 'R-01', date: '06-03', qty: 50 },
      { serial: 'R-02', date: '06-06', qty: 30 },
    ],
    stock: 24,
    issue: '第二批重复提交怎么办？',
    explanation:
      '重试时沿用第二批的收货流水号。查到已入库，就返回原凭证，不再增加库存。只按采购单号去重，会误拦正常的第二批。',
  },
  {
    code: 'PO-102',
    material: '联轴器',
    ordered: 40,
    batches: [{ serial: 'R-03', date: '06-08', qty: 40 }],
    stock: 16,
    issue: '收齐后还能再入库吗？',
    explanation:
      '唯一一批的实收已等于订购数量。重发原流水只返回原凭证；若收到另一张凭证，先核实来源，不给已收齐的订单追加数量。',
  },
  {
    code: 'PO-103',
    material: '传感器',
    ordered: 12,
    batches: [],
    stock: 8,
    issue: '尚未到货，为什么有库存？',
    explanation: '账面余额全部来自期初。采购申请不产生入库流水，等库管员核实到货数量后才生成第一张凭证。',
  },
].map((order) => {
  let received = 0;
  const vouchers = order.batches.map((batch) => {
    received += batch.qty;
    return {
      ...batch,
      warehouse: '备件一库',
      role: '库管员',
      status: '已入库',
      balance: order.stock + received,
      waiting: order.ordered - received,
    };
  });
  return {
    ...order,
    question: `${order.code} ${order.issue}`,
    vouchers,
    receipts: vouchers.map((v) => v.qty),
    received,
    waiting: order.ordered - received,
    balance: order.stock + received,
  };
});
const acceptance = '按清单验收，验收通过后';
const drafts = [
  {
    version: 'V1',
    date: '06-03',
    status: '已退回',
    reviewer: '业务审核',
    note: '补充到货验收标准。',
    terms: ['设备到货后', '付款。'],
    milestone: ['06-18', '到货'],
    reason: '初稿以到货作为付款条件。',
    payment: '收货后付款',
    next: '修订后重提',
  },
  {
    version: 'V2',
    date: '06-05',
    status: '已撤回',
    reviewer: '法务审阅',
    note: '交付时间有变，需更新附件。',
    terms: ['设备到货后', acceptance, '付款。'],
    milestone: ['06-18', '验收'],
    reason: '按退回意见补充清单验收条件。',
    payment: '验收后付款',
    next: '更新交付日期',
  },
  {
    version: 'V3',
    date: '06-08',
    status: '已通过',
    reviewer: '财务复核',
    note: '按新版验收清单与付款期限执行。',
    terms: ['设备到货后', acceptance, ' 7 日内', '付款。'],
    milestone: ['06-22', '验收'],
    reason: '交付延期，调整验收日期并明确付款期限。',
    payment: '验收后 7 日内付款',
    next: '待签署后执行',
  },
].map((draft) => ({ ...draft, clause: draft.terms.join(''), delivery: draft.milestone.join(' ') }));

export const versions = drafts.map((draft, index) => {
  const previous = drafts[index - 1];
  const difference = (a: typeof draft, b: typeof draft) =>
    [
      ...a.terms.filter((term) => !b.terms.includes(term)),
      ...a.milestone.filter((part) => !b.milestone.includes(part)),
    ].map((part) => part.trim());
  return {
    ...draft,
    previous,
    changes: previous ? difference(draft, previous) : [],
    removed: previous ? difference(previous, draft) : [],
  };
});
export const shifts = [
  {
    date: '6 月 10 日',
    slots: [
      { time: '09:00', staff: '接待 A', booked: 2, capacity: 2, step: 2, note: '已到店，门店正在办理。' },
      { time: '14:00', staff: '接待 B', booked: 1, capacity: 2, step: 1, note: '门店已确认，等待到店。' },
      {
        time: '16:00',
        staff: '接待 A',
        booked: 1,
        capacity: 1,
        step: 1,
        note: '预约 A-0610 的原时段。只有改期成功，才会释放这一位。',
      },
    ],
  },
  {
    date: '6 月 11 日',
    slots: [
      { time: '10:00', staff: '接待 B', booked: 1, capacity: 2, step: 3, note: '服务已完成，门店已登记结果。' },
      {
        time: '13:00',
        staff: '接待 A',
        booked: 1,
        capacity: 2,
        step: 1,
        note: '一位顾客已确认到店。另一位是否可约，取决于门店确认结果。',
      },
      {
        time: '15:00',
        staff: '接待 B',
        booked: 1,
        capacity: 3,
        step: 0,
        note: '已收到预约，等待当班店员确认到店时间。',
      },
    ],
  },
];

export const replaySlots = [shifts[0].slots[2], shifts[1].slots[1]];
// Derive each frame from the original roster, never from the last render.
export function reschedule(phase: number) {
  const [from, to] = replaySlots;
  const taken = phase === 3 ? to.capacity : to.booked;
  const transfer = Number(phase === 2 && taken < to.capacity && from.booked > 0);
  return [
    { ...from, booked: from.booked - transfer },
    { ...to, booked: taken + transfer },
  ];
}
