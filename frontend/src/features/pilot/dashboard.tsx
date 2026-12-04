import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import { BookOpen, CheckCircle2, Clock3, Target } from 'lucide-react'
import { Bar, BarChart, ResponsiveContainer, XAxis, YAxis } from 'recharts'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Main } from '@/components/layout/main'
import { records, roles, type RoleId } from './demo-data'
import { PilotHeader } from './shared'

export function Dashboard() {
  const [role, setRole] = useState<RoleId>('cpp')
  const filtered = records.filter((item) => item.role === role)
  const selected = roles.find((item) => item.id === role)!
  const chart = [...filtered]
    .reverse()
    .map((item) => ({ name: item.date, score: item.score }))
  return (
    <>
      <PilotHeader section='总览' />
      <Main>
        <div className='mb-2 flex flex-wrap items-center justify-between gap-4'>
          <div>
            <h1 className='text-2xl font-bold tracking-tight'>总览</h1>
            <p className='mt-1 text-sm text-muted-foreground'>
              准备好下一场面试，从一次练习开始。
            </p>
          </div>
          <Button asChild>
            <Link to='/interview' search={{ role }}>
              开始模拟面试
            </Link>
          </Button>
        </div>
        <Tabs defaultValue='overview' className='space-y-4'>
          <div className='flex flex-wrap items-center justify-between gap-3'>
            <TabsList>
              <TabsTrigger value='overview'>概览</TabsTrigger>
              <TabsTrigger value='details'>岗位方向</TabsTrigger>
            </TabsList>
            <Select
              value={role}
              onValueChange={(value) => setRole(value as RoleId)}
            >
              <SelectTrigger className='w-56' aria-label='选择目标岗位'>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {roles.map((r) => (
                  <SelectItem key={r.id} value={r.id}>
                    {r.short}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <p className='text-xs text-muted-foreground'>
            演示数据 · 本页面不连接真实面试记录
          </p>
          <TabsContent value='overview' className='space-y-4'>
            <div className='grid gap-4 sm:grid-cols-2 lg:grid-cols-4'>
              {[
                {
                  title: '目标岗位',
                  value: selected.short,
                  detail: '当前练习方向',
                  Icon: Target,
                },
                {
                  title: '模拟面试',
                  value: `${filtered.length} 次`,
                  detail: '近期练习记录',
                  Icon: CheckCircle2,
                },
                {
                  title: '最近评分',
                  value: `${filtered[0]?.score ?? '—'} 分`,
                  detail: '仅供学习参考',
                  Icon: BookOpen,
                },
                {
                  title: '最近练习',
                  value: filtered[0]?.date ?? '—',
                  detail: '保持持续练习',
                  Icon: Clock3,
                },
              ].map(({ title, value, detail, Icon }) => (
                <Card key={title}>
                  <CardHeader className='flex flex-row items-center justify-between space-y-0 pb-2'>
                    <CardTitle className='text-sm font-medium'>
                      {title}
                    </CardTitle>
                    <Icon className='h-4 w-4 text-muted-foreground' />
                  </CardHeader>
                  <CardContent>
                    <div className='text-2xl font-bold'>{value}</div>
                    <p className='text-xs text-muted-foreground'>{detail}</p>
                  </CardContent>
                </Card>
              ))}
            </div>
            <div className='grid grid-cols-1 gap-4 lg:grid-cols-7'>
              <Card className='col-span-1 lg:col-span-4'>
                <CardHeader>
                  <CardTitle>近期表现</CardTitle>
                  <CardDescription>当前岗位的演示评分变化</CardDescription>
                </CardHeader>
                <CardContent className='ps-2'>
                  <ResponsiveContainer width='100%' height={350}>
                    <BarChart data={chart}>
                      <XAxis
                        dataKey='name'
                        stroke='#888888'
                        fontSize={12}
                        tickLine={false}
                        axisLine={false}
                      />
                      <YAxis
                        domain={[0, 100]}
                        stroke='#888888'
                        fontSize={12}
                        tickLine={false}
                        axisLine={false}
                      />
                      <Bar
                        dataKey='score'
                        fill='currentColor'
                        radius={[4, 4, 0, 0]}
                        className='fill-primary'
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>
              <Card className='col-span-1 lg:col-span-3'>
                <CardHeader>
                  <CardTitle>最近练习</CardTitle>
                  <CardDescription>查看近期的模拟面试记录</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className='space-y-8'>
                    {filtered.map((item) => (
                      <div key={item.id} className='flex items-center gap-4'>
                        <div className='flex size-9 items-center justify-center rounded-full bg-muted text-xs font-medium'>
                          练习
                        </div>
                        <div className='flex flex-1 flex-wrap items-center justify-between gap-2'>
                          <div className='space-y-1'>
                            <p className='text-sm leading-none font-medium'>
                              {item.focus}
                            </p>
                            <p className='text-sm text-muted-foreground'>
                              {item.date} · {item.duration}
                            </p>
                          </div>
                          <span className='font-medium'>{item.score} 分</span>
                        </div>
                      </div>
                    ))}
                    <Button variant='outline' asChild>
                      <Link to='/growth'>查看全部记录</Link>
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </div>
          </TabsContent>
          <TabsContent value='details'>
            <Card>
              <CardHeader>
                <CardTitle>{selected.name}</CardTitle>
                <CardDescription>演示岗位的核心技术方向</CardDescription>
              </CardHeader>
              <CardContent className='text-sm'>{selected.topics}</CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </Main>
    </>
  )
}
