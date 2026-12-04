import {
  BookOpen,
  ChartNoAxesCombined,
  LayoutDashboard,
  MessagesSquare,
  ScrollText,
  Command,
} from 'lucide-react'
import { type SidebarData } from '../types'

export const sidebarData: SidebarData = {
  user: { name: '演示模式', email: '', avatar: '' },
  teams: [{ name: 'Interview Pilot', logo: Command, plan: '面试领航员' }],
  navGroups: [
    {
      title: '工作台',
      items: [
        { title: '总览', url: '/', icon: LayoutDashboard },
        { title: '模拟面试', url: '/interview', icon: MessagesSquare },
      ],
    },
    {
      title: '能力提升',
      items: [
        { title: '评估报告', url: '/report', icon: ScrollText },
        { title: '成长中心', url: '/growth', icon: ChartNoAxesCombined },
        { title: '岗位知识库', url: '/knowledge', icon: BookOpen },
      ],
    },
  ],
}
