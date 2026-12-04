// 仅供本地视觉验收；不代表真实用户、评估或面试记录。
export const roles = [
  {
    id: 'cpp',
    name: 'C++ 后端开发工程师',
    short: 'C++ 后端',
    topics: 'C++ · Linux · 网络 · 并发',
  },
  {
    id: 'web',
    name: 'Web 前端开发工程师',
    short: 'Web 前端',
    topics: 'JavaScript · React · 浏览器',
  },
] as const
export type RoleId = (typeof roles)[number]['id']
export const records = [
  {
    id: 'IP-006',
    role: 'cpp' as RoleId,
    date: '12月03日',
    score: 78.1,
    duration: '22 分钟',
    focus: '资源管理与并发',
  },
  {
    id: 'IP-005',
    role: 'cpp' as RoleId,
    date: '11月28日',
    score: 74,
    duration: '19 分钟',
    focus: 'Linux 与网络',
  },
  {
    id: 'IP-004',
    role: 'web' as RoleId,
    date: '11月22日',
    score: 72,
    duration: '24 分钟',
    focus: '浏览器与 React',
  },
  {
    id: 'IP-003',
    role: 'cpp' as RoleId,
    date: '11月16日',
    score: 68,
    duration: '21 分钟',
    focus: 'C++ 基础',
  },
  {
    id: 'IP-002',
    role: 'web' as RoleId,
    date: '11月08日',
    score: 66,
    duration: '18 分钟',
    focus: 'JavaScript 基础',
  },
]
export const dimensions: Record<RoleId, { name: string; value: number }[]> = {
  cpp: [
    { name: '技术正确性', value: 82 },
    { name: '回答深度', value: 72 },
    { name: '逻辑结构', value: 80 },
    { name: '岗位相关性', value: 78 },
    { name: '文字表达', value: 76 },
  ],
  web: [
    { name: '技术正确性', value: 75 },
    { name: '回答深度', value: 68 },
    { name: '逻辑结构', value: 73 },
    { name: '岗位相关性', value: 72 },
    { name: '文字表达', value: 70 },
  ],
}
export const stages = [
  { title: '技术基础', label: '当前问题', detail: '资源管理与异常安全' },
  { title: '项目深挖', label: '未开始', detail: '结合项目或课程练习' },
  { title: '场景分析', label: '未开始', detail: '定位问题与验证思路' },
  { title: '行为面试', label: '未开始', detail: '沟通、协作与复盘' },
]
export const questions: Record<RoleId, string> = {
  cpp: '解释 RAII 如何管理资源，并说明异常发生时的行为。',
  web: '解释 JavaScript 事件循环中微任务和宏任务的执行顺序。',
}
export const examples: Record<RoleId, string> = {
  cpp: 'RAII 将资源的所有权绑定到对象生命周期，通过析构函数释放资源。',
  web: '当前任务结束后，浏览器会处理微任务队列，再进入后续事件循环。',
}
export const knowledge = [
  {
    id: 'raii',
    role: 'cpp' as RoleId,
    title: 'RAII 与资源所有权',
    category: 'C++ 基础',
    summary: '理解资源生命周期、构造失败和异常安全的边界。',
    content:
      'RAII 将资源所有权绑定到对象生命周期。已完成构造的成员会在异常展开时析构；自身构造失败的对象不会执行自身析构。自动释放并不等于操作具有强异常保证。',
    source: 'C++ 后端知识摘要',
  },
  {
    id: 'tcp',
    role: 'cpp' as RoleId,
    title: 'TCP 字节流与分帧',
    category: '网络',
    summary: '从字节流与应用消息边界理解粘包和拆包。',
    content:
      'TCP 不保留应用消息边界。应用层可以使用定长、分隔符或长度前缀，并处理部分读取、多帧合并及长度限制。',
    source: '系统与网络知识摘要',
  },
  {
    id: 'loop',
    role: 'web' as RoleId,
    title: '事件循环与微任务',
    category: 'JavaScript',
    summary: '梳理任务、微任务与浏览器渲染的关系。',
    content:
      '浏览器在任务执行后会在适当时机处理微任务队列，随后可能进行渲染。Promise 回调通常进入微任务队列。',
    source: 'MDN 文档摘要',
  },
  {
    id: 'react',
    role: 'web' as RoleId,
    title: 'React 状态和渲染快照',
    category: 'React',
    summary: '理解状态更新和每次渲染的快照。',
    content:
      '每次渲染使用当次状态快照，设置状态会请求下一次渲染，而不会立即改变当前事件处理函数捕获的值。',
    source: 'React 官方文档摘要',
  },
]
export const followup = '演示追问：可以结合一个具体例子，说明你的思考过程吗？'
export const stageQuestions = [
  '',
  '请介绍一个你熟悉的项目或课程练习，并说明你负责的部分。',
  '遇到性能问题时，你会如何定位并验证原因？',
  '团队对解决方案有分歧时，你会如何沟通？',
]
export const reportDemo: Record<
  RoleId,
  {
    score: number
    duration: string
    coverage: string
    rubric: string
    audioDuration: string
    highlight: string
    gap: string
    improvements: string[]
  }
> = {
  cpp: {
    score: 78.1,
    duration: '22 分钟',
    coverage: '4 / 4',
    rubric: '2.0',
    audioDuration: '01:24',
    highlight: '能够说明资源释放与对象生命周期的关系。',
    gap: '补充构造失败和异常安全保证的边界。',
    improvements: [
      '结合独占所有权举一个 RAII 的例子。',
      '复习异常展开与已构造成员的析构顺序。',
    ],
  },
  web: {
    score: 72,
    duration: '24 分钟',
    coverage: '4 / 4',
    rubric: '2.0',
    audioDuration: '01:18',
    highlight: '能够说明任务与微任务的基本执行顺序。',
    gap: '补充微任务持续入队和渲染时机的边界。',
    improvements: [
      '结合 Promise 与定时器解释一次事件循环。',
      '复习浏览器任务与微任务的调度时机。',
    ],
  },
}
