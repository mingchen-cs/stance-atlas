window.StanceAtlas = window.StanceAtlas || {};
(() => {
  const tiers = {
    'CCF-A': 'CCF-A', 'CCF-B': 'CCF-B', Findings: 'Findings', SCI: 'SCI 期刊', Preprint: 'arXiv 预印本'
  };
  const arxiv = id => `https://arxiv.org/abs/${id}`;
  const acl = id => `https://aclanthology.org/${id}/`;
  function paper(id, shortName, titleEn, titleZh, authors, affiliation, year, venue, ccfTier, ccfNote,
    links, isCore, paradigm, paradigmTags, painPoints, mechanismSummary, mechanismStages, datasets,
    keyFindings, issues, skimmingGuide, diagram) {
    const limitationsAndImprovements = issues.map(([defectTitle, defectDetail, improvementTitle, improvementDetail]) =>
      ({ defectTitle, defectDetail, improvementTitle, improvementDetail }));
    return { id, shortName, titleEn, titleZh, authors, affiliation, year, venue, ccfTier, ccfLabel: tiers[ccfTier],
      ccfNote, links: { paper: links[0], arxiv: links[1] || (links[0].includes('arxiv.org') ? links[0] : ''), code: links[2] || '' },
      isCore, paradigm, paradigmTags, painPoints, mechanismSummary,
      mechanismStages: mechanismStages.map(([title, ...steps]) => ({ title, steps })),
      datasets, keyFindings, limitationsAndImprovements, skimmingGuide,
      diagram };
  }

  const node = (id, kind, label, sub = '') => ({ id, kind, label, sub });
  const box = (item, x, y, w, h = 50) => ({ ...item, x, y, w, h });
  const edge = (from, to, options = {}) => ({ from, to, ...options });
  const group = (id, title, x, y, w, h, members, tone = 'stage') =>
    ({ id, title, x, y, w, h, members, tone });
  const junction = (id, x, y) => box(node(id, 'junction', ''), x, y, 0, 0);
  const io = (id, label, sub) => node(id, 'io', label, sub);
  const input = io('input', '文本 + 目标');
  const output = io('output', '最终立场');
  const stage = (title, ...items) => ({ title, items });
  const dashed = { style: 'dashed' };
  const vertical = { fromSide: 'bottom', toSide: 'top' };

  function overview(...steps) {
    const gap = 22;
    const w = (520 - 16 - (steps.length - 1) * gap) / steps.length;
    const nodes = steps.map(([kind, label, sub], i) =>
      box(node('step' + i, kind, label, sub), 8 + i * (w + gap), 37, w, 70));
    return { width: 520, height: 144, nodes, groups: [],
      edges: nodes.slice(1).map((item, i) => edge(nodes[i].id, item.id)) };
  }

  // A fan-in and a fan-out each use one trunk, even when both stages are parallel.
  function pipeline(stages) {
    const width = 860, height = 286, gap = 32;
    const w = (width - 20 - (stages.length - 1) * gap) / stages.length;
    const nodes = [], edges = [], groups = [], rows = [];
    stages.forEach(({ title, items }, i) => {
      const x = 10 + i * (w + gap);
      const ids = items.map(item => item.id);
      const spread = items.length > 1;
      nodes.push(...items.map((item, j) => box(item, x, 115 + (j - (items.length - 1) / 2) * 74, w, 56)));
      if (title) groups.push(group('stage' + i, title, x - 5, spread ? 7 : 77,
        w + 10, spread ? 247 : 101, ids));
      if (i) {
        const prior = stages[i - 1].items.map(item => item.id);
        const join = 'join' + i, split = 'split' + i;
        if (prior.length > 1) {
          nodes.push(junction(join, x - 23, 143));
          edges.push(...prior.map(id => edge(id, join, { noArrow: true })));
          rows.push([join]);
        }
        if (ids.length > 1) {
          nodes.push(junction(split, x - 9, 143));
          rows.push([split]);
        }
        edges.push(edge(prior.length > 1 ? join : prior[0], ids.length > 1 ? split : ids[0],
          ids.length > 1 ? { noArrow: true } : {}));
        if (ids.length > 1) edges.push(...ids.map(id => edge(split, id)));
      }
      rows.push(ids);
    });
    return { width, height, nodes, edges, groups, rows };
  }

  const detail = (nodes, edges, groups, rows, dashedMeaning, height = 300) =>
    ({ width: 860, height, nodes, edges, groups, rows, dashedMeaning });

  const cola = pipeline([
    stage('', io('input', '推文 + 目标')),
    stage('1 · 多维文本分析', node('ling', 'expert', '语言学家', '句法与修辞'),
      node('domain', 'expert', '领域专家', '事件与术语'), node('social', 'expert', '社媒老手', '平台语境与俚语')),
    stage('2 · 推理增强辩论', node('favor', 'debate', '支持辩手', 'Favor'),
      node('against', 'debate', '反对辩手', 'Against'), node('neutral', 'debate', '中立辩手', 'Neutral')),
    stage('3 · 立场裁决', node('judge', 'judge', '最终决策者', 'Final Decision-Maker')),
    stage('', output)
  ]);
  cola.height = 314;
  cola.nodes.forEach(item => { item.y += 28; });
  cola.groups.forEach(item => { item.y += 28; });
  Object.assign(cola.edges.find(e => e.from === 'join2' && e.to === 'split2'),
    { label: '分析洞察', labelPos: [343, 296], labelLeader: [335.4, 245] });
  cola.edges.push(edge('join2', 'judge', {
    toSide: 'top', via: [[335.4, 17], [604.4, 17]],
    label: '专家分析直送裁决', labelPos: [466, 17], mobileLane: 'right'
  }));

  const mprf = pipeline([
    stage('', input),
    stage('1 · 多视角生成', node('path1', 'expert', '视角路径 1', '目标语境分析'),
      node('path2', 'expert', '视角路径 2', '情感与证据'), node('pathK', 'expert', '视角路径 K', '互补推理')),
    stage('2 · 动态评估与优化', node('critic', 'route', 'LLM Critic', '评分与路径优化')),
    stage('3 · 加权融合', node('fusion', 'judge', '证据级加权聚合')),
    stage('', io('output', '立场 + 解释'))
  ]);
  Object.assign(mprf.edges.find(e => e.from === 'critic'),
    { label: '权重 w1…wk', labelPos: [519, 187], labelLeader: [519, 143] });

  const mm = pipeline([
    stage('', io('input', '图像 + 文本 + 目标')),
    stage('1 · 检索增强', node('retrieve', 'route', '上下文锚定')),
    stage('2 · 多模态专精解耦', node('text', 'expert', '文本分析 Agent'),
      node('vision', 'expert', '视觉语义 Agent'), node('conflict', 'expert', '跨模态冲突', 'Agent')),
    stage('3 · 推理增强辩论', node('argue', 'debate', '多方交叉举证')),
    stage('4 · 自省与裁决', node('judge', 'judge', '幻觉与偏见复核')),
    stage('', io('output', '多模态立场'))
  ]);
  mm.nodes.push(box(node('library', 'memory', '外部背景库'), 155, 222, 116));
  mm.edges.push(edge('library', 'retrieve', {
    ...dashed, fromSide: 'top', toSide: 'bottom', label: '背景检索', labelPos: [211, 201]
  }));
  mm.rows.splice(1, 0, ['library']);
  mm.dashedMeaning = '外部背景检索';

  const mpvstance = pipeline([
    stage('', input),
    stage('1 · 初判与核验规划', node('baseline', 'route', '初始推理与论据', '拟定核验问题')),
    stage('2 · RAG 多视角核验',
      node('logic', 'debate', '逻辑一致性核验', '推理与反例'),
      node('context', 'debate', '语境相关性核验', '背景与目标'),
      node('facts', 'debate', '事实准确性核验', '事实与专家观点')),
    stage('3 · 幻觉过滤与裁决', node('revise', 'judge', '交叉复核与纠偏', '滤除幻觉论据')),
    stage('', io('output', '可靠立场'))
  ]);
  mpvstance.height = 320;
  mpvstance.nodes.push(box(node('knowledge', 'memory', '外部知识库'), 359.8, 277, 140.4, 38));
  mpvstance.edges.push(edge('knowledge', 'facts', {
    ...dashed, fromSide: 'top', toSide: 'bottom', label: 'RAG 检索', labelPos: [430, 261], mobileLane: 'left'
  }));
  mpvstance.rows.unshift(['knowledge']);
  const verificationRow = mpvstance.rows.find(row => row.includes('facts'));
  verificationRow.unshift(verificationRow.pop());
  mpvstance.dashedMeaning = '外部知识检索';

  const joaIcl = pipeline([
    stage('', io('input', '长篇新闻 + 社会议题')),
    stage('1 · 新闻学结构切分', node('parse', 'route', '结构解析器', '标题 / 导语 / 引语 / 结语')),
    stage('2 · 段落级智能体预测',
      node('lead', 'expert', '标题与导语', 'Agent 判别'),
      node('quote', 'expert', '直接引语', 'Agent 判别'),
      node('conclusion', 'expert', '结语', 'Agent 判别')),
    stage('3 · 结构化 ICL 聚合', node('icl', 'judge', '主 LLM 上下文综合', '全文、局部标签与示例')),
    stage('', io('output', '篇章级立场'))
  ]);
  joaIcl.height = 300;
  joaIcl.edges.push(edge('input', 'icl', {
    fromSide: 'bottom', toSide: 'bottom', via: [[80.2, 275], [597.4, 275]], mobileLane: 'right'
  }));

  const cover = detail([
    box(io('input', '批量文本 + 目标'), 12, 110, 110, 54),
    box(node('context', 'route', '语境重构'), 145, 110, 105, 54),
    box(node('batch', 'expert', 'LLM 共享批推理', '立场 + 推理依据'), 276, 110, 142, 54),
    box(node('verify', 'route', 'SLM 一致性核验', '比较两模型立场分布'), 461, 110, 152, 54),
    box(node('aggregate', 'judge', '一致性加权聚合', '历轮预测'), 680, 222, 160, 54),
    box(output, 700, 110, 134, 54)
  ], [
    edge('input', 'context'), edge('context', 'batch'), edge('batch', 'verify'),
    edge('verify', 'output', { label: '高一致', labelPos: [656, 122], mobileLane: 'right' }),
    edge('verify', 'context', {
      ...dashed, fromSide: 'bottom', toSide: 'bottom', via: [[537, 201], [197.5, 201]],
      label: '低一致复判', labelPos: [368, 201], mobileLane: 'left'
    }),
    edge('verify', 'aggregate', {
      ...dashed, via: [[648, 137], [648, 249]],
      label: '持续低一致', labelPos: [648, 211]
    }),
    edge('aggregate', 'output', { fromSide: 'top', toSide: 'bottom', via: [[760, 194], [767, 194]] })
  ], [
    group('reasoning', '1 · 语境增强与批推理', 138, 71, 287, 101, ['context', 'batch']),
    group('verification', '2 · 轻量小模型核验', 452, 71, 170, 101, ['verify'])
  ], [['input'], ['context'], ['batch'], ['verify'], ['aggregate'], ['output']],
  '低一致样本复判，持续低一致样本回退至加权聚合', 310);


  const ramSd = pipeline([
    stage('', io('input', '文本 + 语境')),
    stage('1 · 检索锚定', node('retrieve', 'route', '上下文锚定', '相似正反例')),
    stage('2 · 元规划', node('planner', 'route', 'Meta-Planner', '反讽类型与选路')),
    stage('3 · 专精集成',
      node('sentiment', 'expert', '情感极性', 'Agent'),
      node('context', 'expert', '语境一致', 'Agent'),
      node('rhetoric', 'expert', '修辞标记', 'Agent')),
    stage('4 · 综合裁决', node('integrator', 'judge', 'Integrator', '证据融合')),
    stage('', io('output', '反讽判定与解释'))
  ]);
  ramSd.nodes.push(box(node('memory', 'memory', '正反例记忆库'), 155, 224, 114, 48));
  ramSd.edges.push(edge('memory', 'retrieve', {
    ...dashed, fromSide: 'top', toSide: 'bottom', label: '正反例检索', labelPos: [212, 200]
  }));
  ramSd.rows.splice(1, 0, ['memory']);
  ramSd.dashedMeaning = '正反例相似检索锚定语境';

  const d2d = detail([
    box(io('input', '社交文本 / 主张'), 10, 116, 110, 56),
    box(node('profile', 'route', '动态领域画像', '角色与专家配置'), 146, 116, 124, 56),
    box(node('opening', 'debate', '① 立论', '正反初始陈述'), 312, 62, 116, 54),
    box(node('rebuttal', 'debate', '② 反驳', '针对论点质疑'), 454, 62, 116, 54),
    box(node('free', 'debate', '③ 自由辩论 ⇄', '正反多轮交锋'), 312, 184, 116, 56),
    box(node('closing', 'debate', '④ 结辩', '汇总核心论据'), 454, 184, 116, 56),
    box(node('judge', 'judge', '五维裁判评估', '事实 · 信源 · 推理\n清晰 · 伦理'), 610, 108, 126, 72),
    box(io('output', '判定与五维评分'), 758, 116, 94, 56)
  ], [
    edge('input', 'profile'),
    edge('profile', 'opening', { via: [[284, 144], [284, 89]] }),
    edge('opening', 'rebuttal'),
    edge('rebuttal', 'free', {
      fromSide: 'bottom', toSide: 'top', via: [[512, 150], [370, 150]],
      label: '多轮追问', labelPos: [441, 150]
    }),
    edge('free', 'closing'),
    edge('closing', 'judge', { via: [[596, 212], [596, 144]] }),
    edge('judge', 'output')
  ], [
    group('stage1', '1 · 领域画像', 138, 78, 140, 102, ['profile']),
    group('debate', '2 · 真实辩论赛四环节', 298, 22, 286, 246, ['opening', 'rebuttal', 'free', 'closing']),
    group('stage3', '3 · 五维裁决', 602, 70, 142, 118, ['judge'])
  ], [['input'], ['profile'], ['opening', 'rebuttal'], ['free', 'closing'], ['judge'], ['output']], '', 296);

  const dal = detail([
    box(io('input', '议题与初始立场'), 10, 76, 126, 56),
    box(node('structure', 'route', '1. 辩论结构化', '抽象论证图构建'), 162, 76, 138, 56),
    box(node('sft', 'expert', '2. 辩论模仿 SFT', '高质交锋轨迹'), 326, 76, 138, 56),
    box(node('rl', 'debate', '3. 辩论感知 RL', '交锋与信念更新'), 490, 76, 144, 56),
    box(io('output', '真辩手 LLM'), 688, 76, 156, 56),
    box(node('res', 'judge', 'RES 反驳交锋度', '衡量正面回应对手'), 270, 236, 186, 48),
    box(node('bgs', 'judge', 'BGS 信念治理度', '抑制盲从与固执'), 494, 236, 186, 48)
  ], [
    edge('input', 'structure'), edge('structure', 'sft'), edge('sft', 'rl'), edge('rl', 'output'),
    edge('output', 'bgs', {
      ...dashed, fromSide: 'bottom', toSide: 'right', via: [[766, 260]],
      label: '评估辩论轨迹', labelPos: [766, 184], mobileNote: true
    }),
    edge('res', 'rl', {
      ...dashed, fromSide: 'top', toSide: 'bottom', via: [[363, 174], [562, 174]],
      label: 'RES / BGS 奖励反馈', labelPos: [452, 174], mobileNote: true
    }),
    edge('bgs', 'rl', {
      ...dashed, fromSide: 'top', toSide: 'bottom', via: [[587, 174], [562, 174]],
      noArrow: true, mobileNote: true
    })
  ], [
    group('governance', '双指标闭环 · 治理伪辩论', 250, 198, 450, 98, ['res', 'bgs'], 'train')
  ], [['input'], ['structure'], ['sft'], ['rl'], ['output'], ['res', 'bgs']],
  'RES / BGS 双指标闭环反馈优化辩论 RL', 312);

  const diagrams = {
    'ram-sd': {
      card: overview(['io', '文本 + 语境'], ['route', '正反例检索', '记忆库锚定'],
        ['expert', 'Meta-Planner', '动态选路 + 三专精'], ['judge', 'Integrator', '综合裁决反讽']),
      detail: ramSd
    },
    d2d: {
      card: overview(['io', '社交文本 / 主张'], ['route', '动态专家画像', '领域与角色分配'],
        ['debate', '真实辩论四环节', '立论·反驳·自由·结辩'], ['judge', '五维裁决', '多维评分输出']),
      detail: d2d
    },
    dal: {
      card: overview(['io', '议题 + 论证图'], ['expert', '结构化与模仿', '论证图 + SFT'],
        ['debate', '辩论感知 RL', 'RES / BGS 双指标'], ['io', '真辩手 LLM', '破除伪辩论']),
      detail: dal
    },
    mpvstance: {
      card: overview(['io', '文本 + 目标'], ['route', '初判与核验规划', '拟定核验问题'],
        ['debate', '五步多视角核验', 'RAG 知识锚定'], ['judge', '纠偏终判', '抑制幻觉']),
      detail: mpvstance
    },
    'joa-icl': {
      card: overview(['io', '长篇新闻 + 议题'], ['route', '新闻学结构切分', '标题/导语/引语'],
        ['expert', '段落级 Agent', '逐段局部判别'], ['judge', 'ICL 篇章聚合', '文章级立场']),
      detail: joaIcl
    },
    cover: {
      card: overview(['io', '批量文本 + 目标'], ['expert', 'LLM 共享批推理', '批量立场与解释'],
        ['route', 'SLM 一致性核验', '比较立场分布'], ['judge', '分流 / 加权聚合', '高一致直出']),
      detail: cover
    },
    cola: {
      card: overview(['expert', '三类专家', '语言 · 领域 · 社媒'], ['debate', '三方辩论', '支持 · 反对 · 中立'],
        ['judge', '最终裁决', '汇总分析与辩论']),
      detail: cola
    },
    deem: {
      card: overview(['expert', '专家生成', '示范样本'], ['memory', '经验专家库', '准确率 × 频次过滤'],
        ['route', '半参数检索', 'Top-K 适配专家'], ['judge', '协同推理', '多视角裁决']),
      detail: detail([
        box(io('demo', '示范样本'), 38, 53, 130), box(node('generate', 'expert', '动态专家生成'), 222, 53, 145),
        box(node('filter', 'route', '可靠性过滤', '准确率 × 频次'), 434, 53, 150),
        box(node('memory', 'memory', '经验专家记忆库'), 652, 49, 157, 58),
        box(io('input', '新文本 + 目标'), 38, 213, 130),
        box(node('retrieve', 'route', '半参数检索', 'Top-K 适配专家'), 222, 213, 145),
        box(node('reason', 'judge', '多视角协同推理'), 434, 213, 150), box(output, 652, 213, 157)
      ], [
        edge('demo', 'generate'), edge('generate', 'filter'), edge('filter', 'memory'),
        edge('input', 'retrieve'), edge('retrieve', 'reason'), edge('reason', 'output'),
        edge('memory', 'retrieve', { ...dashed, ...vertical, via: [[731, 145], [294.5, 145]],
          label: 'Top-K 检索', labelPos: [517, 145] })
      ], [
        group('offline', '离线构建 · 经验专家池', 16, 12, 828, 104, ['demo', 'generate', 'filter', 'memory'], 'offline'),
        group('online', '在线半参数推理', 16, 170, 828, 107, ['input', 'retrieve', 'reason', 'output'], 'online')
      ], [['demo'], ['generate'], ['filter'], ['memory'], ['input'], ['retrieve'], ['reason'], ['output']], '半参数检索')
    },
    mprf: {
      card: overview(['expert', '多视角生成', '并行推理路径'], ['route', 'Critic 评估', '动态评分与优化'],
        ['judge', '加权融合', '立场 + 可解释证据']),
      detail: mprf
    },
    pamr: {
      card: overview(['expert', '语言解析', '规范化主张'], ['debate', '并行双路', 'NLI + 反事实'],
        ['judge', '稳定性融合', '标签 / 保守弃权']),
      detail: detail([
        box(io('input', '社交文本 + 目标'), 10, 112, 114),
        box(node('parse', 'expert', '1. 语言解析 Agent', '语用抽离 · 主张规范化'), 151, 112, 138),
        box(node('nli', 'expert', '2. NLI 概率评估', '共识投票校准'), 331, 62, 140),
        box(node('audit', 'debate', '3. 反事实审计', '可控改写压测'), 331, 162, 140),
        box(node('fusion', 'judge', '4. 稳定性感知融合', '概率 × 稳定性'), 514, 112, 137),
        box(io('output', '立场标签'), 731, 62, 120),
        box(io('abstain', '保守弃权', 'Abstain → Neutral'), 731, 162, 120)
      ], [
        edge('input', 'parse'), edge('parse', 'nli'), edge('parse', 'audit'),
        edge('nli', 'fusion'), edge('audit', 'fusion'),
        edge('fusion', 'output', { via: [[684, 137], [684, 87]], label: '稳定', labelPos: [684, 87] }),
        edge('fusion', 'abstain', { ...dashed, via: [[684, 137], [684, 187]],
          label: '冲突 / 不稳定', labelPos: [689, 232], labelLeader: [684, 187] })
      ], [group('checks', '并行校准与审计', 321, 23, 160, 204, ['nli', 'audit'])],
      [['input'], ['parse'], ['nli', 'audit'], ['fusion'], ['output', 'abstain']], '冲突或不稳定时弃权', 270)
    },
    zsmd: {
      card: overview(['route', '知识增强', '补足目标语境'], ['debate', '正反多轮互辩', '相互举证反驳'],
        ['judge', '共识或裁判', '超时由 Referee 复核']),
      detail: detail([
        box(input, 10, 113, 110), box(node('knowledge', 'route', '1. 知识增强', '补足事实语境'), 151, 113, 117),
        box(node('favor', 'debate', '支持方 Agent'), 324, 60, 125),
        box(node('against', 'debate', '反对方 Agent'), 324, 166, 125),
        junction('verdict', 492, 138),
        box(node('referee', 'judge', 'Referee 裁判复核'), 570, 166, 146),
        box(output, 738, 80, 112)
      ], [
        edge('input', 'knowledge'), edge('knowledge', 'favor'), edge('knowledge', 'against'),
        edge('favor', 'against', { ...vertical, bidirectional: true, label: '多轮反驳', labelPos: [386.5, 138] }),
        edge('favor', 'verdict', { noArrow: true }), edge('against', 'verdict', { noArrow: true }),
        edge('verdict', 'output', { via: [[520, 138], [520, 105]], label: '达成共识', labelPos: [623, 105] }),
        edge('verdict', 'referee', { ...dashed, label: '超时未共识', labelPos: [552, 234], labelLeader: [535, 198] }),
        edge('referee', 'output', { ...dashed, via: [[794, 191]], toSide: 'bottom' })
      ], [group('debate', '2 · 正反多轮对抗辩论', 307, 21, 158, 211, ['favor', 'against'])],
      [['input'], ['knowledge'], ['favor', 'against'], ['verdict'], ['referee'], ['output']], '超时转裁判复核', 270)
    },
    msme: {
      card: overview(['route', '知识准备', '检索 + 标签边界'], ['expert', '三专家解耦', '知识 · 标签 · 语用'],
        ['judge', '元裁决', 'Meta-Judge 仲裁']),
      detail: pipeline([
        stage('', input), stage('1 · 知识准备', node('prepare', 'route', '动态检索', '定义标签边界')),
        stage('2 · 三专家认知解耦', node('know', 'expert', '知识专家', '事实蒸馏'),
          node('label', 'expert', '标签专家', '极性对齐'), node('pragmatics', 'expert', '语用专家', '反讽意图')),
        stage('3 · 元裁决', node('judge', 'judge', 'Meta-Judge', '冲突仲裁')),
        stage('', io('output', '立场 + 依据'))
      ])
    },
    'smart-d': {
      card: overview(['route', 'Manager 规划', '难度决定 3–7 名'], ['expert', '无标签 Worker', '仅提交证据链'],
        ['judge', 'Manager 合成', '消解冲突再判定']),
      detail: pipeline([
        stage('', input), stage('1 · 复杂度规划', node('plan', 'route', 'Manager', '按难度分配 N = 3…7')),
        stage('2 · 无标签 Worker 池', node('worker1', 'expert', 'Worker 1', '仅输出证据链'),
          node('worker2', 'expert', 'Worker 2', '禁止提前打标签'), node('workerN', 'expert', 'Worker N', '按难度配置')),
        stage('3 · 推理级合成', node('judge', 'judge', 'Manager', '证据对齐与冲突消解')),
        stage('', output)
      ])
    },
    'systematic-comparison': {
      card: overview(['io', '统一评测', '4 数据集 · 14 子任务'], ['expert', '双轨对照', '单提示 / 多智能体'],
        ['judge', '性能 × 开销', '规模与性价比']),
      detail: pipeline([
        stage('', io('input', '4 数据集 · 14 子任务', '× 多尺度底座 LLM')),
        stage('并行双轨评测', node('prompt', 'expert', '单提示范式', 'Direct / Auto-CoT / StSQA'),
          node('agents', 'debate', '多智能体范式', 'COLA / MPRF\n7×–12× API 调用')),
        stage('', node('matrix', 'judge', '性能 × 开销横评矩阵')),
        stage('', io('output', '规模平台期与', '性价比结论'))
      ])
    },
    'mm-stancedet': {
      card: overview(['route', '检索增强', '图文背景锚定'], ['expert', '模态解耦', '文本 / 视觉 / 冲突'],
        ['debate', '增强辩论', '跨模态举证'], ['judge', '自省裁决', '复核幻觉与偏见']),
      detail: mm
    },
    mabpd: {
      card: overview(['expert', '三专家探测', '极化 · 事实 · 框架'], ['debate', 'SAD 辩论', '无依据指控归零'],
        ['judge', '投票 + 复核', '偏见判定']),
      detail: detail([
        box(io('input', '新闻文本'), 10, 119, 94),
        box(node('bias', 'expert', 'BiasAgent', '情绪与极化词'), 144, 46, 124),
        box(node('evidence', 'expert', 'EvidenceAgent', '原文事实锚定'), 144, 119, 124),
        box(node('framing', 'expert', 'FramingAgent', '叙事框架'), 144, 192, 124),
        junction('split', 124, 144), junction('join', 288, 144),
        box(node('gate', 'route', '共识分流', '确定性评分'), 313, 99, 106),
        box(node('sad', 'debate', '论证交锋', '指控 ⇄ 举证回应'), 449, 128, 136),
        box(node('check', 'route', '非对称举证核验'), 449, 210, 136),
        box(node('vote', 'judge', '角色加权投票', '共识后复核'), 659, 98, 108),
        box(io('filter', '权重归零过滤'), 659, 211, 108), box(io('output', '偏见判定'), 786, 98, 65)
      ], [
        edge('input', 'split', { noArrow: true }), ...['bias', 'evidence', 'framing'].map(id => edge('split', id)),
        ...['bias', 'evidence', 'framing'].map(id => edge(id, 'join', { noArrow: true })),
        edge('join', 'gate'),
        edge('gate', 'sad', { label: '判定存疑', labelPos: [414, 176], labelLeader: [434, 144] }),
        edge('gate', 'vote', { fromSide: 'top', via: [[366, 42], [626, 42], [626, 123]],
          label: '中立否决 / 强偏见直判', labelPos: [496, 42], mobileLane: 'left' }),
        edge('sad', 'check', { ...vertical, bidirectional: true }),
        edge('check', 'vote', { via: [[638, 235], [638, 123]], label: '有原文依据', labelPos: [625, 184] }),
        edge('check', 'filter', { ...dashed, label: '无依据指控', labelPos: [621, 258] }),
        edge('vote', 'output')
      ], [
        group('expert', '1 · 独立并行探测', 136, 10, 140, 246, ['bias', 'evidence', 'framing']),
        group('sad', '2 · SAD 结构化论证辩论', 440, 92, 153, 176, ['sad', 'check']),
        group('vote', '3 · 投票与复核', 651, 61, 125, 97, ['vote'])
      ], [['input'], ['split'], ['bias', 'evidence', 'framing'], ['join'], ['gate'], ['sad'], ['check'], ['vote', 'filter'], ['output']],
      '无原文依据的指控权重归零', 274)
    },
    'stanceagent-r1': {
      card: overview(['route', '四路条件路由', '直推 / 检索 / 知识 / 双路'], ['expert', '按需增强', '证据路径 + 目标知识'],
        ['judge', '统一轨迹', '立场 + 证据 · 训练反馈']),
      detail: detail([
        box(io('input', '目标 + 多轮对话树'), 10, 91, 124),
        box(node('router', 'route', '路由智能体', 'Routing Agent'), 151, 91, 122),
        box(node('path', 'expert', '证据路径 Agent', '<select_path>'), 368, 55, 135),
        box(node('knowledge', 'expert', '知识激发 Agent', '<knowledge>'), 368, 135, 135),
        box(node('reason', 'judge', '统一轨迹推理'), 591, 91, 122),
        box(io('output', '立场 + 证据轨迹'), 731, 91, 118),
        box(node('bc', 'route', 'BC 冷启动', '教师轨迹监督'), 253, 252, 119),
        box(node('rl', 'route', '渐进式轨迹忠实 RL', 'R_ans + R_fmt + 课程门控 R_legal'), 451, 252, 222)
      ], [
        edge('input', 'router'),
        edge('router', 'path', { label: 'retrieve / both', labelPos: [320, 67] }),
        edge('router', 'knowledge', { label: 'knowledge / both', labelPos: [317, 201], labelLeader: [330, 144] }),
        edge('router', 'reason', { fromSide: 'top', toSide: 'top', via: [[212, 26], [652, 26]],
          label: 'direct', labelPos: [433, 26], mobileLane: 'right' }),
        edge('path', 'reason'), edge('knowledge', 'reason'), edge('reason', 'output'),
        edge('bc', 'rl'),
        edge('output', 'rl', { ...dashed, fromSide: 'bottom', toSide: 'right', via: [[790, 277]], mobileNote: true }),
        edge('rl', 'router', { ...dashed, fromSide: 'bottom', toSide: 'bottom',
          via: [[562, 314], [212, 314]], label: '仅训练反馈', labelPos: [361, 314], mobileNote: true }),
        edge('rl', 'reason', { ...dashed, fromSide: 'top', toSide: 'bottom',
          via: [[562, 210], [652, 210]], mobileNote: true })
      ], [group('train', '仅训练阶段 · 两阶段优化', 236, 215, 461, 95, ['bc', 'rl'], 'train')],
      [['input'], ['router'], ['path', 'knowledge'], ['reason'], ['output'], ['bc'], ['rl']], '仅训练反馈：输出轨迹参与 RL，RL 更新路由与统一轨迹推理', 334)
    }
  };

  window.StanceAtlas.PAPERS = [
    paper('ram-sd', 'RAM-SD', 'RAM-SD: Retrieval-Augmented Multi-agent framework for Sarcasm Detection',
      'RAM-SD：面向反讽检测的检索增强多智能体框架',
      'Ziyang Zhou, Ziqi Liu, Yan Wang, Yiming Lin, Yangbin Chen',
      '西交利物浦大学、南洋理工大学、中原工学院、吉林大学', 2026, 'ACL · Main', 'CCF-A',
      'ACL 2026 主会论文（arXiv:2601.17002），ACL 属 CCF-A 类自然语言处理国际顶会。',
      [arxiv('2601.17002')], false, '反讽与语用迁移', ['反讽检索', '元规划器', '专精集成'],
      '反讽与阴阳怪气会直接反转字面情感与真实立场，单提示模型在缺乏语境参照时极易把“字面赞美实则反对”误判为支持立场。',
      '先检索相似正反例锚定语境，由 Meta-Planner 判别反讽类型并动态选路，调度情感、语境与修辞专精 Agent 并行分析，再由 Integrator 综合裁决。',
      [
        ['正反例检索锚定', '从反讽与非反讽记忆库检索最相关正反例，为隐晦表达提供语用对比参照。'],
        ['Meta-Planner 类型规划', '识别字面反差、语境冲突或修辞夸张等反讽类型，动态组合后续专精分析路径。'],
        ['专精集成与 Integrator 裁决', '情感极性、语境一致性与修辞标记 Agent 并行举证，由 Integrator 综合输出判定；迁移到立场检测可直接作为前置反讽门控或升级 MSME 语用专家。']
      ],
      [{ name: 'IAC-V1', note: 'Reddit 政治辩论反讽' },
       { name: 'IAC-V2', note: 'Reddit 扩展政治辩论反讽' },
       { name: 'MUStARD', note: '多轮影视对话反讽' },
       { name: 'SemEval-2018 (Task 3)', note: '英文推文反讽检测' }],
      '在四项跨领域反讽基准上平均 Macro-F1 达 77.74%，较 GPT-4o CoC 基线提升 +7.01 个百分点；对立场检测头号痛点“反讽反转极性”具备即插即用迁移价值。',
      [
        ['反讽检测与目标立场尚未联合建模', '原框架只判别是否反讽，未显式绑定目标实体与支持/反对/中立极性。', '接入目标极性反转门控', '将反讽置信度与修辞证据送入立场裁决器，对高置信反讽样本触发目标极性复核。'],
        ['检索库跨域泛化依赖样例质量', '新热点议题或垂直政治话题可能缺少相似正反例，检索噪声易干扰规划。', '跨目标语义重排与拒识', '引入议题相关性过滤与置信阈值，低匹配样本退回无检索语用分析。'],
        ['四阶段全量触发推理开销偏高', '直白显式文本无需同时激活检索与三路专精 Agent。', '前置反讽信号分流', '用轻量分类器或情感-语境冲突初筛，仅对高疑反讽样本启动完整 RAM-SD 流程。']
      ],
      '重点读 Meta-Planner 选路机制与正反例检索消融，思考如何将其嵌入 COLA / MSME 解决反讽反转误判。',
      diagrams['ram-sd']),
    paper('d2d', 'D2D', 'Reformulating Misinformation Detection as a Real-World Debate with Large Language Models',
      'D2D：将虚假信息检测重构为大语言模型真实世界辩论',
      'Chen Han, Wenzhen Zheng, Xijin Tang',
      '中国科学院大学、中科院数学与系统科学研究院', 2025, 'EMNLP · Main', 'CCF-B',
      'EMNLP 2025 主会论文（2025.emnlp-main.764），EMNLP 主会属 CCF-B 类国际顶会。',
      [acl('2025.emnlp-main.764'), '', 'https://github.com/hanshenmesen/Debate-to-Detect'], false, '结构化辩论迁移',
      ['真实辩论赛', '动态专家画像', '五维评分'],
      '常规多智能体辩论（如 COLA / ZSMD）流程松散、缺少固定交锋规程与结构化评分标准，容易退化为泛泛各说各话或黑盒投票。',
      '先动态识别领域并分配专家画像，正反方按立论、反驳、自由辩论、结辩四环节赛制交锋，最后由裁判按五维指标综合打分裁决。',
      [
        ['动态领域与画像分配', '自动识别待测文本所属议题领域，为正反辩手与裁判动态配置对应专业角色画像。'],
        ['真实辩论赛四环节', '严格遵循立论 → 反驳 → 自由辩论 ⇄ → 结辩规程，迫使双方围绕对方具体论点举证回应，可直接替代立场检测的松散辩论框架。'],
        ['五维可解释裁决', '裁判从事实性、信源可靠性、推理质量、表达清晰度与伦理规范五维打分，输出可审计的裁决依据。']
      ],
      [{ name: 'Weibo21', note: '中文微博谣言与核实帖' },
       { name: 'FakeNewsAMT', note: '英文多领域虚假新闻' },
       { name: 'Celebrity', note: '英文名人新闻真伪检测' }],
      '在中英文三项真实世界基准上系统验证了赛制化辩论与五维评分的有效性，为立场检测多方辩论提供可直接复用的流程模板与审计维度。',
      [
        ['二元真伪赛制缺少中立立场通道', '虚假信息仅分真/假双方，直接迁移到立场检测容易迫使中立样本偏向支持或反对。', '扩展三方赛制与中立否决', '引入中立观察员或保留“目标无关 / 证据不足”裁决分项，借鉴 MABPD 先筛中立样本。'],
        ['四环节完整赛制 Token 成本较高', '逐条文本经历立论到结辩多轮交互，批量社交短文本吞吐受限。', '分歧触发赛制升级', '简单显式立场由单轮专家直判，仅对专家分歧或高争议样本启用四环节辩论。'],
        ['五维评分权重需按立场任务校准', '新闻真实性偏重信源与伦理，而立场检测更依赖目标指向与语用推理。', '重构立场专用评分维度', '将裁判维度调整为目标相关性、原文锚定度、语用反讽识别与逻辑一致性。']
      ],
      '精读开源代码中的四环节 Prompt 编排与五维裁判量表，对比 COLA / MABPD 评估赛制约束对立场解释质量的增益。',
      diagrams.d2d),
    paper('dal', 'DAL', 'Debate-aware Learning Makes LLMs Genuine Debaters',
      'DAL：辩论感知学习让大语言模型成为真正的辩手',
      'Yufei Zhang, Kai Xiong, Yuxiong Yan, Bibo Cai, Xiao Ding, Bing Qin, Ting Liu',
      '哈尔滨工业大学 SCIR、中关村实验室', 2026, 'EMNLP · Main', 'CCF-B',
      'EMNLP 2026 主会论文（2026.emnlp-main.1907），EMNLP 主会属 CCF-B 类国际顶会。',
      [acl('2026.emnlp-main.1907'), '', 'https://github.com/celtics07836/Debate-Aware-Learning'], false, '辩论训练与治理',
      ['抽象论证理论', 'RES / BGS', '辩论感知 RL'],
      '现有多智能体辩论普遍存在“伪辩论”顽疾——辩手要么忽视对手反驳各说各话，要么盲目谄媚妥协，严重拖累 COLA / ZSMD / MM-StanceDet 等辩论式立场框架上限。',
      '基于抽象论证理论分三阶段训练：辩论结构化提示 → 高质交锋模仿 SFT → 辩论感知 RL，并以 RES 与 BGS 双指标闭环治理伪辩论。',
      [
        ['辩论结构化与模仿 SFT', '依据抽象论证理论将发言显式组织为攻击/支持关系，并用高质量真实交锋轨迹做 SFT 冷启动。'],
        ['辩论感知强化学习（RL）', '在多轮辩论回放中同时奖励有效回应对手论点与合理信念更新，训练具备真实交锋能力的底座模型。'],
        ['RES / BGS 双指标闭环治理', '用反驳交锋度（RES）检测是否直面质疑、用信念治理度（BGS）平衡固执与盲从，可直接迁移用于诊断和训练立场辩论智能体。']
      ],
      [{ name: 'αNLI', note: '溯因推理基准' }, { name: 'MMLU', note: '多学科综合知识' },
       { name: 'LogiQA2', note: '逻辑推理评估' }, { name: 'e-CARE', note: '因果推理基准' },
       { name: 'BIG-Bench', note: '逻辑演绎任务' }, { name: 'AR-LSAT', note: '分析推理测试' }],
      '在六项推理基准上验证 DAL 显著提升真实反驳与理性修正能力；迁移至立场检测可从训练侧根治辩手谄媚与无效重复。',
      [
        ['推理基准客观真值强于主观立场', '逻辑题存在唯一正解，而社媒立场常含主观态度与模糊边界。', '引入立场软标签与不确定奖励', '在立场 RL 中结合标注者一致度设定软奖励，允许模糊语境保留中立。'],
        ['双阶段 SFT + RL 训练成本高于零样本提示', '相比 COLA 纯提示编排，需额外构建结构化交锋轨迹与强化学习训练。', '蒸馏轻量化立场辩手', '用强模型经 DAL 产出的高 RES/BGS 立场辩论轨迹微调 7B–14B 开源底座。'],
        ['RES / BGS 需防表面顺从或机械套话', '模型可能用模板化赞同/反驳话术刷高交锋分数却未引用新证据。', '绑定原文证据锚点核验', '结合 MABPD 非对称举证约束，要求有效反驳必须附带原文或背景新证据。']
      ],
      '重点看抽象论证形式化定义与 RES / BGS 指标，可与 StanceAgent-R1 的轨迹忠实 RL 对照研读。',
      diagrams.dal),
    paper('mpvstance', 'MPVStance', 'MPVStance: Mitigating Hallucinations in Stance Detection with Multi-Perspective Verification',
      'MPVStance：基于多视角验证抑制立场检测大语言模型幻觉',
      'ZhaoDan Zhang, Zhao Zhang, Jin Zhang, Hui Xu, Xueqi Cheng',
      '中国科学院计算技术研究所、中国科学院大学', 2025, 'ACL · Main', 'CCF-A',
      'ACL 2025 主会长文（Volume 1: Long Papers, pp. 1053–1067），CCF-A 类国际顶会。',
      [acl('2025.acl-long.53')], true, '核验与幻觉抑制', ['多视角验证', 'RAG 知识锚定', '五步核验'],
      '大语言模型在立场检测中容易产生貌似合理实则错误的立场幻觉，尤其在缺乏事实背景或面对隐晦修辞时，单次推理容易虚构前提或混淆字面情绪与目标立场。',
      '先生成初判并规划多视角问题，再用检索增强（RAG）执行核验，交叉复核和修订论据后输出经验证的立场。',
      [
        ['初始推理与核验规划', 'LLM 先根据文本和目标给出初步立场及论据，再围绕初判拟定多视角核验问题。'],
        ['检索增强的多视角核验（MPV）', '用检索证据回答核验问题，覆盖事实准确性、逻辑推理、语境背景、反例、目标相关性、中立性及专家视角。五步流程的第三步是执行核验。'],
        ['交叉复核、修订与终判', '交叉检查初始回答与核验结果，修订事实或推理错误，再根据已核验的依据生成最终立场。']
      ],
      [{ name: 'SemEval-2016 (Task 6)', note: '英文推文 · 经典多目标' }, { name: 'VAST', note: '英文开放域零样本' }],
      '在 SemEval-2016 与 VAST 上开展零样本、少样本和挑战样本评测。论文报告多视角验证改善了立场检测表现，消融实验检验了各核验环节的贡献。',
      [
        ['五步串行核验开销较高', '逐样本规划问题、检索证据和复核会增加延迟与 Token 开销，直白文本也需要经过这套流程。', '置信门控按需核验', '高置信显式样本直通，仅对高熵、含反讽或检索分歧的样本启动完整核验。'],
        ['强依赖 RAG 检索质量', '外部检索若召回过时、偏颇或无关文档，事实核验可能被错误证据误导。', '检索重排与证据溯源', '按相关性和信源质量重排，标注出处及置信度，允许核验模块拒绝低质量片段。'],
        ['同源底座自校验盲区', '初始推理与核验共用底座时，可能复现相同的政治偏见或知识盲区。', '异构核验器与外部工具', '用独立的轻量 NLI 模型和事实验证工具分别核查推理与事实。']
      ],
      '精读图 1 和第 3 节，跟踪初判、问题规划、RAG 核验、交叉修订、立场生成五步，并与同团队 EMNLP 2025 的 MPRF 对照多路径生成融合与多视角事后核验。',
      diagrams.mpvstance),
    paper('joa-icl', 'JoA-ICL', 'Journalism-Guided Agentic In-Context Learning for News Stance Detection',
      '新闻学结构引导的智能体上下文学习长篇新闻立场检测',
      'Dahyun Lee, Jonghyeon Choi, Jiyoung Han, Kunwoo Park', '韩国崇实大学（Soongsil University）、KAIST',
      2025, 'EMNLP · Main', 'CCF-B', 'EMNLP 2025 主会论文（2025.emnlp-main.778），EMNLP 主会属 CCF-B 类国际顶会。',
      [acl('2025.emnlp-main.778'), arxiv('2507.11049'), 'https://github.com/ssu-humane/K-News-Stance'],
      true, '篇章与结构代理', ['长篇新闻', '新闻学结构分段', 'Agentic ICL'],
      '立场检测研究多聚焦英文短文本。长篇新闻的叙事与多方引语可能掩盖媒体通过标题、导语和引语编排传递的篇章立场，直接按全文提示容易漏掉这些线索。',
      '按新闻学结构提取关键段落，由同一个段落级 LM Agent 判别各段立场，再将局部标签与全文组织成上下文学习提示，由主 LLM 推断文章立场。',
      [
        ['新闻学结构切分', '按新闻写作结构抽取标题、导语、直接引语和结语。'],
        ['段落级 Agent 立场预测', '将各类片段与议题交给独立于主 LLM 的段落级 Agent，分别预测局部立场。主实验使用微调后的 RoBERTa。'],
        ['结构化上下文聚合（ICL）', '把局部立场标签与全文一起送入主 LLM，结合结构位置和可选少样本示例，推断文章级立场。']
      ],
      [{ name: 'K-News-Stance', note: '韩语长篇新闻 · 2,000 篇 / 21,650 个标注片段 / 47 个议题' },
       { name: 'CheeSE', note: '德语文章级新闻立场 · 跨语种迁移验证' }],
      '提出首个韩语文章级新闻立场基准 K-News-Stance。段落级 Agent 增强了常规 ICL，消融显示导语贡献最大。论文第 5 节还在德语 CheeSE 上用远程监督验证了迁移效果。',
      [
        ['跨文体结构泛化受限', '方法依赖可识别的新闻结构，评论博客、长帖或非倒金字塔文章可能缺少这些线索。', '自适应话语结构解析', '结合修辞结构理论（RST）或论点角色识别，自动发现非新闻长文本的关键论断段。'],
        ['段落级误判向上级联', '核心引语若被错误归因，例如把受访者的观点当作媒体立场，会干扰文章级判断。', '归因与信源加权机制', '为局部标签标注发言主体和证据权重，区分记者叙述、外部引语与编辑部立场。'],
        ['迁移证据与分段推理成本', '跨语种实验仅覆盖德语，且缺少原生片段级标注。额外的段落模型训练和推理也增加成本。', '扩展跨语种验证与关键段筛选', '在英、中等长篇新闻基准验证迁移，并筛掉纯背景叙述以减少推理次数。']
      ],
      '重点看 K-News-Stance 的片段标注、图 1 的分工和表 4 的段落消融。研究长文本或媒体偏见时，可与 MABPD 对照阅读。',
      diagrams['joa-icl']),
    paper('cover', 'CoVer', 'Collaborative Stance Detection via Small-Large Language Model Consistency Verification',
      'CoVer：基于大小语言模型一致性验证的协同立场检测框架',
      'Yu Yan, Sheng Sun, Zixiang Tang, Teli Liu, Min Liu', '中国科学院计算技术研究所、国科大、中国人民公安大学、中关村实验室',
      2025, 'DASFAA · Long', 'CCF-B', 'DASFAA 2025 长文（LNCS），DASFAA 属 CCF-B 类数据库与数据挖掘国际会议；arXiv 预印本 2025 年 2 月。',
      [arxiv('2502.19954'), '', 'https://github.com/qzqdz/CoVer'], true, '大小模型协同', ['SLM-LLM 协同', '共享语境批推理', '一致性验证'],
      '逐条调用大模型处理海量文本开销较高，共享语境中的噪声还可能让 LLM 的解释与立场预测不一致。单靠小模型又难以处理隐喻和背景知识。',
      'LLM 在共享语境中批量生成立场与解释，SLM 从解释独立预测立场并比较两模型的分布。高一致样本直接输出，低一致样本重检，轮次用尽后对历史预测加权聚合。',
      [
        ['语境重构与立场增强', '为待测文本补入与目标相关的概念知识并压缩噪声，构造供批量推理使用的语境。'],
        ['共享语境批量推理（LLM）', '在一个共享提示中同时处理多个文本，分别输出立场预测和解释，摊薄逐样本调用开销。'],
        ['SLM 一致性核验与加权聚合', 'SLM 从 LLM 的解释预测立场分布，用两模型预测的相似度判定是否直出。低一致样本重新入批，仍未通过时按历轮一致度加权聚合。']
      ],
      [{ name: 'SemEval-2016 (Task 6)', note: '英文推文 · 留一目标零样本' },
       { name: 'P-Stance', note: '英文政坛人物立场 · 留一目标零样本' },
       { name: 'VAST', note: '英文开放域零样本 · 沿用原划分' }],
      '在三个零样本基准上兼顾性能与调用次数。论文表 3 报告每条样本平均调用 LLM 0.53–0.54 次，并通过消融检验批推理与一致性核验的贡献。',
      [
        ['批内样本相互干扰风险', '同一批包含观点冲突或高度相似的文本时，LLM 可能出现位置偏置或错配标签。', '按语义分批与输出校验', '按目标和长度分批，采用结构化编号，并对批内高熵样本拆批复检。'],
        ['SLM 核验器能力上限受限', '面对复杂反讽或含隐含前提的解释，小模型可能预测出错误立场，导致和正确的 LLM 判断产生分歧。', '反讽增强蒸馏与分级复核', '用强模型验证过的反讽推理轨迹微调 SLM，对极端分歧样本引入强模型仲裁。'],
        ['低一致样本依赖既有历史预测', '若各轮 LLM 生成存在共同盲区，加权聚合也可能保留系统性错误。', '外部检索触发补强', '对持续低一致样本触发背景检索或反事实改写（借鉴 PAMR），补充证据后再聚合。']
      ],
      '重点读算法 1 的低一致重检和表 3 的消融，并与 Systematic Comparison 对照共享批推理的调用成本。',
      diagrams.cover),
    paper('cola', 'COLA', 'Stance Detection with Collaborative Role-Infused LLM-Based Agents', '基于角色注入协同大语言模型智能体的立场检测（COLA）',
      'Xiaochong Lan, Chen Gao, Depeng Jin, Yong Li', '清华大学电子工程系 / BNRist', 2024, 'ICWSM', 'CCF-B', 'CCF-B 类人机交互与普适计算顶会，社交计算权威会议。',
      [arxiv('2310.10467')], true, '专家协作', ['角色注入', '多方辩论', '零样本'],
      '单模型零样本提示缺乏多维背景知识与隐式推理，容易将社媒暗喻、反讽或政治议题的字面情感误判为立场。传统监督微调又依赖昂贵的目标特定标注。',
      '三类专家并行解读文本，候选立场辩手构造证据链，最终决策者综合裁决。',
      [['多维文本分析', '语言学家解析句法与修辞；领域专家澄清领域术语、事件背景与事实；社交媒体老手识别平台习惯、俚语与网络隐喻。'],
       ['推理增强辩论', 'Favor、Against、Neutral 各有一位辩手。辩手基于多维分析报告进行逻辑推演，并为各自立场寻找文本依据。'],
       ['立场裁决', 'Final Decision-Maker 汇总专家洞察与辩手证据链，输出零样本立场。']],
      [{ name: 'SemEval-2016 (Task 6)', note: '英文推文 · 经典多目标' }, { name: 'P-Stance', note: '英文政坛人物立场' }, { name: 'VAST', note: '英文开放域零样本' }], '在三项零样本或跨目标基准上无需额外标注训练数据，达到领先性能，并留下可审查的角色推理与辩论记录。',
      [['静态人设覆盖有限', '手工角色对提示措辞和领域变化敏感。', '按需生成与筛选专家', '采用 DEEM 的半参数经验专家库，或参照 MSME 按知识、标签与语用子任务解耦。'],
       ['固定流程开销高', '每条样本均走三阶段与多方辩论。横评论文所述多智能体方法的调用量级约为 7×–12×。', '复杂度路由与预算控制', '参考 SMART-D 或 StanceAgent-R1，对简单样本使用直通路径。'],
       ['辩论放大谄媚与幻觉', '强依赖底座模型推理能力，辩手可能过早认同错误论据。', '举证与反事实审计', '借鉴 MABPD 约束无原文依据的论证权重，并用 PAMR 式反事实检验证据稳定性。']],
      '先看三阶段框架图，再查三个分析角色的 Prompt；最后对照 GPT-3.5、GPT-4 和开源底座上的消融与解释案例。',
      diagrams['cola']),
    paper('deem', 'DEEM', 'Dynamic Experienced Expert Modeling for Stance Detection', '面向立场检测的动态经验专家建模',
      'Xiaolong Wang, Yile Wang, Sijie Cheng, Peng Li, Yang Liu', '清华大学 THUNLP、上海人工智能实验室', 2024, 'LREC-COLING · Oral', 'CCF-B', 'COLING 属 CCF-B；本篇为 LREC-COLING 口头报告。',
      [acl('2024.lrec-main.405'), arxiv('2402.15264'), 'https://github.com/THUNLP-MT/DEEM'], true, '专家协作', ['经验专家', '半参数检索'],
      '固定角色难以覆盖开放域话题，纯参数化提示又容易受模型的政治偏见及提示格式影响。',
      '从示范样本生成、验证并沉淀经验专家；推理时检索最适配的专家视角并聚合。',
      [['动态专家生成', '从训练或示范样本生成领域专家画像与推理轨迹。'], ['可靠性与泛化过滤', '按验证准确率和出现频次双重筛选；阈值过低引入噪声，过严会损失反讽等长尾视角。'], ['半参数检索推理', '按新文本与目标检索 Top-K 专家经验，模拟多视角推理并生成立场。']],
      [{ name: 'SemEval-2016 (Task 6)', note: '英文推文 · 单目标基准' }, { name: 'P-Stance', note: '英文政坛人物立场' }, { name: 'MTSD (MSTD)', note: '英文多目标大选推文' }], 'SemEval-2016、P-Stance 与 MTSD 覆盖单目标与多目标任务。DEEM 优于标准零样本提示与自洽性基线；恢复静态人设、取消可靠性过滤或关闭检索都会削弱宏平均 F1。P-Stance 与 MTSD 对领域背景尤为敏感。',
      [['过滤阈值敏感','硬阈值难以兼顾准确率与视角多样性。','语义聚类与边际收益','以去重、DPP 或子模筛选尽量保留互补专家。'],
       ['经验库分布偏移','底座首次生成的幻觉或新事件会削弱历史经验可用性。','更新专家记忆','低相似度目标触发外部资料检索和专家生成，经过自一致性检验后再入库。'],
       ['专家缺乏交叉质询','并行视角独立，且检索增加成本。','分歧触发辩论','只在 Top-K 判断分裂时追加一轮证据质询。']],
      '对照 COLA，重点看生成和过滤策略、阈值敏感性，以及 P-Stance 与 MTSD 的静态与动态专家消融。',
      diagrams['deem']),
    paper('mprf', 'MPRF', 'Interpretable Stance Detection through Multi-Path Reasoning Framework', '基于多路径推理框架的可解释立场检测',
      'ZhaoDan Zhang, Jin Zhang, Hui Xu, Jiafeng Guo, Xueqi Cheng', '', 2025, 'EMNLP · Main', 'CCF-B', 'EMNLP 主会列为 CCF-B。',
      [acl('2025.emnlp-main.24')], false, '语用与多路径', ['多路径推理','加权融合'],
      '单一路径可能遗漏支撑立场的隐含理由，多轮自由辩论则增加推理开销。',
      '预设视角并行生成推理路径，动态评估并优化各路径，再按质量加权融合。',
      [['多视角生成', '围绕文本和目标，从预设的不同分析维度并行生成推理路径。'], ['路径质量评估', '用 LLM 对推理链动态评分与优化，使证据质量进入聚合。'], ['加权融合', '根据路径质量合成立场与解释。']],
      [{ name: 'SemEval-2016 (SEM16)', note: '英文推文 · 经典多目标' }, { name: 'P-Stance', note: '英文政坛人物立场' }, { name: 'VAST', note: '英文开放域零样本' }], '在 SEM16、P-Stance 与 VAST 上优于常规提示和单链 CoT 基线，以低于多轮自由辩论的编排开销整合多视角推理。去除多路径生成或加权融合均会削弱效果。',
      [['路径维度依赖人工预设','新目标可能出现预设视角之外的证据。','按目标扩展视角','保留通用视角，并用小型路由器按样本补充稀缺维度。'],
       ['自评估偏见','底座可能偏好措辞流畅但证据薄弱的推理链。','独立证据核验','评分先核对原文锚点，再比较不同评分器的一致性。']],
      '看路径生成、评分与加权融合流程；再与 COLA 对照证据粒度与推理预算。',
      diagrams['mprf']),
    paper('pamr', 'PAMR', 'From Claims to Stance: Zero-Shot Detection with Pragmatic-Aware Multi-Agent Reasoning', '从主张到立场：基于语用感知多智能体推理的零样本立场检测',
      'Zhiyu Xie, Fuqiang Niu, Genan Dai, Bowen Zhang', '深圳技术大学、中国科学技术大学', 2025, 'Electronics', 'SCI', 'Electronics 14(21), 4298；SCI 期刊，非 CCF 推荐会议。',
      ['https://www.mdpi.com/2079-9292/14/21/4298'], true, '语用与多路径', ['主张规范化','反事实审计','弃权'],
      '零样本跨目标场景缺少标注；口语、反讽及碎片表达诱发表面词汇伪相关，缺乏校准的预测容易过度自信。',
      '把语用主张送入 NLI 共识与反事实审计，再将校准概率和稳定性联合用于裁决。',
      [['语用解析与主张规范化','抽离语气、反讽信号和隐含前提，生成结构化主张。'], ['NLI 概率共识','判断主张与目标假设的蕴含或矛盾，用共识投票校准概率。'], ['反事实和视角切换','用可控改写做压力测试，记录预测对非核心表达变化的敏感度。'], ['稳定性感知融合','按稳定性降权脆弱推理，证据冲突或稳定性不足时保守弃权。']],
      [{ name: 'SemEval-2016 (Task 6)', note: '英文推文 · 零样本跨目标' }, { name: 'COVID-19-Stance', note: '英文疫情 · 隐式立场' }], '周报记录其相对 FOLAR、LogiMDF 等基线改善宏平均 F1，并提升解释性与抗扰动能力。',
      [['解析错误级联','字面主张误释后，下游仍基于错误前提。','保留多假设','反讽可疑时同时保留字面和反转两条候选进入 NLI。'],
       ['过度弃权损失覆盖','低稳定样本直接退出会损伤全量标注覆盖与召回。','分级处置','转交检索增强模型、强模型或人工复核。'],
       ['多次推理成本高','多次 NLI 采样与反事实重跑增加调用。','轻量 NLI 与条件审计','用本地 NLI 判别器承担常规评估，只审计边界样本。'],
       ['改写混入拒答与偏见','敏感语境的无效改写可能被误计为不稳定。','中立改写与保真验证','过滤拒答、跑题与语义漂移的反事实样本。']],
      '先看规范化与稳定性公式，再读准确率—覆盖率权衡，最后对照反事实改写案例。',
      diagrams['pamr']),
    paper('msme', 'MSME', 'A Multi-Stage, Multi-Expert Framework for Zero-Shot Stance Detection', '面向零样本立场检测的多阶段多专家协同框架',
      'Yuanshuo Zhang, Aohua Li, Bo Chen, Jingbo Sun, Xiaobing Zhao', '中央民族大学等', 2026, 'AAAI', 'CCF-A', 'AAAI 2026，arXiv 版本发布于 2025 年 12 月。',
      [arxiv('2512.04492'), '', 'https://github.com/zy-shuo/MSME'], true, '专家协作', ['认知解耦','标签边界','元裁决'],
      '复合目标的标签边界模糊，动态事实不足，反讽、双关和夸张可能反转字面立场。',
      '先准备背景与标签边界，知识、标签、语用三专家并行推理，再交 Meta-Judge 仲裁。',
      [['知识准备','检索相关事实，明确定义目标语境中的 Favor、Against、Neutral。'], ['认知分工','知识专家提取事实和因果；标签专家把子论点映射到目标极性；语用专家恢复反讽、反问和双关的意图。'], ['元裁决聚合','在语义与证据层权衡三路分歧，形成可解释的结论。']],
      [{ name: 'SemEval-2016 (Task 6A)', note: '英文推文 · 零样本基准' }, { name: 'P-Stance', note: '英文政坛人物立场' }, { name: 'Weibo-SD', note: '中文微博 · 真实社媒' }], '移除知识专家影响事实议题，移除标签专家削弱抽象目标映射，移除语用专家增加反讽误判。',
      [['固定全量专家开销','简单样本也需知识准备、三次专家推理与聚合。','前置按需门控','根据知识缺口、目标复杂度和反讽信号激活专家子集。'],
       ['检索或反讽误判级联','元裁决缺少向专家二次质询能力。','可回溯质询','只在显著分歧时追问原文依据与反讽线索。'],
       ['小模型角色趋同','三专家可能复述相同论证。','异构分工或专精微调','为抽取、标签映射与修辞识别分配合适模型。']],
      '对比 COLA 的角色注入，重点查 Meta-Judge、专家消融和仓库中的 Prompt 模板。',
      diagrams['msme']),
    paper('smart-d', 'SMART-D', 'Multi-Agent Reasoning with Adaptive Worker Allocation for Stance Detection', '面向立场检测的自适应 Worker 分配多智能体推理框架',
      'Meysam Sabbaghan, Arman Zareian Jahromi, Doina Caragea', 'Kansas State University', 2026, 'arXiv', 'Preprint', '周报未记录 CCF 会议录用。',
      [arxiv('2606.11609')], true, '自适应推理', ['Worker 预算','无标签推理'],
      '固定规模的工作池让简单样本承担冗余推理，早期标签投票又难以纠正错误锚定。',
      'Manager 评估复杂度，动态分配 3–7 名 Worker，最后在证据层冲突消解并输出标签。',
      [['复杂度编排','Manager 依据修辞、语境歧义和隐含意图分配 Worker 数量与分析侧重点。'], ['无标签并行推理','Worker 只返回自然语言证据链，避免初期离散标签锚定。'], ['证据级合成','Manager 比对证据强度和逻辑冲突，再统一映射为最终标签。']],
      [{ name: 'SemEval-2016 (Task 6)', note: '英文推文 · 多目标基准' }, { name: 'P-Stance', note: '英文显式政治立场' }, { name: 'COVID-19-Stance', note: '英文高隐式疫情立场' }], 'COVID-19 Stance 上相对多数投票基线的提升较突出；P-Stance 上增益较温和或混合。较强 Manager 搭配同构池较稳定，较弱 Manager 可从强异构 Worker 获益。',
      [['Manager 单点故障','难度估计、调度和裁决偏差集中在同一角色。','独立难度与置信复核','用小模型估计难度，高不确定时提交独立复核。'],
       ['推理报告夹带幻觉','长自然语言报告容易引入未证实背景。','证据三元组','返回引用片段、隐含前提和逻辑指向，再做原文匹配。'],
       ['显式样本开销偏大','最少也需要 3 位 Worker。','允许零 Worker 直通','高置信显式样本跳过 Worker 池。'],
       ['底座配对需调优','同构或异构方案的收益依赖 Manager 能力。','验证集选择','按领域的推理一致性和预算选配模型。']],
      '看动态分配规则、证据级合成与多数投票的对比，以及强弱 Manager 的配对消融。',
      diagrams['smart-d']),
    paper('mm-stancedet', 'MM-StanceDet', 'Retrieval-Augmented Multi-modal Multi-agent Stance Detection', '检索增强的多模态多智能体立场检测',
      'Weihai Lu, Zhejun Zhao, Yanshu Li, Huan He', '北京大学、百度、Brown University、Amazon', 2026, 'ACL · Main', 'CCF-A', 'ACL 主会列为 CCF-A。',
      [arxiv('2604.27934')], true, '冲突与辩论', ['检索增强','图文冲突','反思裁决'],
      '短文本和配图缺少事件背景。字面赞美与讽刺梗图可能指向相反立场，单轮融合缺少质询纠错。',
      '统一检索背景，解耦分析文字、图像和跨模态冲突，经多方辩论及自我反思裁决。',
      [['检索增强','以图文关键实体和目标检索事件语境与历史事实。'], ['专精化解耦','文本 Agent 解析潜台词，视觉 Agent 识别场景、OCR 和梗图隐喻，冲突 Agent 显式比对图文。'], ['多方辩论','围绕候选立场组织反证，交叉检验来自不同模态的推断。'], ['自省和裁决','裁决者审阅完整辩论记录，复核幻觉与先验偏见，生成最终标签。']],
      [{ name: 'MTSE', note: '图文 · 美国 2020 大选' }, { name: 'MCCQ', note: '图文 · 疫情治疗与政策' }, { name: 'MWTWT', note: '图文 · 通用热点事件' }, { name: 'MRUC', note: '图文 · 俄乌冲突立场' }, { name: 'MTWQ', note: '图文 · 涉台政治议题' }], '周报报告检索、模态解耦、辩论自省的组合在图文冲突及反讽场景表现突出。',
      [['四阶段推理成本高','视觉编码、检索、多专家、多轮辩论与自省叠加。','按冲突触发辩论','仅在图文冲突或专家初判分歧时启动多轮。'],
       ['检索噪声级联','过时或误导性背景会污染专家与辩手。','相关性和中立性重排','标记片段置信度，允许质疑并丢弃低质量背景。'],
       ['辩论群体思维或循环','弱视觉底座易盲从，反复争论又可能不带来新证据。','非对称举证与早停','每轮反驳必须提供新图像区域或原文锚点。'],
       ['时序与模态受限','现有流程以静态单图和单贴为主。','关键帧与对话记忆','引入帧摘要、ASR 及会话状态记忆。']],
      '看四阶段框架与冲突 Agent Prompt，再核对检索、自反思的消融。',
      diagrams['mm-stancedet']),
    paper('stanceagent-r1', 'StanceAgent-R1', 'Agentic Reinforcement Learning for Zero-Shot Conversational Stance Detection', '面向零样本对话立场检测的智能体强化学习框架',
      'Xing Li, Jinzhong Ning, Yijia Zhang', '大连海事大学', 2026, 'EMNLP · Findings', 'Findings', '录用于伴随论文集；EMNLP 主会属 CCF-B。',
      [acl('2026.findings-emnlp.1129')], true, '自适应推理', ['对话证据','动态路由','轨迹忠实强化学习'],
      '长回复树会淹没关键证据，给简单对话强加背景易过度思考，静态 Prompt 协作的开销和未知目标泛化难以兼顾。',
      '四路按需路由，检索对话证据、激发背景或直推；行为克隆冷启动后以轨迹忠实奖励优化。',
      [['动态路由','根据语义隐晦度与上下文充足性选择 direct、retrieve、knowledge 或 both。'], ['条件证据增强','证据路径 Agent 筛选父/子轮次和交互依赖；知识 Agent 针对未知目标补全背景。'], ['行为克隆冷启动','强教师模型拒绝采样，保留正确、格式合法的专家轨迹进行 SFT。'], ['渐进轨迹忠实 RL','联合优化答案正确、格式完整和轨迹合法性奖励。课程门控延后启用合法性项，检查是否忠实执行路由、路径与知识生成。']],
      [{ name: 'ZS-CSD', note: '中文微博 · 280 未知目标对话' }, { name: 'MT-CSD', note: '英文 Reddit · 15,876 多轮' }, { name: 'C-MTCSD', note: '中文微博 · 24,264 多轮' }], '周报记录其在三项基准超过静态多专家与常规提示基线。ZS-CSD 包含 280 个微博未知目标，另两项分别提供 Reddit 英文和微博中文多轮对话。',
      [['奖励黑客与表面合规','模型可能满足格式与引用检查，却不依赖被选证据。','遮蔽证据作反事实校验','屏蔽选中轮次并检查预测是否变化，同时自适应调度奖励权重。'],
       ['课程门控时机敏感','启动过早可能导致策略坍缩，过晚会固化坏习惯。','平滑递增权重','按格式合规度与策略熵渐进启用，搭配 KL 约束。'],
       ['未见目标路由漂移','错误直推或冗余知识注入会放大误差。','置信门控回退','高熵直推结果追加检索或知识，并给额外推理加预算惩罚。'],
       ['长轨迹延迟','多步工具和长输出限制吞吐。','蒸馏与提前退出','将验证后的轨迹蒸馏至轻量模型，对简单轮次提前退出。']],
      '重点比对四路路由、三项奖励与课程门控，再核查各执行路径比例。',
      diagrams['stanceagent-r1']),
    paper('zsmd', 'ZSMD', 'Exploring Multi-Agent Debate for Zero-Shot Stance Detection: A Novel Approach', '零样本立场检测的多智能体辩论方法',
      'Junxia Ma, Changjiang Wang, Lu Rong, Bo Wang, Yaoli Xu', '', 2025, 'Applied Sciences', 'SCI', 'Applied Sciences 15(9), 4612；SCI 期刊，非 CCF 推荐会议。',
      ['https://www.mdpi.com/2076-3417/15/9/4612'], false, '冲突与辩论', ['知识增强','正反辩论','超时裁决'],
      '缺少目标背景时，零样本判断容易忽略反证；开放式多轮交互又常无法达成共识。',
      '增强背景后，正反两方多轮反驳；未按时达成共识时交裁判裁决。',
      [['知识增强','为文本和目标补充分析所需事实语境。'], ['正反对抗辩论','支持与反对 Agent 结合逻辑分析、事实核查和情感线索多轮反驳。'], ['共识或超时裁决','达成共识时采用结论；超时由 Referee 审核论据并判定。']],
      [{ name: 'SemEval-2016 (Task 6)', note: '英文推文 · 零样本基准' }, { name: 'P-Stance', note: '英文政坛人物立场' }], '周报记录该框架在两项基准得到验证，未给出具体消融数字。',
      [['二元辩论对中立刻画失衡','无关或立场不明的样本容易被强行投向正反。','显式中立证据通道','在启动辩论前筛查目标相关性，并让独立分析者检查证据不足。'],
       ['多轮成本偏高','无新增证据的反驳也可能持续。','新证据早停','若新轮次没有可核验论据，及时进入裁判复核。']],
      '先看触发 Referee 的停止条件，再跟踪正反论据如何覆盖中立案例。',
      diagrams['zsmd']),
    paper('mabpd', 'MABPD', 'Multi-Agent Bias Probing & Detection via Structured Argument Debate', '基于结构化论证辩论的多智能体偏见探测与检测',
      '周报与台账未提供', '', 2026, 'EMNLP · Main', 'CCF-B', 'EMNLP 主会列为 CCF-B。',
      [acl('2026.emnlp-main.1777'), arxiv('2609.04841')], false, '冲突与辩论', ['结构化论证','举证责任','偏见检测'],
      '无文本依据的偏见指控在自由辩论中可能被其他角色附和，导致错误共识。',
      '三智能体独立分析，评分后按证据信号分流。疑难样本进入 SAD 辩论，无原文支撑的偏见指控权重归零，最终复核判定。',
      [['独立并行探测','BiasAgent 探测情绪和极化词；EvidenceAgent 将指控锚定到原文事实；FramingAgent 分析叙事框架与选择性遗漏。'], ['非对称举证','指控方必须提交原文文本依据，无锚点的指控权重归零。'], ['共识分流与复核','确定性评分支持中立否决和强偏见直判，信号不明确的样本进入 SAD 加权论证。最终由 VerifierAgent 复核。']],
      [{ name: 'BABE', note: '英文媒体偏见 · 4,121 句' }, { name: 'SemEval-2019 HyperPartisan', note: '英文超党派新闻 · 644 篇' }], '周报记录 BABE 为 83.4% macro-F1，HyperPartisan 零样本准确率为 75.0%；移除辩论模块最高下降 10.6 F1。',
      [['原文引用仍可能脱离语境','作为迁移设计风险，有片段不保证片段支持指控。','补充蕴含核验','核对引用与论点之间的逻辑蕴含，并审查上下文和目标指代。'],
       ['从偏见检测迁移有标签差异','立场还要求明确目标及中立条件。','单列目标相关性','在沿用举证协议时为支持、反对与中立分别定义证据要求。']],
      '看 SAD 的非对称举证、加权投票及辩论消融，重点评估证据锚定如何迁移到目标立场判断。',
      diagrams['mabpd']),
    paper('systematic-comparison', 'Systematic Comparison', 'A Systematic Comparison of Prompting and Multi-Agent Methods for LLM-based Stance Detection', '基于大语言模型的立场检测提示法与多智能体方法系统比较',
      'Genan Dai, Zi-Ni Chen, Yi Yang, Bowen Zhang', '', 2026, 'arXiv', 'Preprint', '周报未记录 CCF 会议录用。',
      [arxiv('2604.26319')], false, '自适应推理', ['横向评测','底座规模','调用成本'],
      '单提示和多智能体的比较容易混入底座规模、推理能力、子任务难度和调用预算差异。',
      '在多尺度模型和共同子任务中横评 Direct、Auto-CoT、StSQA、COLA、MPRF 等方法。',
      [['统一实验轴','按数据集、子任务与底座模型规模组织评测。'], ['单提示与多智能体对照','分别运行不同提示法和多智能体框架，分离模型与编排选择的影响。'], ['成本与性能比较','结合 API 调用量和任务表现，比较规模缩放、强推理模型与复杂编排。']],
      [{ name: 'SemEval-2016 (Task 6)', note: '6 子任务（DT/HC/FM/LA/A/CC）' }, { name: 'COVID-19-Stance', note: '4 子任务（WA/SC/SH/AF）' }, { name: 'P-Stance', note: '3 政坛人物子任务' }, { name: 'VAST', note: '1 零样本跨领域基准' }], '评测覆盖 4 个数据集、14 个子任务，共 5,666 条测试样本。多智能体框架常需约 7×–12× API 调用。规模约在 32B–70B 区间出现平台期，强推理底座往往比复杂编排更具决定性。',
      [['调用次数难覆盖全部资源','不同方法的输入输出长度和并行性有差异。','补齐资源账本','横评同时记录 Token、成本、首字延迟与整段完成时间。'],
       ['整体均值可能掩盖长尾收益','汇总分数不直接揭示哪些样本值得追加代理。','采用难度分层','按反讽、目标陌生度和证据跨度分层绘制预算—表现曲线。']],
      '先看统一基座的实验设置，再查调用预算与模型规模曲线，用于选择基线。',
      diagrams['systematic-comparison'])
  ].sort((a, b) => Number(b.isCore) - Number(a.isCore));
})();
