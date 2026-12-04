import { useEffect, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { Bar, BarChart, ResponsiveContainer, XAxis, YAxis } from 'recharts'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Main } from '@/components/layout/main'
import { request } from './api'
import { roles, type RoleId } from './demo-data'
import { PilotHeader } from './shared'
import { allHistory, calendar, comparable } from './statistics'

export type GrowthPoint = {
  interview_id: string
  finished_at: string | null
  rubric_version: string
  overall_score: number
  complete: boolean
  comparison_key?: string | null
}
export type History = {
  id: string
  role_id: string
  status: string
  created_at: string
  report_status: string | null
  complete: boolean
  topic: string | null
  overall_score: number | null
  interviewer_id?: string | null
  interviewer_name?: string | null
}
// 结构和布局沿用上游 dashboard/index.tsx；仅替换业务入口、卡片内容与真实数据。
export function Dashboard() {
  const [role, setRole] = useState<RoleId>('cpp')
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
      request<{ points: GrowthPoint[] }>(`/growth?role_id=${role}`),
      allHistory(role),
    ])
      .then(([g, h]) => {
        if (live) {
          setPoints(g.points)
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
  const completeCount = history.filter((h) => h.complete).length
  const stats = [
    ['累计面试', `${history.length}`, '当前岗位全部会话'],
    [
      '完整面试完成率',
      history.length
        ? `${Math.round((completeCount / history.length) * 100)}%`
        : '—',
      '已答完全部主问题 / 全部会话',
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
        <div className='mb-2 flex items-center justify-between space-y-2'>
          <h1 className='text-2xl font-bold tracking-tight'>Dashboard</h1>
          <div className='flex items-center space-x-2'>
            <select
              aria-label='选择岗位'
              className='h-9 rounded-md border bg-background px-3 text-sm'
              value={role}
              onChange={(e) => setRole(e.target.value as RoleId)}
            >
              {roles.map((r) => (
                <option value={r.id} key={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
            <Button asChild>
              <Link to='/interview' search={{ role, new: true }}>
                New Interview
              </Link>
            </Button>
          </div>
        </div>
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
                  <CardTitle className='text-sm font-medium'>
                    {stats[0][0]}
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
                    <path d='M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6' />
                  </svg>
                </CardHeader>
                <CardContent>
                  <div className='text-2xl font-bold'>
                    {loading || error ? '—' : stats[0][1]}
                  </div>
                  <p className='text-xs text-muted-foreground'>{stats[0][2]}</p>
                </CardContent>
              </Card>
              <Card>
                <CardHeader className='flex flex-row items-center justify-between space-y-0 pb-2'>
                  <CardTitle className='text-sm font-medium'>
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
                  <p className='text-xs text-muted-foreground'>{stats[1][2]}</p>
                </CardContent>
              </Card>
              <Card>
                <CardHeader className='flex flex-row items-center justify-between space-y-0 pb-2'>
                  <CardTitle className='text-sm font-medium'>
                    {stats[2][0]}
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
                    <rect width='20' height='14' x='2' y='5' rx='2' />
                    <path d='M2 10h20' />
                  </svg>
                </CardHeader>
                <CardContent>
                  <div className='text-2xl font-bold'>
                    {loading || error ? '—' : stats[2][1]}
                  </div>
                  <p className='text-xs text-muted-foreground'>{stats[2][2]}</p>
                </CardContent>
              </Card>
              <Card>
                <CardHeader className='flex flex-row items-center justify-between space-y-0 pb-2'>
                  <CardTitle className='text-sm font-medium'>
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
                  <p className='text-xs text-muted-foreground'>{stats[3][2]}</p>
                </CardContent>
              </Card>
            </div>
            <div className='grid grid-cols-1 gap-4 lg:grid-cols-7'>
              <Card className='col-span-1 lg:col-span-4'>
                <CardHeader>
                  <CardTitle className='flex justify-between'>
                    Overview{' '}
                    <select
                      aria-label='趋势时间范围'
                      value={days}
                      onChange={(e) => setDays(Number(e.target.value))}
                      className='bg-background text-sm font-normal'
                    >
                      <option value={7}>最近 7 天</option>
                      <option value={14}>最近 14 天</option>
                      <option value={30}>最近 30 天</option>
                    </select>
                  </CardTitle>
                  <CardDescription>
                    同岗位、同专项、最近标准版本的完整面试；每日最近一份报告（UTC
                    日期）
                  </CardDescription>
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
                  <CardDescription>最近的面试记录</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className='space-y-8'>
                    {history.slice(0, 5).map((h) => (
                      <div key={h.id} className='flex items-center gap-4'>
                        <div className='flex size-9 items-center justify-center rounded-full border text-xs'>
                          {h.role_id === 'cpp' ? 'C++' : 'Web'}
                        </div>
                        <div className='flex flex-1 flex-wrap items-center justify-between'>
                          <div className='space-y-1'>
                            <p className='text-sm leading-none font-medium'>
                              {roles.find((r) => r.id === h.role_id)?.short}
                            </p>
                            <p className='text-sm text-muted-foreground'>
                              {h.created_at.slice(0, 10)} ·{' '}
                              {h.status === 'active' ? '进行中' : '已结束'}
                            </p>
                          </div>
                          {h.report_status === 'ready' && (
                            <Button variant='ghost' size='sm' asChild>
                              <Link to='/report' search={{ role, iid: h.id }}>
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
