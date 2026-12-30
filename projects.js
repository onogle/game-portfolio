/* 只列已验收的网页试玩。新增作品：添加一条对象、实际截图和对应 games/ 目录。 */
window.PORTFOLIO_PROJECTS = [
  {
    id: 'esports', title: '电竞天赋测试', type: '竞技 · 能力测试', theme: '#142820',
    label: '竞技挑战', imgs: ['esports-reaction.png','esports-result.png'],
    description: '反应速度、精准度、点击手速三项挑战，实时计分并匹配电竞天赋称号。',
    metric: '22 万', metricLabel: '抖音播放量', metricNote: '创作者自述',
    tags: ['即时反馈','评分算法','社交传播'], note: '三关完整流程'
  },
  {
    id: 'squishy', title: '把它捏出来', type: '休闲 · 解压互动', theme: '#cfb394',
    label: '触感解压', imgs: ['squishy-start.png','squishy-result.png'],
    description: '反向捏捏：从一团软泥塑出九种随机造型，再揉回软泥。柔体形变与音效随触摸即时反馈。',
    metric: '9 种', metricLabel: '随机造型',
    tags: ['软体形变','触摸交互','音画反馈'], note: '建议开启声音', light: true
  },
  {
    id: 'keywords', title: '2027 年度关键词', type: '娱乐 · 随机测试', theme: '#33254b',
    label: '新年预测', imgs: ['keywords-start.png','keywords-result.png'],
    description: '依次停下三个关键词转盘，生成自己的新年关键词与年度剧本。',
    tags: ['随机抽取','动态反馈','分享结果'], note: '娱乐预测'
  },
  {
    id: 'fireworks', title: '点燃你的 2027', type: '休闲 · 时机挑战', theme: '#17142a',
    label: '烟花挑战', imgs: ['fireworks-start.png','fireworks-result.png'],
    description: '看准摆动的火星点燃引线，挑战满分，解锁特别烟花演出。',
    tags: ['时机判定','粒子特效','稀有奖励'], note: '无配乐网页版本'
  },
  {
    id: 'sheep', title: '套羊', type: '休闲 · 连击挑战', theme: '#839964',
    label: '套索挑战', imgs: ['sheep-start.png','sheep-result.png'],
    description: '看准移动的羊完成套索连击，收集不同寓意的羊，探索稀有彩虹羊和星河羊。',
    tags: ['连击机制','昼夜切换','图鉴成就'], note: '即时可玩', light: true
  },
  {
    id: 'creature', title: '拼出最强生物', type: '动作 · 随机组合', theme: '#152b3b',
    label: '怪物进化', imgs: ['creature-start.png','creature-result.png'],
    description: '组合怪物器官，强化战力，闯过不同赛道，观察生物能力与形态的变化。',
    tags: ['器官组合','关卡挑战','战力反馈'], note: '冬日雪怪主题'
  },
  {
    id: 'cat', title: '窗边猫盹', type: '休闲 · 触摸反馈', theme: '#9f8b77',
    label: '治愈互动', imgs: ['cat-start.png'],
    description: '摸摸窗边的猫咪，探索不同触摸区域的动画和反馈。',
    tags: ['自然动画','触摸交互','情绪体验'], note: '网页试玩 · 原生未发布', light: true
  },
  {
    id: 'outfit', title: '奶蛙今日穿搭', type: '娱乐 · 随机搭配', theme: '#6d8264',
    label: '穿搭模拟', imgs: ['outfit-start.png'],
    description: '为奶蛙随机组合多种服饰单品，发现不同风格的穿搭搭配。',
    tags: ['随机组合','角色美术','趣味结果'], note: '网页试玩 · 原生未发布', light: true
  },
  {
    id: 'frog-cards', title: '奶蛙奇遇卡', type: '收藏 · 抽卡模拟', theme: '#233c32',
    label: '收藏抽卡', imgs: ['frog-cards-start.png'],
    description: '开启主题卡包，翻开不同稀有度的卡牌，体验抽卡与收藏。',
    tags: ['稀有度','翻卡动效','收藏图鉴'], note: '网页试玩'
  },
  {
    id: 'hold', title: 'HOLD 不只是握住', type: '教育 · 互动学习', theme: '#b2946d',
    label: '英语兴趣卡', imgs: ['hold-start.png','hold-result.png'],
    description: '通过互动场景理解 HOLD 的常见语义，将词义与动作联系起来。',
    tags: ['场景教学','互动动画','学习反馈'], note: '抖音原生已上线', light: true
  },
  {
    id: 'wish-tree', title: '2027 心愿树', type: '社交 · 祝福体验', theme: '#224635',
    label: '星愿接力', imgs: ['wish-tree-start.png','wish-tree-result.png'],
    description: '在夜色中的世界树下抽取祝福，生成属于自己的新年心愿。',
    tags: ['情绪表达','随机祝福','沉浸美术'], note: '网页试玩 · 原生未发布'
  },
  {
    id: 'flipbook', title: '仿真翻书', type: '交互 · 阅读体验', theme: '#9e886b',
    label: '实体质感', imgs: ['flipbook-start.png'],
    description: '模拟纸书翻页的空间效果，在浏览器里感受页面的翻转与阅读交互。',
    tags: ['翻页动画','交互原型','阅读体验'], note: '网页原创原型', light: true
  }
];
