import type { Interviewer } from './api'

// 面向用户的角色设计，不代表当前题库已经覆盖下列所有方向。
type Design = {
  identity: string
  specialties: string
  round: string
  focus: string[]
  followup: string
}
const designs: Record<string, Design> = {
  alex: {
    identity: 'C++ 后端技术专家',
    specialties: '现代 C++、Linux、网络编程、并发编程',
    round: 'C++ 后端技术考察',
    focus: [
      '对象生命周期与资源所有权：构造、移动、析构与异常安全',
      '并发与网络基础：同步边界、数据竞争、TCP 字节流及 Linux 排查',
    ],
    followup:
      '当对象在构造过程中获取多项资源时，如何保证后续步骤抛异常后资源仍能正确释放？',
  },
  claire: {
    identity: 'Web 前端技术负责人',
    specialties: 'JavaScript、TypeScript、React、前端工程化',
    round: 'Web 前端技术考察',
    focus: [
      '浏览器与 JavaScript：事件循环、异步执行、渲染与性能',
      'React 与工程实践：状态边界、组件设计、类型安全和可维护性',
    ],
    followup:
      '当搜索请求返回顺序与发出顺序不一致时，你会怎样避免页面显示过期结果？',
  },
  victor: {
    identity: '资深系统架构师',
    specialties: '系统设计、高并发、分布式架构、性能优化',
    round: '系统设计与场景分析',
    focus: [
      '系统设计：容量估算、关键瓶颈、扩展路径与可观测性',
      '可靠性与取舍：缓存一致性、超时重试、故障隔离及降级',
    ],
    followup:
      '如果服务的数据库成为瓶颈，你会如何识别约束并比较缓存、扩容或异步处理的取舍？',
  },
  ethan: {
    identity: '全栈开发工程师',
    specialties: 'Web 应用开发、REST API、前后端协作、项目工程化',
    round: '项目经历深挖',
    focus: [
      '个人贡献：明确需求、负责范围、关键实现与接口边界',
      '工程闭环：技术选型、测试验证、故障定位和上线后的改进',
    ],
    followup:
      '结合你亲自参与的一个功能，说明遇到的问题、定位过程，以及如何验证最终修复。',
  },
  grace: {
    identity: '技术招聘 HR',
    specialties: '行为面试、校园招聘、沟通表达、职业规划',
    round: '行为面试与岗位匹配',
    focus: [
      '真实经历：背景、个人行动、结果与复盘，避免只讲团队结论',
      '协作与成长：沟通分歧、学习方法、岗位动机和自我认知',
    ],
    followup:
      '讲一次你与团队成员意见不一致的经历：你采取了什么行动，结果和反思是什么？',
  },
  marcus: {
    identity: '研发部门负责人',
    specialties: '研发管理、技术决策、工程质量、综合能力评估',
    round: '综合技术与工程能力考察',
    focus: [
      '技术判断：目标与约束、方案取舍、风险识别及验证依据',
      '综合素质：工程质量、跨团队协作、责任意识与持续成长',
    ],
    followup:
      '面对交付时间和工程质量的冲突，你会依据什么做决策，又如何控制可能的风险？',
  },
}

export function interviewerDesign(
  profile: Omit<Interviewer, 'builtin'> | Interviewer | null | undefined
) {
  if (!profile) return undefined
  const design = designs[profile.id]
  // 用户修改角色定位后，不把内置设计错误套用到该角色或历史快照。
  return design?.identity === profile.identity &&
    design.specialties === profile.specialties
    ? design
    : undefined
}
