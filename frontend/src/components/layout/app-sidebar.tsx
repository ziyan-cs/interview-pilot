import { useEffect, useState } from 'react'
import { Activity, Command, Info, Settings2 } from 'lucide-react'
import { useLayout } from '@/context/layout-provider'
import { useTheme } from '@/context/theme-provider'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
} from '@/components/ui/sidebar'
import { apiBase } from '@/features/pilot/api'
import { sidebarData } from './data/sidebar-data'
import { NavGroup } from './nav-group'

export function AppSidebar() {
  const { collapsible, variant } = useLayout()
  const { setTheme } = useTheme()
  const [status, setStatus] = useState('检查中')
  const [panel, setPanel] = useState<'preferences' | 'about' | null>(null)
  async function checkHealth() {
    setStatus('检查中')
    try {
      const r = await fetch(`${apiBase}/api/v1/health`)
      setStatus(r.ok ? '后端可达' : '后端不可达')
    } catch {
      setStatus('后端不可达')
    }
  }
  useEffect(() => {
    void checkHealth()
  }, [])
  return (
    <>
      <Sidebar collapsible={collapsible} variant={variant}>
        <SidebarHeader>
          <SidebarMenu>
            <SidebarMenuItem>
              <SidebarMenuButton
                size='lg'
                className='hover:bg-transparent active:bg-transparent'
              >
                <div className='flex aspect-square size-8 items-center justify-center rounded-lg bg-sidebar-primary text-sidebar-primary-foreground'>
                  <Command className='size-4' />
                </div>
                <div className='grid flex-1 text-start text-sm leading-tight'>
                  <span className='truncate font-semibold'>
                    Interview Pilot
                  </span>
                  <span className='truncate text-xs'>面试领航员</span>
                </div>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarHeader>
        <SidebarContent>
          {sidebarData.navGroups.map((props) => (
            <NavGroup key={props.title} {...props} />
          ))}
        </SidebarContent>
        <SidebarFooter>
          <SidebarMenu>
            <SidebarMenuItem>
              <SidebarMenuButton
                tooltip='服务状态'
                onClick={() => void checkHealth()}
              >
                <Activity />
                <span>服务状态 · {status}</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
            <SidebarMenuItem>
              <SidebarMenuButton
                tooltip='偏好设置'
                onClick={() => setPanel('preferences')}
              >
                <Settings2 />
                <span>偏好设置</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
            <SidebarMenuItem>
              <SidebarMenuButton
                tooltip='关于项目'
                onClick={() => setPanel('about')}
              >
                <Info />
                <span>关于项目</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarFooter>
        <SidebarRail />
      </Sidebar>
      <Dialog
        open={panel !== null}
        onOpenChange={(open) => {
          if (!open) setPanel(null)
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {panel === 'preferences' ? '偏好设置' : '关于项目'}
            </DialogTitle>
            <DialogDescription>
              {panel === 'preferences'
                ? '选择界面主题，设置保存在当前浏览器。'
                : 'Interview Pilot · 面试领航员，为 IT 学生提供面试练习与学习反馈。'}
            </DialogDescription>
          </DialogHeader>
          {panel === 'preferences' ? (
            <div className='flex gap-2'>
              <Button variant='outline' onClick={() => setTheme('light')}>
                浅色
              </Button>
              <Button variant='outline' onClick={() => setTheme('dark')}>
                深色
              </Button>
              <Button variant='outline' onClick={() => setTheme('system')}>
                跟随系统
              </Button>
            </div>
          ) : (
            <p className='text-sm text-muted-foreground'>
              服务状态仅检查后端连通性，不代表模型服务可用。
            </p>
          )}
        </DialogContent>
      </Dialog>
    </>
  )
}
