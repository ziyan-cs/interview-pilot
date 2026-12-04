import { Link } from '@tanstack/react-router'
import { Badge } from '@/components/ui/badge'
import { Header } from '@/components/layout/header'
import { ThemeSwitch } from '@/components/theme-switch'

export function PilotHeader({ section: _section }: { section: string }) {
  return (
    <Header>
      <span className='ms-auto' />
      <ThemeSwitch />
    </Header>
  )
}
export function PageHeading({
  title,
  description,
}: {
  title: string
  description: string
}) {
  return (
    <div className='mb-6 flex flex-wrap items-start justify-between gap-4'>
      <div>
        <div className='flex items-center gap-3'>
          <h1 className='text-2xl font-bold tracking-tight'>{title}</h1>
          <Badge variant='secondary'>演示数据</Badge>
        </div>
        <p className='mt-1 text-sm text-muted-foreground'>{description}</p>
      </div>
      <Link to='/' className='text-sm text-muted-foreground hover:underline'>
        返回总览
      </Link>
    </div>
  )
}

export function PageTitle({ children }: { children: React.ReactNode }) {
  return <h1 className='text-2xl font-bold tracking-tight'>{children}</h1>
}
