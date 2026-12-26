import { evidenceStatus, type ContentEvidence } from '~/data/evidence';

export type CaseVariant = 'industrial' | 'enterprise' | 'contract' | 'mobile';

export interface CasePoint {
  title: string;
  description: string;
}

export interface CaseStudy {
  id: string;
  title: string;
  category: string;
  summary: string;
  /** 概念方案的设计选型，不是项目实际使用记录。 */
  stack: string[];
  variant: CaseVariant;
  label: '演示案例';
  evidence?: ContentEvidence;
  solutionIds?: string[];
  serviceIds?: string[];
  postSlugs?: string[];
  scope: string[];
  background: string[];
  painPoints: CasePoint[];
  approach: CasePoint[];
  features: CasePoint[];
  architecture: {
    layer: string;
    technology: string;
    description: string;
  }[];
  screens: {
    title: string;
    description: string;
    highlights: string[];
  }[];
  /** 预期设计目标，不是已测得的业务成果。 */
  value: CasePoint[];
  boundary: string;
}

export const caseDemoNotice = '本页面为自主设计的系统演示，使用模拟数据。';

export const cases: CaseStudy[] = [
  {
    id: 'industrial-iot-monitoring',
    title: '工业物联网采集与监控平台',
    category: '工业物联网',
    summary: '切换工位，对照采样时间和趋势，区分停机、温度告警与断线。',
    stack: ['Java / Spring Boot', 'Vue 3 / TypeScript', 'PostgreSQL', 'MQTT / Modbus TCP'],
    variant: 'industrial',
    label: '演示案例',
    evidence: {
      status: evidenceStatus.concept,
      summary: '工位读数和告警均为模拟数据，未连接现场设备。',
      sources: [
        'src/data/cases.ts#industrial-iot-monitoring',
        'src/components/corporate/Demo.astro',
        'src/pages/cases/[slug].astro',
      ],
      pending: ['获授权的采集实现材料', '脱敏的设备型号、协议范围与联调记录', '客户案例公开授权及可追溯成果依据'],
    },
    solutionIds: ['industrial'],
    serviceIds: ['industrial-iot', 'data-integration', 'java-enterprise'],
    postSlugs: ['java-industrial-collection-architecture', 'modbus-tcp-opc-ua-integration'],
    scope: ['设备与点位建模', '采集运行工作台', '告警与历史追溯'],
    background: [
      '设备来自不同批次，值班人员需要把设备档案、采集点位和告警放在一起看。保存配置、启动任务、建立连接和成功采样是四个不同的状态。',
    ],
    painPoints: [
      {
        title: '协议和点位资料分散',
        description: '协议参数、设备档案和点位映射分散，排查时难以判断问题发生在配置、连接还是数据转换环节。',
      },
      {
        title: '一个“在线”不足以说明状态',
        description: '采集进程运行不等于设备可达，历史读数也不等于当前读数，需要让未知、异常和正常有明确区别。',
      },
      {
        title: '告警缺少设备和点位信息',
        description: '只看到告警文字，无法同时了解关联设备、点位、阈值规则和处理记录，容易丢失排查线索。',
      },
    ],
    approach: [
      {
        title: '先统一设备与点位模型',
        description:
          '用设备、连接、点位和采集任务记录现场信息；协议适配器承担数据读取与转换，业务页面不直接绑定某一种协议。',
      },
      {
        title: '再建立分层运行视图',
        description:
          '分别展示期望配置、任务执行、连接状态和最近成功采集时间；保留最后一次已知读数时，同时标注其时间与过期状态。',
      },
      {
        title: '把告警带回处理流程',
        description: '按设备和规则关联告警、确认记录与历史趋势，让值班人员沿着同一条线索查看原因、记录判断并交接。',
      },
    ],
    features: [
      { title: '设备档案', description: '按站点、产线与设备类型组织资产，关联连接参数、维护说明和点位清单。' },
      { title: '协议配置', description: '按协议呈现必要字段与校验提示，区分保存配置、请求启动和实际连接结果。' },
      {
        title: '点位工作台',
        description: '定义标识、数据类型、单位与读取方式，提供转换规则和数据质量标记的配置项。',
      },
      { title: '运行监控', description: '并列呈现采集任务、连接状态、读数与成功时间，不把未知状态显示为正常。' },
      { title: '告警处理', description: '设计规则、触发记录、确认与处理备注，保留操作人和关联设备。' },
      { title: '历史查询', description: '按设备、点位和时间范围检索历史数据，明确空数据、读取失败与数据过期的区别。' },
    ],
    architecture: [
      {
        layer: '现场接入层',
        technology: 'MQTT / Modbus TCP 适配设计',
        description: '规划协议适配、连接生命周期、点位读取与质量标记；官网演示不连接现场设备。',
      },
      {
        layer: '采集与应用层',
        technology: 'Java / Spring Boot',
        description: '管理设备配置，调度采集任务，统一数据格式并执行告警规则。',
      },
      {
        layer: '数据层',
        technology: 'PostgreSQL / 历史数据分区设计',
        description: '存储设备档案、点位定义、告警和读数，历史数据分区按采集规模评估。',
      },
      {
        layer: '操作界面',
        technology: 'Vue 3 / TypeScript',
        description: '在设备工作台查看趋势、处理异常并核对告警记录。',
      },
    ],
    screens: [
      {
        title: '采集运行总览',
        description: '查看工位状态、采样时间和趋势，读数过期时只显示历史值。',
        highlights: ['运行与连接分开', '异常优先', '采样趋势'],
      },
      {
        title: '设备与点位工作台',
        description: '按设备核对连接配置、点位定义、单位和换算规则。',
        highlights: ['配置分组', '完整单位', '最后采样时间'],
      },
      {
        title: '告警追溯视图',
        description: '从温度告警查回阈值、关联点位、历史区间和处理说明。',
        highlights: ['规则关联', '处理记录', '历史区间'],
      },
    ],
    value: [
      { title: '核对点位', description: '按设备查协议、地址、单位和换算方式。' },
      { title: '区分故障', description: '结合连接状态与采样时间判断读数是否过期。' },
      { title: '对接业务系统', description: '按 MES、能源管理或运维系统的接口约定提供数据。' },
    ],
    boundary: '现场接入需按设备协议、网络和数据规模联调。吞吐量与兼容性须现场验证，监控看板不能替代设备安全控制。',
  },
  {
    id: 'enterprise-erp',
    title: 'ERP 企业运营协同系统',
    category: '企业管理',
    summary: '选择一张采购单，查看分批收货后还有多少待收、库存增加了多少。',
    stack: ['Java / Spring Boot', 'Vue 3 / TypeScript', 'PostgreSQL', '角色与数据权限'],
    variant: 'enterprise',
    label: '演示案例',
    evidence: {
      status: evidenceStatus.concept,
      summary: '单据来自虚拟企业，库存数字只用于演示入库和出库。',
      sources: [
        'src/data/cases.ts#enterprise-erp',
        'src/components/corporate/Demo.astro',
        'src/pages/cases/[slug].astro',
      ],
      pending: ['获授权的业务模块实现材料', '脱敏的单据规则、权限与库存核对记录', '客户案例公开授权及可追溯成果依据'],
    },
    solutionIds: ['enterprise'],
    serviceIds: ['enterprise-management', 'java-enterprise', 'data-integration'],
    postSlugs: ['spring-boot-enterprise-architecture', 'enterprise-digital-transformation'],
    scope: ['订单与采购协同', '库存与出入库', '经营台账与权限'],
    background: [
      '销售按订单提出需求，采购员补货，仓库按到货批次收货。用同一套物料编码和来源单号，就能把订单、收发货记录与结算资料对应起来。',
    ],
    painPoints: [
      {
        title: '数据口径各自维护',
        description: '客户、供应商与商品名称在多个表格中重复维护，同一对象难以被稳定识别。',
      },
      {
        title: '单据与库存缺少关联',
        description: '订单状态、待入库数量和实际库存分别更新，业务人员很难知道一个库存变化来自哪张单据。',
      },
      {
        title: '协作边界不清晰',
        description: '不同岗位需要看到和处理的信息不同，单纯按菜单分权限不足以表达组织与数据范围。',
      },
    ],
    approach: [
      {
        title: '统一物料和仓库编码',
        description: '统一商品、客户、供应商、仓库与组织的标识和维护规则，保留停用状态而不是删除已被单据引用的对象。',
      },
      {
        title: '让单据驱动业务变动',
        description:
          '围绕草稿、审核、执行与关闭组织流转，库存变动关联来源单据；撤销与冲销保留原始轨迹，不直接覆盖历史。',
      },
      {
        title: '把权限放回具体岗位',
        description: '按角色、组织和业务范围设计可见与可操作边界，让销售、采购、仓储和管理人员使用同一套业务语言。',
      },
    ],
    features: [
      { title: '基础资料', description: '集中管理商品、往来单位与仓库，明确编码、状态与历史引用关系。' },
      { title: '销售订单', description: '组织订单明细、交付计划和执行状态，关联后续采购或出库单据。' },
      { title: '采购协同', description: '从需求形成采购单，记录到货、验收与入库的关联关系。' },
      { title: '库存台账', description: '区分账面、占用与可用数量，按来源单据追溯出入库变动。' },
      { title: '经营视图', description: '按明确口径设计订单和库存汇总，区分业务统计与财务核算。' },
      { title: '角色与审计', description: '规划岗位权限、组织数据范围和关键操作留痕，避免只依赖页面按钮控制。' },
    ],
    architecture: [
      {
        layer: '业务工作台',
        technology: 'Vue 3 / TypeScript',
        description: '按采购、仓储等岗位组织待办、单据与查询界面。',
      },
      {
        layer: '应用服务',
        technology: 'Java / Spring Boot',
        description: '按订单、采购和库存划分业务模块，在应用边界校验操作条件与数据范围。',
      },
      {
        layer: '数据与事务',
        technology: 'PostgreSQL',
        description: '规划主数据、单据、库存流水和审计记录，在事务边界内维护单据与库存的一致性。',
      },
      {
        layer: '集成边界',
        technology: '接口契约 / 导入导出设计',
        description: '为财务或第三方系统预留映射和对账边界；演示不连接真实财务、税务或支付服务。',
      },
    ],
    screens: [
      {
        title: '运营工作台',
        description: '按采购单列出订购、实收、待收数量，找出需要跟进的批次。',
        highlights: ['岗位待办', '单据入口', '口径说明'],
      },
      {
        title: '订单协同视图',
        description: '从一张订单查看关联采购、交付安排与执行记录，设计信息可追踪的单据链。',
        highlights: ['状态流转', '关联单据', '变更记录'],
      },
      {
        title: '库存追溯视图',
        description: '在库存汇总下查看明细流水与来源单据，让数量变化有据可查。',
        highlights: ['库存口径', '来源明细', '冲销说明'],
      },
    ],
    value: [
      { title: '统一物料编码', description: '采购和仓库共用一份物料档案，避免同一种零件出现两个编号。' },
      { title: '查库存来源', description: '从库存流水查回采购单、收货批次和冲销凭证。' },
      { title: '逐步扩展', description: '从订单和库存开始，按需补充费用与结算接口。' },
    ],
    boundary: '库存与成本规则、组织结构及外部接口需按项目约定。本例不涉及会计核算、报税或支付。',
  },
  {
    id: 'contract-workflow',
    title: '合同审批与履约流程平台',
    category: '流程协同',
    summary: '切换送审版本，核对审批人当时看到的文件、付款条款和履约计划。',
    stack: ['Java / Spring Boot', 'Vue 3 / TypeScript', 'PostgreSQL', '流程状态机'],
    variant: 'contract',
    label: '演示案例',
    evidence: {
      status: evidenceStatus.concept,
      summary: '合同和审批记录均为示例，未接入电子签章。',
      sources: [
        'src/data/cases.ts#contract-workflow',
        'src/components/reisun/SystemPreview.astro (contract, approvalSteps)',
        'src/pages/cases/[slug].astro',
      ],
      pending: [
        '获授权且不含合同原件的技术说明',
        '脱敏的版本关联、审批权限与流程核验记录',
        '案例文字和示意素材的公开授权',
      ],
    },
    solutionIds: ['contract'],
    serviceIds: ['enterprise-management', 'java-enterprise', 'data-integration'],
    postSlugs: ['spring-boot-enterprise-architecture', 'enterprise-digital-transformation'],
    scope: ['合同资料与版本', '条件审批流程', '履约事项与归档'],
    background: [
      '业务、法务和财务分头审核，意见散落在聊天记录里。把每次送审的原文和审批意见一起保存，后续才能核对签署版并安排履约。',
    ],
    painPoints: [
      {
        title: '文本版本与审批脱节',
        description: '审批意见指向的文本不明确，修改后的附件可能覆盖旧版本，难以还原当时的审核依据。',
      },
      {
        title: '审批条件依赖口头约定',
        description: '合同类型、金额区间与组织不同，审核路径也可能不同，需要把条件与退回处理说明清楚。',
      },
      {
        title: '批准之后仍有工作',
        description: '付款、交付、到期和归档事项缺少统一入口，审批通过并不意味着履约已完成。',
      },
    ],
    approach: [
      {
        title: '让审批绑定明确版本',
        description:
          '以合同版本形成待审核快照；发起新版本时保留旧版本及其意见，避免将历史审批自动解释为对新文本的认可。',
      },
      {
        title: '显式表达流转规则',
        description: '根据合同类别、金额与组织设计条件节点，区分待审批、退回、撤回和通过；每个节点都有明确的操作边界。',
      },
      {
        title: '从审批延伸到履约',
        description:
          '将付款、交付和续约等事项关联到合同台账，记录负责人、计划日期与处理说明，不把审批完成等同于合同完成。',
      },
    ],
    features: [
      { title: '合同起草', description: '组织基本信息、合同类型、相对方与附件，提示必填资料和待确认事项。' },
      { title: '版本管理', description: '保留版本说明、变更记录与对应附件，展示审批所依据的文本版本。' },
      { title: '条件审批', description: '规划按业务条件选择节点的流转规则，明确退回、撤回和重新提交的状态。' },
      { title: '审批工作台', description: '聚合待办、意见和流程轨迹，在合同上下文内呈现审批依据。' },
      { title: '履约提醒', description: '为付款、交付、到期和续约事项设置负责人和提醒日期。' },
      {
        title: '档案与权限',
        description: '按角色和合同范围规划文件访问、下载和操作留痕，不将附件地址公开为通用访问入口。',
      },
    ],
    architecture: [
      {
        layer: '协作界面',
        technology: 'Vue 3 / TypeScript',
        description: '按角色展示起草、审核和履约工作。',
      },
      {
        layer: '流程与业务',
        technology: 'Java / Spring Boot / 流程状态机',
        description: '按业务规则校验合同状态、条件节点与审批操作。',
      },
      {
        layer: '资料与记录',
        technology: 'PostgreSQL / 对象存储接口设计',
        description: '规划合同元数据、版本快照、审批轨迹与附件权限，文件内容与访问授权分开管理。',
      },
      {
        layer: '外部服务边界',
        technology: '通知与电子签章适配接口',
        description: '仅预留通知和签章的集成边界；本地展示未接入消息、电子签章或实名认证服务。',
      },
    ],
    screens: [
      {
        title: '合同协作工作台',
        description: '把待审批合同、履约事项与流程状态放在一处，示例人员与事项均为虚构。',
        highlights: ['角色待办', '状态分组', '履约入口'],
      },
      {
        title: '版本与审批视图',
        description: '围绕一个明确版本组织附件、变更说明和节点意见，不混用其他版本的审批结果。',
        highlights: ['版本快照', '节点意见', '退回路径'],
      },
      {
        title: '履约台账视图',
        description: '按合同查看交付和付款计划，记录责任人和办理状态。',
        highlights: ['计划事项', '责任角色', '归档说明'],
      },
    ],
    value: [
      { title: '找回审批原文', description: '从审批实例查回当时提交的版本和附件。' },
      { title: '明确审批权限', description: '依据组织授权设置退回、撤回和重新送审条件。' },
      { title: '跟进履约', description: '签署后按责任人跟踪交付、付款和归档事项。' },
    ],
    boundary: '本例不提供法律意见、电子签约、实名认证或合规认证。文件保留期限、签章效力及访问范围需由项目责任方确认。',
  },
  {
    id: 'mobile-service',
    title: '小程序预约与服务管理',
    category: '小程序应用',
    summary: '选择日期和时段，查看接待排班、剩余名额与改期处理进度。',
    stack: ['微信小程序 / TypeScript', 'Java / Spring Boot', 'PostgreSQL', 'Vue 3 管理端'],
    variant: 'mobile',
    label: '演示案例',
    evidence: {
      status: evidenceStatus.concept,
      summary: '页面展示预约和排班流程，不能提交真实预约。',
      sources: [
        'src/data/cases.ts#mobile-service',
        'src/components/corporate/Demo.astro',
        'src/pages/cases/[slug].astro',
      ],
      pending: ['获授权的小程序与预约后端材料', '脱敏的容量、幂等及平台接入核验记录', '平台主体及案例素材公开授权'],
    },
    solutionIds: ['mobile'],
    serviceIds: ['miniapp-mobile', 'java-enterprise'],
    postSlugs: ['spring-boot-enterprise-architecture', 'docker-deployment-practice'],
    scope: ['移动预约入口', '门店排期工作台', '服务记录与跟进'],
    background: [
      '顾客选定门店和时段后，需要知道预约是否成立。店员则要依据排班处理改期、登记到店和完成服务，双方看到的进度应来自同一张预约单。',
    ],
    painPoints: [
      {
        title: '预约信息无法进入排期',
        description: '表单或聊天记录中的预约需要人工重新整理，用户选择的时段也未必与门店的实际容量一致。',
      },
      {
        title: '状态变化缺少反馈',
        description: '用户不清楚预约是否被确认，门店也难以统一处理改期、取消和已到店等不同状态。',
      },
      {
        title: '移动入口与后台各自独立',
        description: '服务目录、门店排期和服务记录缺少关联，运营人员难以在同一上下文内跟进。',
      },
    ],
    approach: [
      {
        title: '围绕预约任务组织移动页面',
        description: '让用户按服务、门店与时段完成选择，在确认前展示预约内容和取消规则，不用后台结构直接堆叠手机页面。',
      },
      {
        title: '让预约服从容量与状态规则',
        description: '规划时段容量、占位与确认规则，重复提交使用幂等标识；改期和取消先检查当前状态，再回收或调整容量。',
      },
      {
        title: '用管理端衔接服务跟进',
        description:
          '将排期、接待和服务记录放在门店工作台，移动端与管理端围绕同一预约单交换状态，明确各自可操作的范围。',
      },
    ],
    features: [
      { title: '服务目录', description: '呈现服务说明、可预约门店和预约须知，让用户先了解再选择。' },
      { title: '时段预约', description: '规划可约日期、时段容量和提交确认，展示无可用时段与提交失败时的恢复方向。' },
      {
        title: '预约进度',
        description: '组织待确认、已确认、已完成和已取消等状态，避免用模糊的“处理中”代替业务说明。',
      },
      { title: '门店排期', description: '按日期和服务查看预约，管理门店营业安排与临时不可预约时段。' },
      { title: '服务记录', description: '关联到店与服务处理记录，按岗位限制用户资料的可见范围。' },
      {
        title: '消息与运营入口',
        description: '规划用户授权后的提醒和服务内容维护，通知、支付与平台登录均未实际接入。',
      },
    ],
    architecture: [
      {
        layer: '用户移动端',
        technology: '微信小程序 / TypeScript',
        description: '浏览服务、选择时段并查询预约进度。',
      },
      {
        layer: '预约应用服务',
        technology: 'Java / Spring Boot',
        description: '由后端处理身份边界、容量校验、幂等提交与状态流转。',
      },
      {
        layer: '业务数据',
        technology: 'PostgreSQL',
        description: '规划门店、服务、排期、预约单与服务记录，使用一致的状态和关联标识。',
      },
      {
        layer: '门店与运营端',
        technology: 'Vue 3 / 平台服务适配接口',
        description: '设计排期和内容维护入口；登录、订阅通知与支付需在真实项目取得授权并单独接入。',
      },
    ],
    screens: [
      {
        title: '移动服务首页',
        description: '以服务选择和预约入口为重点，让手机上的首要操作不被运营信息淹没。',
        highlights: ['服务目录', '清晰入口', '模拟门店'],
      },
      {
        title: '预约确认与进度',
        description: '确认页说明所选服务与时段，记录页表达改期、取消和完成后的下一步。',
        highlights: ['确认信息', '业务状态', '恢复方向'],
      },
      {
        title: '门店排期工作台',
        description: '围绕日期和门店组织容量、预约和接待记录，说明移动入口背后的业务协同。',
        highlights: ['时段容量', '预约列表', '服务跟进'],
      },
    ],
    value: [
      { title: '简化预约', description: '在手机上查找可用时段和最近一次处理结果。' },
      { title: '避免重复占位', description: '门店和用户共用容量规则，提交时校验剩余名额。' },
      { title: '按需接入平台', description: '按授权范围评估登录、通知和支付接口。' },
    ],
    boundary: '这里不收集个人资料，也不接入微信登录、订阅消息或支付。发布小程序还需准备主体资质和隐私授权。',
  },
];

export const caseCategories = [...new Set(cases.map((item) => item.category))];
