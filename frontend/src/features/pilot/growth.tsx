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
import { Main } from '@/components/layout/main'
import { request } from './api'
import { type GrowthPoint } from './dashboard'
import { roles, type RoleId } from './demo-data'
import { PilotHeader } from './shared'

export function Growth() {
  const [role, setRole] = useState<RoleId>('cpp')
  const [points, setPoints] = useState<GrowthPoint[]>([])
  const [error, setError] = useState('')
  useEffect(() => {
    let live = true
    setPoints([])
    setError('')
    request<{ points: GrowthPoint[] }>(`/growth?role_id=${role}`)
      .then((data) => {
        if (live) setPoints(data.points)
      })
      .catch(() => {
        if (live) setError('无法加载成长记录，请检查后端服务。')
      })
    return () => {
      live = false
    }
  }, [role])
  return (
    <>
      <PilotHeader section='成长中心' />
      <Main>
        <div className='flex items-center justify-between gap-4'>
          <div>
            <h1 className='text-2xl font-semibold'>成长中心</h1>
            <p className='text-sm text-muted-foreground'>
              已生成报告的历史记录，不同评分标准版本不宜直接比较。
            </p>
          </div>
          <select
            aria-label='选择岗位'
            value={role}
            onChange={(e) => setRole(e.target.value as RoleId)}
            className='rounded-md border bg-background p-2 text-sm'
          >
            {roles.map((r) => (
              <option value={r.id} key={r.id}>
                {r.name}
              </option>
            ))}
          </select>
        </div>
        {error && <p className='mt-4 text-sm text-destructive'>{error}</p>}
        {points.length ? (
          <>
            <div className='mt-8 h-56'>
              <ResponsiveContainer width='100%' height='100%'>
                <LineChart data={points}>
                  <XAxis
                    dataKey='finished_at'
                    tickFormatter={(v: string) => v?.slice(5, 10) || ''}
                    fontSize={11}
                  />
                  <YAxis domain={[0, 100]} width={30} fontSize={11} />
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
            <div className='mt-5 divide-y border-t'>
              {[...points].reverse().map((p) => (
                <div
                  className='flex justify-between gap-4 py-3 text-sm'
                  key={p.interview_id}
                >
                  <div>
                    {p.finished_at?.slice(0, 10) || '日期未知'} ·{' '}
                    {p.overall_score} 分{' '}
                    <span className='text-muted-foreground'>
                      （标准 {p.rubric_version}）
                    </span>
                  </div>
                  <Link
                    className='text-primary underline'
                    to='/report'
                    search={{ role, iid: p.interview_id }}
                  >
                    查看报告
                  </Link>
                </div>
              ))}
            </div>
          </>
        ) : (
          <p className='py-16 text-center text-sm text-muted-foreground'>
            {error ? '数据不可用' : '暂无真实报告数据'}
          </p>
        )}
      </Main>
    </>
  )
}
