import { useEffect, useState } from 'react'
import { Link } from '@tanstack/react-router'
import {
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { Button } from '@/components/ui/button'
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
export function Dashboard() {
  const [role, setRole] = useState<RoleId>('cpp')
  const [points, setPoints] = useState<GrowthPoint[]>([])
  const [history, setHistory] = useState<History[]>([])
  const [error, setError] = useState('')
  useEffect(() => {
    let live = true
    setError('')
    setPoints([])
    setHistory([])
    Promise.all([
      request<{ points: GrowthPoint[] }>(`/growth?role_id=${role}`),
      request<History[]>(`/interviews?role_id=${role}&limit=5`),
    ])
      .then(([g, h]) => {
        if (live) {
          setPoints(g.points)
          setHistory(h)
        }
      })
      .catch(() => {
        if (live) setError('无法加载真实记录，请检查后端服务。')
      })
    return () => {
      live = false
    }
  }, [role])
  return (
    <>
      <PilotHeader section='总览' />
      <Main>
        <div className='flex flex-wrap items-end justify-between gap-4 border-b pb-5'>
          <div>
            <h1 className='text-2xl font-semibold'>总览</h1>
            <p className='mt-1 text-sm text-muted-foreground'>
              选择岗位，开始一次有针对性的练习。
            </p>
          </div>
          <div className='flex gap-2'>
            <select
              aria-label='选择岗位'
              value={role}
              onChange={(e) => setRole(e.target.value as RoleId)}
              className='rounded-md border bg-background px-3 text-sm'
            >
              {roles.map((r) => (
                <option value={r.id} key={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
            <Button asChild>
              <Link to='/interview' search={{ role }}>
                开始模拟面试
              </Link>
            </Button>
          </div>
        </div>
        {error && <p className='mt-4 text-sm text-destructive'>{error}</p>}
        {!error && (
          <div className='mt-5 flex flex-wrap gap-x-8 gap-y-2 border-b pb-4 text-sm'>
            <p>
              最近练习 <strong>{history.length}</strong> 场（最多显示 5 场）
            </p>
            <p>
              已生成报告 <strong>{points.length}</strong> 份
            </p>
          </div>
        )}
        <div className='mt-5 grid gap-6 lg:grid-cols-2'>
          <section>
            <h2 className='font-semibold'>近期趋势</h2>
            <p className='text-xs text-muted-foreground'>
              仅包含已生成报告的面试；不同评分标准不宜直接比较。
            </p>
            {points.length ? (
              <div className='mt-5 h-48'>
                <ResponsiveContainer width='100%' height='100%'>
                  <LineChart data={points}>
                    <XAxis
                      dataKey='finished_at'
                      tickFormatter={(v: string) => v?.slice(5, 10) || ''}
                      fontSize={11}
                    />
                    <YAxis domain={[0, 100]} width={28} fontSize={11} />
                    <Tooltip />
                    <Line
                      dataKey='overall_score'
                      name='综合评分'
                      stroke='var(--primary)'
                      strokeWidth={2}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <p className='py-14 text-center text-sm text-muted-foreground'>
                {error
                  ? '数据不可用'
                  : '完成面试并生成报告后，这里将显示成长趋势。'}
              </p>
            )}
          </section>
          <section>
            <h2 className='font-semibold'>最近面试</h2>
            <div className='mt-4 divide-y'>
              {history.length ? (
                history.map((item) => (
                  <div
                    className='flex items-center justify-between gap-2 py-3 text-sm'
                    key={item.id}
                  >
                    <div>
                      <p>
                        {item.created_at.slice(0, 10)} ·{' '}
                        {item.status === 'active' ? '进行中' : '已结束'}
                      </p>
                      <p className='text-xs text-muted-foreground'>
                        {item.report_status === 'ready'
                          ? '报告已生成'
                          : '报告尚未生成'}
                      </p>
                    </div>
                    {item.report_status && (
                      <Button variant='ghost' size='sm' asChild>
                        <Link to='/report' search={{ role, iid: item.id }}>
                          查看报告
                        </Link>
                      </Button>
                    )}
                  </div>
                ))
              ) : (
                <p className='py-10 text-center text-sm text-muted-foreground'>
                  {error ? '数据不可用' : '选择岗位开始首次模拟面试。'}
                </p>
              )}
            </div>
          </section>
        </div>
      </Main>
    </>
  )
}
