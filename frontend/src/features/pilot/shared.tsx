import { Link } from '@tanstack/react-router'
import {
  BookOpen,
  BookText,
  ChartNoAxesCombined,
  LayoutDashboard,
  ListChecks,
  MessagesSquare,
  ScrollText,
  Users,
  GraduationCap,
} from 'lucide-react'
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

const titleIcons: Record<string, React.ElementType> = {
  Dashboard: LayoutDashboard,
  Interview: MessagesSquare,
  Mentor: GraduationCap,
  Interviewers: Users,
  'Question Bank': ListChecks,
  Knowledge: BookOpen,
  Reports: ScrollText,
  Growth: ChartNoAxesCombined,
  'User Guide': BookText,
}
export function PageTitle({ children }: { children: React.ReactNode }) {
  const Icon = typeof children === 'string' ? titleIcons[children] : undefined
  return (
    <h1 className='flex items-center gap-2 text-2xl font-bold tracking-tight'>
      {children}
      {Icon && <Icon size={20} aria-hidden='true' />}
    </h1>
  )
}
