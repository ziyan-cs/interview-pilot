import { useEffect, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { Activity, ClipboardList, FileText, Target } from 'lucide-react'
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

export type GrowthPoint = {
  interview_id: string
  finished_at: string | null
  rubric_version: string
  overall_score: number
}
export type History = {
  id: string
  role_id: string
  status: string
  created_at: string
  report_status: string | null
}
// 结构和布局沿用上游 dashboard/index.tsx；仅替换业务入口、卡片内容与真实数据。
export function Dashboard() {
  const [role, setRole] = useState<RoleId>('cpp')
  const [points, setPoints] = useState<GrowthPoint[]>([])
  const [history, setHistory] = useState<History[]>([])
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  useEffect(() => {
    let live = true
    setLoading(true)
    setError('')
    setHistory([])
    setPoints([])
    Promise.all([
      request<{ points: GrowthPoint[] }>(`/growth?role_id=${role}`),
      request<History[]>(`/interviews?role_id=${role}&limit=100`),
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
  const icons = [ClipboardList, Activity, FileText, Target]
  const stats = [
    ['面试记录', `${history.length}`, '最多显示最近 100 场'],
    [
      '已完成',
      `${history.filter((h) => h.status === 'completed').length}`,
      '最近记录',
    ],
    ['评估报告', `${points.length}`, '当前岗位'],
    [
      '最近评分',
      points.length ? `${points[points.length - 1].overall_score}` : '—',
      '不同评分标准不宜直接比较',
    ],
  ]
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
              {stats.map(([name, value, detail], index) => (
                <Card key={name}>
                  <CardHeader className='flex flex-row items-center justify-between space-y-0 pb-2'>
                    <CardTitle className='text-sm font-medium'>
                      {name}
                    </CardTitle>
                    {(() => {
                      const Icon = icons[index]
                      return <Icon className='h-4 w-4 text-muted-foreground' />
                    })()}
                  </CardHeader>
                  <CardContent>
                    <div className='text-2xl font-bold'>
                      {loading || error ? '—' : value}
                    </div>
                    <p className='text-xs text-muted-foreground'>{detail}</p>
                  </CardContent>
                </Card>
              ))}
            </div>
            <div className='grid grid-cols-1 gap-4 lg:grid-cols-7'>
              <Card className='col-span-1 lg:col-span-4'>
                <CardHeader>
                  <CardTitle>Overview</CardTitle>
                </CardHeader>
                <CardContent className='ps-2'>
                  {points.length ? (
                    <ResponsiveContainer width='100%' height={350}>
                      <BarChart data={points}>
                        <XAxis
                          dataKey='finished_at'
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
                          dataKey='overall_score'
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
                          : '完成面试并生成报告后查看成长趋势。'}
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
