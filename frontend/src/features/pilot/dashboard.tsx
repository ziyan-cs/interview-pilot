import { useEffect, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { ClipboardList, Award } from 'lucide-react'
import { Bar, BarChart, ResponsiveContainer, XAxis, YAxis } from 'recharts'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Main } from '@/components/layout/main'
import { request } from './api'
import { roles, type RoleId } from './demo-data'
import { MentorSummary } from './mentor-summary'
import { PageTitle, PilotHeader } from './shared'
import { allHistory, calendar, comparable } from './statistics'

export type GrowthPoint = {
  interview_id: string
  finished_at: string | null
  rubric_version: string
  overall_score: number
  complete: boolean
  comparison_key?: string | null
  dimensions?: Record<string, number>
  knowledge_gaps?: string[]
}
export type History = {
  id: string
  role_id: string
  status: string
  created_at: string
  report_status: string | null
  mode?: string
  complete: boolean
  topic: string | null
  overall_score: number | null
  interviewer_id?: string | null
  interviewer_name?: string | null
  interviewer_avatar?: string | null
}
// 结构和布局沿用上游 dashboard/index.tsx；仅替换业务入口、卡片内容与真实数据。
export function Dashboard() {
  const [role, setRole] = useState<RoleId | 'all'>('all')
  const [points, setPoints] = useState<GrowthPoint[]>([])
  const [history, setHistory] = useState<History[]>([])
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [days, setDays] = useState(7)
  useEffect(() => {
    let live = true
    setLoading(true)
    setError('')
    setHistory([])
    setPoints([])
    Promise.all([
      Promise.all(
        (role === 'all' ? roles.map((r) => r.id) : [role]).map((id) =>
          request<{ points: GrowthPoint[] }>(`/growth?role_id=${id}`)
        )
      ).then((results) => results.flatMap((result) => result.points)),
      allHistory(role === 'all' ? undefined : role),
    ])
      .then(([g, h]) => {
        if (live) {
          setPoints(g)
          setHistory(h)
        }
      })
      .catch(() => {
        if (live) setError('无法加载记录，请检查服务。')
      })
      .finally(() => {
        if (live) setLoading(false)
      })
    return () => {
      live = false
    }
  }, [role])
  const valid = comparable(points)
  const latest = valid[valid.length - 1]
  const previous = valid[valid.length - 2]
  const finishedFull = history.filter(
    (h) => h.status !== 'active' && h.mode !== 'special'
  )
  const completeCount = finishedFull.filter((h) => h.complete).length
  const stats = [
    [
      '累计面试',
      `${history.length}`,
      role === 'all' ? '全部岗位会话' : '当前岗位全部会话',
    ],
    [
      '完整面试完成率',
      finishedFull.length
        ? `${Math.round((completeCount / finishedFull.length) * 100)}%`
        : '—',
      '已答完全部主问题 / 已结束的完整面试',
    ],
    [
      '最近有效评分',
      latest ? `${latest.overall_score}` : '—',
      latest ? `完整面试 · 标准 ${latest.rubric_version}` : '暂无完整面试报告',
    ],
    [
      '可比分数变化',
      latest && previous
        ? `${(latest.overall_score - previous.overall_score).toFixed(1)} 分`
        : '—',
      '同岗位、同专项、同标准、完整面试',
    ],
  ]
  const chart = calendar(valid, days)

  return (
    <>
      <PilotHeader section='Dashboard' />
      <Main>
        <div className='mb-2 flex items-start justify-between gap-4'>
          <PageTitle>Dashboard</PageTitle>
          <a className='text-sm underline' href='/mentor'>
            前往 Mentor 继续训练
          </a>
          <div className='flex items-center space-x-2'>
            <Select
              value={role}
              onValueChange={(value) => setRole(value as RoleId | 'all')}
            >
              <SelectTrigger aria-label='选择岗位' className='w-44'>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value='all'>全部岗位</SelectItem>
                {roles.map((r) => (
                  <SelectItem key={r.id} value={r.id}>
                    {r.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button asChild>
              <Link
                to='/interview'
                search={{ role: role === 'all' ? 'cpp' : role, new: true }}
              >
                New Interview
              </Link>
            </Button>
          </div>
        </div>
        <MentorSummary role={role} />
        <Tabs
          orientation='vertical'
          defaultValue='overview'
          className='space-y-4'
        >
          <div className='w-full overflow-x-auto pb-2'>
            <TabsList>
              <TabsTrigger value='overview'>Overview</TabsTrigger>
            </TabsList>
          </div>
          <TabsContent value='overview' className='space-y-4'>
            {error && (
              <p role='alert' className='text-sm text-destructive'>
                {error}
              </p>
            )}
            <div className='grid gap-4 sm:grid-cols-2 lg:grid-cols-4'>
              <Card>
                <CardHeader className='flex flex-row items-center justify-between space-y-0 pb-2'>
                  <CardTitle
                    className='text-sm font-medium'
                    title={stats[0][2]}
                  >
                    {stats[0][0]}
                  </CardTitle>
                  <ClipboardList className='h-4 w-4 text-muted-foreground' />
                </CardHeader>
                <CardContent>
                  <div className='text-2xl font-bold'>
                    {loading || error ? '—' : stats[0][1]}
                  </div>
                </CardContent>
              </Card>
              <Card>
                <CardHeader className='flex flex-row items-center justify-between space-y-0 pb-2'>
                  <CardTitle
                    className='text-sm font-medium'
                    title={stats[1][2]}
                  >
                    {stats[1][0]}
                  </CardTitle>
                  <svg
                    xmlns='http://www.w3.org/2000/svg'
                    viewBox='0 0 24 24'
                    fill='none'
                    stroke='currentColor'
                    strokeLinecap='round'
                    strokeLinejoin='round'
                    strokeWidth='2'
                    className='h-4 w-4 text-muted-foreground'
                  >
                    <path d='M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2' />
                    <circle cx='9' cy='7' r='4' />
                    <path d='M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75' />
                  </svg>
                </CardHeader>
                <CardContent>
                  <div className='text-2xl font-bold'>
                    {loading || error ? '—' : stats[1][1]}
                  </div>
                </CardContent>
              </Card>
              <Card>
                <CardHeader className='flex flex-row items-center justify-between space-y-0 pb-2'>
                  <CardTitle
                    className='text-sm font-medium'
                    title={stats[2][2]}
                  >
                    {stats[2][0]}
                  </CardTitle>
                  <Award className='h-4 w-4 text-muted-foreground' />
                </CardHeader>
                <CardContent>
                  <div className='text-2xl font-bold'>
                    {loading || error ? '—' : stats[2][1]}
                  </div>
                </CardContent>
              </Card>
              <Card>
                <CardHeader className='flex flex-row items-center justify-between space-y-0 pb-2'>
                  <CardTitle
                    className='text-sm font-medium'
                    title={stats[3][2]}
                  >
                    {stats[3][0]}
                  </CardTitle>
                  <svg
                    xmlns='http://www.w3.org/2000/svg'
                    viewBox='0 0 24 24'
                    fill='none'
                    stroke='currentColor'
                    strokeLinecap='round'
                    strokeLinejoin='round'
                    strokeWidth='2'
                    className='h-4 w-4 text-muted-foreground'
                  >
                    <path d='M22 12h-4l-3 9L9 3l-3 9H2' />
                  </svg>
                </CardHeader>
                <CardContent>
                  <div className='text-2xl font-bold'>
                    {loading || error ? '—' : stats[3][1]}
                  </div>
                </CardContent>
              </Card>
            </div>
            <div className='grid grid-cols-1 gap-4 lg:grid-cols-7'>
              <Card className='col-span-1 lg:col-span-4'>
                <CardHeader>
                  <CardTitle
                    className='flex justify-between'
                    title='同岗位、同专项及评分版本的完整面试；每日取最近报告（UTC 日期）'
                  >
                    Overview{' '}
                    <Select
                      value={String(days)}
                      onValueChange={(value) => setDays(Number(value))}
                    >
                      <SelectTrigger aria-label='趋势时间范围' className='w-36'>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {[7, 14, 30].map((day) => (
                          <SelectItem key={day} value={String(day)}>
                            最近 {day} 天
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </CardTitle>
                </CardHeader>
                <CardContent className='ps-2'>
                  {chart.some((p) => p.score !== null) ? (
                    <ResponsiveContainer width='100%' height={350}>
                      <BarChart data={chart}>
                        <XAxis
                          dataKey='date'
                          tickFormatter={(v: string | null) =>
                            v?.slice(5, 10) || ''
                          }
                          stroke='#888888'
                          fontSize={12}
                          tickLine={false}
                          axisLine={false}
                        />
                        <YAxis
                          domain={[0, 100]}
                          direction='ltr'
                          stroke='#888888'
                          fontSize={12}
                          tickLine={false}
                          axisLine={false}
                        />
                        <Bar
                          dataKey='score'
                          maxBarSize={32}
                          fill='currentColor'
                          radius={[4, 4, 0, 0]}
                          className='fill-primary'
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  ) : (
                    <p className='py-16 text-center text-sm text-muted-foreground'>
                      {loading
                        ? '加载中…'
                        : error
                          ? '记录暂不可用'
                          : '所选时间范围内暂无可比报告。'}
                    </p>
                  )}
                </CardContent>
              </Card>
              <Card className='col-span-1 lg:col-span-3'>
                <CardHeader>
                  <CardTitle>Recent Interviews</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className='space-y-8'>
                    {history.slice(0, 5).map((h) => (
                      <div key={h.id} className='flex items-center gap-4'>
                        <Avatar className='size-9'>
                          <AvatarImage
                            src={h.interviewer_avatar || undefined}
                            alt={h.interviewer_name || ''}
                          />
                          <AvatarFallback>
                            {h.interviewer_name?.slice(0, 1) || '—'}
                          </AvatarFallback>
                        </Avatar>
                        <div className='flex flex-1 flex-wrap items-center justify-between'>
                          <div className='space-y-1'>
                            <p className='text-sm leading-none font-medium'>
                              {h.interviewer_name || '面试官未记录'} ·{' '}
                              {roles.find((r) => r.id === h.role_id)?.short}
                            </p>
                            <p className='text-sm text-muted-foreground'>
                              {h.created_at.slice(0, 10)} ·{' '}
                              {h.status === 'active' ? '进行中' : '已结束'}
                            </p>
                          </div>
                          {h.report_status === 'ready' && (
                            <Button variant='ghost' size='sm' asChild>
                              <Link
                                to='/report'
                                search={{
                                  role: h.role_id === 'web' ? 'web' : 'cpp',
                                  iid: h.id,
                                }}
                              >
                                查看报告
                              </Link>
                            </Button>
                          )}
                        </div>
                      </div>
                    ))}
                    {!history.length && (
                      <p className='py-10 text-center text-sm text-muted-foreground'>
                        {loading
                          ? '加载中…'
                          : error
                            ? '记录暂不可用'
                            : '选择岗位，开始首次面试。'}
                      </p>
                    )}
                  </div>
                </CardContent>
              </Card>
            </div>
          </TabsContent>
        </Tabs>
      </Main>
    </>
  )
}
