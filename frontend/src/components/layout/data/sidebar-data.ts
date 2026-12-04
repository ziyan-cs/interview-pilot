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
      title: 'Workspace',
      items: [
        { title: 'Dashboard', url: '/', icon: LayoutDashboard },
        { title: 'Interview', url: '/interview', icon: MessagesSquare },
      ],
    },
    {
      title: 'Development',
      items: [
        { title: 'Reports', url: '/report', icon: ScrollText },
        { title: 'Growth', url: '/growth', icon: ChartNoAxesCombined },
        { title: 'Knowledge', url: '/knowledge', icon: BookOpen },
      ],
    },
  ],
}
