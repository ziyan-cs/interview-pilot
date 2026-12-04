// 源自 Shadcn Admin 固定版本的 Settings 页面布局。
import { Outlet } from '@tanstack/react-router'
import {
  Cpu,
  Database,
  FolderOpen,
  Mic,
  Settings as SettingsIcon,
  SlidersHorizontal,
} from 'lucide-react'
import { Separator } from '@/components/ui/separator'
import { Main } from '@/components/layout/main'
import { PilotHeader } from '@/features/pilot/shared'
import { SidebarNav } from './components/sidebar-nav'

const sidebarNavItems = [
  { title: '模型服务', href: '/settings', icon: <Cpu size={18} /> },
  { title: '语音服务', href: '/settings/voice', icon: <Mic size={18} /> },
  {
    title: '知识库权限',
    href: '/settings/knowledge',
    icon: <FolderOpen size={18} />,
  },
  {
    title: '面试配置',
    href: '/settings/interview',
    icon: <SlidersHorizontal size={18} />,
  },
  { title: '数据管理', href: '/settings/data', icon: <Database size={18} /> },
]
export function Settings() {
  return (
    <>
      <PilotHeader section='' />
      <Main fixed>
        <div className='space-y-0.5'>
          <h1 className='flex items-center gap-2 text-2xl font-bold tracking-tight md:text-3xl'>
            Settings <SettingsIcon size={20} aria-hidden='true' />
          </h1>
        </div>
        <Separator className='my-4 lg:my-6' />
        <div className='flex flex-1 flex-col space-y-2 overflow-hidden md:space-y-2 lg:flex-row lg:space-y-0 lg:space-x-12'>
          <aside className='top-0 lg:sticky lg:w-1/5'>
            <SidebarNav items={sidebarNavItems} />
          </aside>
          <div className='flex w-full overflow-y-hidden p-1'>
            <Outlet />
          </div>
        </div>
      </Main>
    </>
  )
}
