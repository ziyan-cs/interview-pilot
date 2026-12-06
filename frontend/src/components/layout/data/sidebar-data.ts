import {
  BookOpen,
  ListChecks,
  Users,
  ChartNoAxesCombined,
  LayoutDashboard,
  MessagesSquare,
  ScrollText,
  Command,
  GraduationCap,
} from 'lucide-react'
import { type SidebarData } from '../types'

export const sidebarData: SidebarData = {
  user: { name: '演示模式', email: '', avatar: '' },
  teams: [{ name: 'Interview Pilot', logo: Command, plan: '面试领航员' }],
  navGroups: [
    {
      title: '训练工作台',
      items: [
        { title: '总览', url: '/', icon: LayoutDashboard },
        { title: 'Mentor · 导师', url: '/mentor', icon: GraduationCap },
        {
          title: 'Interview · 面试官',
          url: '/interview',
          icon: MessagesSquare,
        },
      ],
    },
    {
      title: '资源管理',
      items: [
        { title: '面试官管理', url: '/interviewers', icon: Users },
        { title: '岗位与题库', url: '/questions', icon: ListChecks },
        { title: '知识库', url: '/knowledge', icon: BookOpen },
      ],
    },
    {
      title: '能力提升',
      items: [
        { title: '评估报告', url: '/report', icon: ScrollText },
        { title: '成长分析', url: '/growth', icon: ChartNoAxesCombined },
      ],
    },
  ],
}
