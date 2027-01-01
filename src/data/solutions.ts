import { evidenceStatus, type ContentEvidence } from '~/data/evidence';

export type SolutionVariant = 'industrial' | 'enterprise' | 'contract' | 'mobile';

export interface SolutionPoint {
  title: string;
  description: string;
}

export interface SolutionArchitectureDefinition {
  title: string;
  description: string;
  layers: {
    title: string;
    description: string;
    items: string[];
  }[];
  crossCutting: string[];
}

export interface Solution {
  id: SolutionVariant;
  title: string;
  summary: string;
  variant: SolutionVariant;
  icon: string;
  audience: string;
  question: string;
  answer: string;
  walkthrough: SolutionPoint;
  startingPoint: string;
  problems: SolutionPoint[];
  architecture: SolutionArchitectureDefinition;
  advantages: SolutionPoint[];
  modules: (SolutionPoint & { features: string[] })[];
  workflow: SolutionPoint[];
  deliverables: string[];
  boundaries: string[];
  technologies: string[];
  serviceIds: string[];
  preparation?: string[];
  caseIds?: string[];
  postSlugs?: string[];
  evidence?: ContentEvidence;
}

export const solutions: Solution[] = [
  {
    id: 'industrial',
    title: '工业设备采集与监控方案',
    summary: '把 PLC 和仪表数据接入看板，分清停机、断线和读数异常。',
    variant: 'industrial',
    icon: 'tabler:cpu',
    audience: '适合需要接入 PLC、仪表或监控多条产线的工厂。',
    question: '断线的十分钟，哪些温度能补回来？',
    answer:
      '网关与平台断开后，当前温度留空。重连时先查网关缓存：读到但没送达的样本可以补传，设备没回报的那一格仍要留空。',
    walkthrough: {
      title: '区分补采时间与采样时间',
      description:
        '网关通过 Modbus TCP 只读 PLC 寄存器，用 MQTT 上报。平台从网关补采历史时，按点位、原采样时间和序号核对。补传不能刷新当前值，曲线也不能跨过缺测点。',
    },
    startingPoint:
      '先选一台 PLC，备好设备型号、协议手册、网络范围和一组已知原始值。对照仪表核准点位映射表，再看每条采样记录的质量标记。',
    problems: [
      {
        title: '接入前先核对点位表',
        description: '同一台 PLC 上，温度可能需要除以 10，运行信号只占一位。联调时对照仪表核准地址、单位和换算方式。',
      },
      {
        title: '产量为零，还是采集断了？',
        description: '停机时仍有新的采样时间。网络中断后，保留最后一次读数并标明时间，避免把旧数据算进本班产量。',
      },
      {
        title: '交班时查一条超温告警',
        description: '从告警时间回看主轴温度曲线，核对当班人员何时接手、采取了哪些措施。',
      },
    ],
    architecture: {
      title: '仪表上的数值怎样传到看板',
      description:
        '设备端只读点位。网关把原始值、换算后的读数和采样时间一起交给数据服务。现场与看板数字不同，就能逐项比对。',
      layers: [
        {
          title: '现场设备',
          description: '确认设备与点位',
          items: ['PLC / 仪表', '传感器 / 网关', '设备协议与点位表'],
        },
        {
          title: '边缘采集',
          description: '按现场条件适配',
          items: ['协议适配', '采集调度', '连接与重试', '质量标记'],
        },
        {
          title: '数据服务',
          description: '保留来源与过程',
          items: ['点位映射', '历史存储', '规则处理', '业务数据接口'],
        },
        {
          title: '业务应用',
          description: '围绕任务使用数据',
          items: ['设备监控', '趋势查询', '告警处理', '业务系统集成'],
        },
      ],
      crossCutting: ['访问控制', '运行日志', '配置管理', '时间与数据口径'],
    },
    advantages: [
      {
        title: '接入范围可逐步扩展',
        description: '以设备和协议适配边界组织接入逻辑，先完成代表设备联调，再扩展同类设备与业务场景。',
      },
      {
        title: '采集状态与业务状态分开',
        description: '分别呈现连接情况、读取结果和业务指标，避免用一个绿色状态掩盖链路中的未知问题。',
      },
      {
        title: '让业务系统用得上数据',
        description: '围绕点位模型与接口契约输出数据，为生产、设备管理和报表应用保留集成路径。',
      },
    ],
    modules: [
      {
        title: '设备与点位管理',
        description: '点位表上的地址、单位和倍率分别存放。仪表从摄氏度改成十分之一摄氏度时，只需调整对应点位的换算。',
        features: ['设备分组与基本资料', '连接参数与点位映射', '数据类型、单位与采集周期'],
      },
      {
        title: '采集运行与监测',
        description: '设备断开后保留上次读数和时间。重新连上后，收到新的有效采样再恢复实时显示。',
        features: ['连接与读取状态', '采集质量与最后更新时间', '错误记录与重连策略'],
      },
      {
        title: '数据应用与联动',
        description: '点开超温告警，能看到当时的读数、触发阈值和前后几次采样。交班时可以查谁确认过这条告警。',
        features: ['实时值与历史趋势', '告警规则与处理记录', '报表导出与业务接口'],
      },
    ],
    workflow: [
      { title: '确认接入条件', description: '收集设备型号、协议资料、点位表与现场网络条件。' },
      { title: '代表设备联调', description: '按约定比对读数、单位、字节序和时间戳，记录断连恢复结果与未覆盖条件。' },
      { title: '开发数据链路', description: '按确认范围开发采集、存储、规则与展示，约定数据过期、缓存和补传策略。' },
      {
        title: '分批验收与交接',
        description: '按设备批次和约定工况验收，移交配置、运行记录与维护方法，不外推至未验设备。',
      },
    ],
    deliverables: [
      '设备清单、点位表、支持的协议和验收方法',
      '采集服务、管理界面源码与配置',
      '数据模型、字段映射、业务接口与保留策略说明',
      '联调记录、部署步骤与故障恢复说明',
    ],
    boundaries: [
      '协议名称仅表示拟评估方向；设备型号、固件、协议版本、点位和采集周期以资料与联调结果为准，不承诺全厂商兼容或数据零丢失。',
      '默认讨论只读采集。硬件采购、工业网络改造、现场施工及写入控制不默认包含，不替代设备安全控制系统。',
    ],
    technologies: ['Java', 'Modbus / OPC UA / MQTT（按设备评估）', 'Vue', '关系型 / 时序数据存储'],
    serviceIds: ['industrial-iot', 'data-integration', 'java-enterprise'],
    preparation: [
      '找一台方便联调的设备，提供型号、固件版本和协议说明。',
      '从点表里挑几个有代表性的寄存器或节点，注明类型、字节序、单位和倍率，附一份脱敏读数。',
      '说明多久采一次、最多能延迟多久、历史数据留多久，以及断网和超限时希望怎么处理。',
      '联调前确认网络、只读授权、联系人和可用时间。要接其他系统时请准备接口说明，别发送密码或密钥。',
    ],
    caseIds: ['industrial-iot-monitoring'],
    postSlugs: ['java-industrial-collection-architecture', 'modbus-tcp-opc-ua-integration'],
    evidence: {
      status: evidenceStatus.concept,
      summary: '采样值来自模拟设备。实际接入前需要用现场仪表核对协议、量程和采样频率。',
      sources: ['src/data/solutions.ts', 'src/components/corporate/Demo.astro', 'src/components/corporate/Flow.astro'],
      pending: ['获授权的协议实现与运行记录', '具体设备、固件及点位的联调结论', '接入规模、采集周期和异常恢复验收口径'],
    },
  },
  {
    id: 'enterprise',
    title: 'ERP / OA 业务协同方案',
    summary: '从采购审批跟踪到分批入库，按原单查看实收、待收和库存变化。',
    variant: 'enterprise',
    icon: 'tabler:building-community',
    audience: '适合有采购、仓储和审批需求的企业。',
    question: '两张收货单，三次提交',
    answer:
      '采购单 PO-101 订了 100 件轴承。仓库第二批收货后没收到回执，再次提交收货单 R-02。ERP 按仓库和收货流水号查到原凭证，库存仍是 104 件。',
    walkthrough: {
      title: '把第二次提交的数量改掉',
      description:
        '仓库和流水号没变，数量却与原记录不同。这时要暂停入账，把两次数量并排列给库管员复核，不能覆盖原凭证或新记一笔。',
    },
    startingPoint:
      '用一张已审批的采购单，按物料编码找到原单行。把每批收货流水和入库回执挂到这一行，采购看还差多少，财务按批次对账。',
    problems: [
      {
        title: '采购和仓库用不同的物料编码',
        description: '供应商写的是轴承型号，仓库用内部料号。收货时按对应关系找到原单，避免同一种物料建两份库存。',
      },
      {
        title: '分两批到货，仓库怎么记？',
        description:
          '订了 100 件，第一次到 50 件，第二次到 30 件。仓库分别登记两次，采购员在原单上还能看到 20 件待收。',
      },
      {
        title: '从库存余额查到入库单',
        description: '盘点发现数量不符时，按物料查看每一笔出入库流水，再回到原始单据核对经手人和数量。',
      },
    ],
    architecture: {
      title: '一张采购单，从申请到入库',
      description: '已有 ERP 的企业可以继续在原系统开采购单。仓库按批次回传实收数量，两边凭采购单号和收货流水号对账。',
      layers: [
        { title: '统一入口', description: '按岗位组织工作', items: ['业务工作台', '审批待办', '移动填报'] },
        { title: '业务模块', description: '围绕单据协同', items: ['采购与库存', '项目与费用', '办公审批', '查询报表'] },
        { title: '共享能力', description: '复用规则与基础', items: ['组织权限', '流程规则', '主数据', '操作审计'] },
        {
          title: '数据与集成',
          description: '明确数据边界',
          items: ['业务数据库', '文件归档', '已有 ERP 接口', '对账与同步'],
        },
      ],
      crossCutting: ['职责分离', '数据范围', '单据状态', '可追溯关联'],
    },
    advantages: [
      {
        title: '按单据流程分期开发',
        description: '优先完成一条可用的业务链，再按部门和模块扩展，避免一次上线过多功能却缺少明确负责人。',
      },
      {
        title: '流程贴合实际组织',
        description: '根据岗位、金额、项目或部门设计审批分支，明确退回与撤回后的业务状态。',
      },
      {
        title: '保留已有系统的价值',
        description: '先厘清主数据与读写职责，再通过接口协同，减少多系统争抢同一份数据的问题。',
      },
    ],
    modules: [
      {
        title: '基础资料与权限',
        description: '采购员能改订购数量，库管员只能填实收数量。两边用同一个物料编号查货。',
        features: ['组织、岗位与角色', '客户、供应商和物料资料', '操作权限与数据范围'],
      },
      {
        title: '业务单据与审批',
        description: '审批退回时保留意见。已经入库的单据填错数量，补一笔冲销记录，方便月底核对。',
        features: ['采购、入库与库存台账', '项目协作与费用申请', '条件审批、退回与处理记录'],
      },
      {
        title: '库存查询与财务对账',
        description: '对账时可以从总数查回每一批收货。ERP 没有回执的单据单独列出，重发前先查对方是否已经记账。',
        features: ['单据关联与业务查询', '指标口径与报表导出', '接口同步、失败处理与对账'],
      },
    ],
    workflow: [
      { title: '梳理单据流程', description: '确认角色、单据、状态和原有系统的职责。' },
      { title: '统一资料与规则', description: '整理编码、审批条件、数据权限与报表口径。' },
      { title: '分模块开发与联调', description: '按业务链开发页面和接口，用脱敏样例核对单据、库存及同步结果。' },
      { title: '试运行与交接', description: '按约定场景核对审批、冲销、权限与对账，迁移前确认备份、窗口和回退步骤。' },
    ],
    deliverables: [
      '采购流程图、单据状态和岗位权限表',
      '前后端源码、数据库结构与流程配置',
      '数据导入模板、接口映射、报表口径及对账说明',
      '验收记录、迁移回退步骤与使用维护文档',
    ],
    boundaries: [
      '模块、组织层级、库存与费用口径、存量数据质量需共同确认；第三方接口需有合法授权、可用说明和联调条件。',
      '专业财务核算、税务申报和第三方软件授权不默认包含，相关接口另行评估。',
    ],
    technologies: ['Java / Spring Boot', 'Vue', 'MySQL / PostgreSQL', '工作流与消息服务（按需）'],
    serviceIds: ['enterprise-management', 'java-enterprise', 'data-integration'],
    preparation: [
      '选一张分批到货的采购单和对应报表，隐去客户、供应商和金额等敏感信息。',
      '告诉我谁申请、谁审批、谁收货，各岗位能查哪些数据。再举一个退回或冲销的例子。',
      '导入旧数据前，准备一小份物料编码样本，商量谁来清理重复项、何时迁移、失败怎么退回。',
      '需要对接 ERP、财务或登录系统时，提供接口文档和测试环境说明。请勿发送生产凭据。',
    ],
    caseIds: ['enterprise-erp'],
    postSlugs: ['spring-boot-enterprise-architecture', 'enterprise-digital-transformation'],
    evidence: {
      status: evidenceStatus.concept,
      summary: '示例单据仅演示流转过程，未连接企业 ERP 或 OA 系统。',
      sources: ['src/data/solutions.ts', 'src/components/corporate/Demo.astro', 'src/components/corporate/Flow.astro'],
      pending: ['实际业务规则与授权材料', '可公开的后端实现及权限验证记录', '迁移、同步与对账的验收范围'],
    },
  },
  {
    id: 'contract',
    title: '合同管理与审批方案',
    summary: '保留每次审批的文件版本，签署后按责任人跟进交付与付款。',
    variant: 'contract',
    icon: 'tabler:file-description',
    audience: '适合由业务、法务和财务共同审核合同的团队。',
    question: '撤回第二稿，保留当时的审批意见',
    answer:
      '业务员把验收日从 6 月 18 日改到 22 日。即使两份文件同名，第三稿也要单独送审。旧链接只能查原件，不能批准新条款。',
    walkthrough: {
      title: '用同名附件试一次撤回和重提',
      description:
        '从第二次审批记录 S2 打开附件 F2，核对旧日期和撤回原因。第三次审批记录 S3 应只绑定新附件 F3。审批通过不等于签署，核对签署件后才启用履约台账。',
    },
    startingPoint:
      '用脱敏合同模板列出附件、审批权限和改版重审规则。每次送审都保存文件快照，签署后再按责任人跟进验收和付款。',
    problems: [
      {
        title: '两份同名合同，哪份送了审？',
        description: '按提交时间查看送审人、附件和版本号。重新上传文件时保留前一稿，方便逐版比对。',
      },
      {
        title: '付款条款改在审批前还是审批后？',
        description: '打开法务审阅记录，查看当时的条款原文。付款期限有改动时，按约定重新送审。',
      },
      {
        title: '验收后七天内付款',
        description: '登记实际验收日期后，按合同约定计算付款日，并把待办交给对应负责人。',
      },
    ],
    architecture: {
      title: '从送审版本查到付款日期',
      description:
        '业务员提交合同后，审批人打开的是当次送审的文件。签署后，财务按签署件和实际验收日期安排付款。电子签章和财务接口可单独接入。',
      layers: [
        { title: '角色工作台', description: '按职责协作', items: ['业务发起', '法务审阅', '审批处理', '履约跟进'] },
        {
          title: '合同生命周期',
          description: '状态与责任对应',
          items: ['起草与版本', '审批与退回', '履约与提醒', '归档与查询'],
        },
        { title: '业务支撑', description: '保留过程依据', items: ['合同分类', '相对方资料', '流程规则', '附件权限'] },
        {
          title: '存储与接口',
          description: '建立可追溯记录',
          items: ['合同台账', '文件版本库', '操作记录', '签章 / 财务接口（按需）'],
        },
      ],
      crossCutting: ['文件访问范围', '审批版本关联', '关键操作留痕', '履约责任人'],
    },
    advantages: [
      {
        title: '审批对应明确的文件版本',
        description: '让文件、流程与审批意见形成关联，关键版本更换时按业务规则重新确认，而不是覆盖原附件。',
      },
      {
        title: '签订之后仍然可跟进',
        description: '把交付、收付款、到期等事项纳入台账，明确负责人、计划时间与处理记录。',
      },
      {
        title: '按职责限制文件访问',
        description: '按部门、角色与合同范围划分访问权限，敏感附件与导出操作单独定义边界。',
      },
    ],
    modules: [
      {
        title: '合同台账与文件版本',
        description: '同一份合同的草稿、送审稿和签署件按版本保存。查到合同编号，就能对照每次修改的内容。',
        features: ['合同分类、编号与相对方', '金额、期限与关联业务', '附件版本、变更说明和归档'],
      },
      {
        title: '审批流与审阅记录',
        description: '法务退回后，业务员可以上传新稿。旧意见留在旧稿上，改过的付款条款按公司的规定重新送审。',
        features: ['按类型与金额配置流程', '审阅意见、退回与重新提交', '审批版本关联和操作留痕'],
      },
      {
        title: '履约与提醒',
        description: '付款提醒发给经办人，台账仍显示待付款。拿到回单并登记后，财务才能看到这笔款已经付清。',
        features: ['交付与收付款计划', '到期、续签和事项提醒', '履约记录、检索与报表'],
      },
    ],
    workflow: [
      { title: '定义合同规则', description: '确认合同类型、编号方式、金额口径与访问权限。' },
      { title: '设计审批路径', description: '梳理审阅职责、审批分支、退回与版本变更规则。' },
      { title: '串联履约事项', description: '设置交付、付款、到期节点与对应责任人。' },
      {
        title: '验收归档与交接',
        description: '按约定核对改版重审、越权访问、提醒失败与归档查询，移交迁移和维护文档。',
      },
    ],
    deliverables: [
      '合同字段表、各岗位权限和改版送审规则',
      '管理平台源码、流程与文件存储配置',
      '台账导入模板、可选集成接口与操作说明',
      '验收记录、部署步骤与归档维护文档',
    ],
    boundaries: [
      '软件不提供法律意见，也不替代专业合同审查。',
      '电子签章、实名认证与证据保全不默认包含；需单独确认服务商、主体授权、接口与相关要求，不承诺法律效力。',
      '提醒渠道、文件存储周期、历史资料迁移和第三方服务费用按项目范围确认。',
    ],
    technologies: ['Java / Spring Boot', 'Vue', '关系型数据库', '文件存储', '工作流引擎（按需）'],
    serviceIds: ['enterprise-management', 'java-enterprise', 'data-integration'],
    preparation: [
      '准备一份空白合同模板，说明类别、编号规则和金额填写方式。请勿发送真实合同或对方资料。',
      '标出谁能审批或代审，哪几类修改要重新送审，退回和撤回分别由谁处理。',
      '列出交付和付款日期、提醒方式、负责人，以及文件保存期限和下载权限。',
      '如需签章或财务接口，请准备服务商资料。授权、费用和联调安排单独确认。',
    ],
    caseIds: ['contract-workflow'],
    postSlugs: ['spring-boot-enterprise-architecture', 'enterprise-digital-transformation'],
    evidence: {
      status: evidenceStatus.concept,
      summary: '示例文件仅用于演示版本和审批的关系，不含电子签章、实名认证或法律审查。',
      sources: ['src/data/solutions.ts', 'src/components/corporate/Demo.astro', 'src/components/corporate/Flow.astro'],
      pending: [
        '合同规则、授权制度与资料公开许可',
        '流程及文件访问控制的实际实现证据',
        '签章、通知和财务服务的接入条件',
      ],
    },
  },
  {
    id: 'mobile',
    title: '小程序与互联网平台方案',
    summary: '小程序和门店后台共用排班，顾客选时段，店员处理预约和改期。',
    variant: 'mobile',
    icon: 'tabler:device-mobile',
    audience: '适合提供到店预约、改期和进度查询的门店。',
    question: '我的预约：改到明天 13:00',
    answer:
      '顾客提交改期申请后，原来的 16:00 仍然有效。若另一位顾客先拿到最后一个名额，门店返回“新时段已满”，原单不变。',
    walkthrough: {
      title: '让两位店员同时点确认',
      description:
        '同一班次只剩一位时，两张申请里只能有一张变成已确认。用各自的预约号查结果，再核对顾客端和门店排班表：双方看到的余位都应是零。',
    },
    startingPoint:
      '拿一天的排班表标出每班容量、确认规则和改期时释放名额的时机。每次申请带上请求号，顾客重复点击也能查回同一笔结果。',
    problems: [
      {
        title: '预约前先看空位',
        description: '选好门店和日期后直接显示剩余名额，满员时可以换到下一个有空位的时段。',
      },
      {
        title: '最后一个名额被两人同时选中',
        description: '提交申请不代表已约上。门店确认时核对余量并写入预约，只有成功的一单占用名额。',
      },
      {
        title: '改期后怎样通知顾客？',
        description: '先确认小程序可用的消息模板和授权方式。顾客未授权通知时，仍可在预约记录中查看新时间。',
      },
    ],
    architecture: {
      title: '预约与排班共用一份记录',
      description: '顾客在手机上改期，门店后台也应显示新时间。两边查同一张预约单，通知发不出去时仍能查到结果。',
      layers: [
        { title: '用户入口', description: '适配使用场景', items: ['微信小程序', '移动 H5', '服务与进度查询'] },
        {
          title: '业务服务',
          description: '保持状态一致',
          items: ['用户与权限', '预约 / 订单', '内容与服务', '通知规则'],
        },
        { title: '运营后台', description: '安排接待与跟进', items: ['内容维护', '申请受理', '履约跟进', '运营查询'] },
        {
          title: '数据与平台',
          description: '按需接入能力',
          items: ['业务数据与文件', '微信开放能力', '支付接口（按需）', '日志与访问控制'],
        },
      ],
      crossCutting: ['最小信息采集', '身份与授权', '提交幂等', '异常与进度反馈'],
    },
    advantages: [
      {
        title: '优先支持预约和查询',
        description: '以预约、购买、申请等核心任务组织导航与表单，让用户知道当前状态和下一步。',
      },
      {
        title: '前后台围绕同一业务记录',
        description: '把用户提交与运营受理、处理和完成状态关联，减少“提交成功但无人处理”的断点。',
      },
      {
        title: '提前核对平台资质',
        description: '在设计阶段确认平台能力、主体资质和授权要求，区分源码交付、平台审核和实际运营。',
      },
    ],
    modules: [
      {
        title: '移动端服务入口',
        description: '顾客先选日期，再看还有哪些时段。提交后网络中断，可以回到预约记录查看是否已经约上。',
        features: ['服务展示、内容与搜索', '预约、下单或业务申请', '个人中心、进度与记录查询'],
      },
      {
        title: '业务接口与平台能力',
        description: '门店只剩一个名额时，后台要同时检查余量和写入预约。顾客连点两次提交，也只应占一个名额。',
        features: ['登录授权与访问控制', '提交校验、状态与防重复处理', '订阅消息与支付能力评估'],
      },
      {
        title: '运营与管理后台',
        description: '前台按日期查看接待人和空位。顾客要求改期时，店员能在原预约里选新时间，无需重新录入联系方式。',
        features: ['服务与内容维护', '订单、预约和申请处理', '角色权限、运营查询与导出'],
      },
    ],
    workflow: [
      { title: '确认用户与平台', description: '明确核心用户、使用场景、主体资质和平台能力。' },
      { title: '梳理核心业务路径', description: '串联用户提交、运营受理、履约与进度反馈。' },
      {
        title: '前后台开发与联调',
        description: '按约定开发移动端、接口和后台，核对重复提交、容量冲突、取消与失败恢复。',
      },
      {
        title: '发布准备与交接',
        description: '按约定移交配置、隐私资料清单和审核材料；源码验收与平台审核、正式运营分别确认。',
      },
    ],
    deliverables: [
      '预约步骤、页面清单、订单状态和需要收集的个人信息',
      '小程序或 H5、业务接口与后台模块源码',
      '数据库结构、平台配置说明与接口契约',
      '联调记录、发布资料清单与运营维护文档',
    ],
    boundaries: [
      '登录、订阅消息、支付等仅为可选集成项；主体认证、类目资质、隐私要求和审核条件需按项目与平台要求确认。',
      '短信、支付、云资源和第三方服务费用另行确认，不承诺用户增长、审核时效或经营收益。',
    ],
    technologies: ['微信小程序 / uni-app（按需）', 'Vue / H5', 'Java API', '关系型数据库', '文件存储'],
    serviceIds: ['miniapp-mobile', 'java-enterprise', 'data-integration'],
    preparation: [
      '用一张脱敏表单说明顾客要填什么，第一版需要预约、申请还是查进度。',
      '给一份门店排班样例，注明每班人数、改期和取消规则。已有后台的话，一并列出订单状态和接口。',
      '列出发布平台、主体、类目、账号归属和域名准备情况，别发送登录凭据。',
      '说明每项个人信息用在哪里、留多久。登录、通知和支付还要单独核对授权、费用和测试条件。',
    ],
    caseIds: ['mobile-service'],
    postSlugs: ['spring-boot-enterprise-architecture', 'docker-deployment-practice'],
    evidence: {
      status: evidenceStatus.concept,
      summary: '这里展示的是网页原型，未发布小程序，也未接入真实登录、订单或支付服务。',
      sources: ['src/data/solutions.ts', 'src/components/corporate/Demo.astro', 'src/components/corporate/Flow.astro'],
      pending: [
        '实际小程序及 Java 接口的实现与联调证据',
        '发布主体、类目及平台能力授权',
        '个人信息范围、运营规则与发布验收条件',
      ],
    },
  },
];
