// Local examples only. No customer, device or order records are read by these views.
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
];
export const sampleTime = (i: number) => `08:${String(i * 5).padStart(2, '0')}`;
export const purchases = [
  { code: 'PO-101', material: '轴承', ordered: 100, receipts: [50, 30], stock: 24 },
  { code: 'PO-102', material: '联轴器', ordered: 40, receipts: [40], stock: 16 },
  { code: 'PO-103', material: '传感器', ordered: 12, receipts: [], stock: 8 },
].map((order) => {
  const received = order.receipts.reduce((sum, qty) => sum + qty, 0);
  return { ...order, received, waiting: order.ordered - received, balance: order.stock + received };
});
export const versions = [
  {
    version: 'V1',
    date: '06-03',
    status: '已退回',
    reviewer: '业务审核',
    note: '补充到货验收标准。',
    clause: '设备到货后付款。',
    delivery: '06-18 到货',
    payment: '收货后付款',
    next: '修订后重提',
  },
  {
    version: 'V2',
    date: '06-05',
    status: '已撤回',
    reviewer: '法务审阅',
    note: '交付时间有变，需更新附件。',
    clause: '到货后按清单验收，验收通过后付款。',
    delivery: '06-18 验收',
    payment: '验收后付款',
    next: '更新交付日期',
  },
  {
    version: 'V3',
    date: '06-08',
    status: '已通过',
    reviewer: '财务复核',
    note: '按新版验收清单与付款期限执行。',
    clause: '按清单验收，验收通过后 7 日内付款。',
    delivery: '06-22 验收',
    payment: '验收后 7 日内付款',
    next: '待签署后执行',
  },
];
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
        step: 0,
        note: '预约 A-0610 正在申请改期，原时段仍为顾客保留。',
      },
    ],
  },
  {
    date: '6 月 11 日',
    slots: [
      { time: '10:00', staff: '接待 B', booked: 1, capacity: 2, step: 3, note: '服务已完成，门店已登记结果。' },
      { time: '13:00', staff: '接待 A', booked: 1, capacity: 2, step: 1, note: '已有一笔预约确认，另有一位可供改期。' },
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
