import { useEffect, useState } from 'react'
import {
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Main } from '@/components/layout/main'
import { request } from './api'
import { type GrowthPoint } from './dashboard'
import { roles, type RoleId } from './demo-data'
import { GrowthTable } from './growth-table'
import { PilotHeader } from './shared'
import { comparable } from './statistics'

export function Growth() {
  const [role, setRole] = useState<RoleId>('cpp')
  const [days, setDays] = useState(0)
  const [points, setPoints] = useState<GrowthPoint[]>([])
  const [error, setError] = useState('')
  useEffect(() => {
    let live = true
    setPoints([])
    setError('')
    request<{ points: GrowthPoint[] }>(`/growth?role_id=${role}`)
      .then((x) => {
        if (live) setPoints(x.points)
      })
      .catch(() => {
        if (live) setError('无法加载成长记录。')
      })
    return () => {
      live = false
    }
  }, [role])
  const scoped = points.filter(
    (p) =>
      !days ||
      (p.finished_at &&
        Date.parse(
          /(?:Z|[+-]\d\d:\d\d)$/.test(p.finished_at)
            ? p.finished_at
            : `${p.finished_at}Z`
        ) >=
          Date.now() - days * 86400000)
  )
  const valid = comparable(scoped),
    latest = valid[valid.length - 1],
    previous = valid[valid.length - 2],
    highest = valid.length
      ? Math.max(...valid.map((p) => p.overall_score))
      : null
  return (
    <>
      <PilotHeader section='Growth' />
      <Main>
        <div className='flex flex-wrap items-center justify-between gap-4'>
          <div>
            <h1 className='text-2xl font-semibold'>Growth</h1>
            <p className='text-sm text-muted-foreground'>
              同岗位、同专项及评分版本的完整面试；单次评估仅作为基线。
            </p>
          </div>
          <div className='flex gap-2'>
            <select
              aria-label='岗位'
              className='rounded border bg-background p-2 text-sm'
              value={role}
              onChange={(e) => setRole(e.target.value as RoleId)}
            >
              {roles.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
            <select
              aria-label='时间范围'
              className='rounded border bg-background p-2 text-sm'
              value={days}
              onChange={(e) => setDays(Number(e.target.value))}
            >
              <option value={0}>全部时间</option>
              <option value={30}>最近 30 天</option>
              <option value={90}>最近 90 天</option>
            </select>
          </div>
        </div>
        {error && <p className='text-destructive'>{error}</p>}
        <div className='mt-6 grid gap-4 md:grid-cols-3'>
          {[
            ['最近有效评分', latest?.overall_score],
            ['历史最高分', highest],
            [
              '可比评分变化',
              latest && previous
                ? (latest.overall_score - previous.overall_score).toFixed(1)
                : null,
            ],
          ].map(([n, v]) => (
            <Card key={n}>
              <CardHeader>
                <CardTitle className='text-sm'>{n}</CardTitle>
              </CardHeader>
              <CardContent className='text-2xl font-semibold'>
                {v ?? '—'}
              </CardContent>
            </Card>
          ))}
        </div>
        <Card className='mt-4'>
          <CardHeader>
            <CardTitle>Overview</CardTitle>
          </CardHeader>
          <CardContent>
            {valid.length > 1 ? (
              <div className='h-64'>
                <ResponsiveContainer width='100%' height='100%'>
                  <LineChart data={valid}>
                    <XAxis
                      dataKey='finished_at'
                      tickFormatter={(v: string) => v.slice(5, 10)}
                      fontSize={12}
                    />
                    <YAxis domain={[0, 100]} fontSize={12} />
                    <Tooltip />
                    <Line dataKey='overall_score' stroke='var(--primary)' />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <p className='py-12 text-center text-sm text-muted-foreground'>
                {valid.length === 1
                  ? '仅有一次完整评估，暂无可比趋势。'
                  : '暂无可比评估。'}
              </p>
            )}
          </CardContent>
        </Card>
        <Card className='mt-4'>
          <CardHeader>
            <CardTitle>Reports</CardTitle>
          </CardHeader>
          <CardContent>
            <GrowthTable data={[...scoped].reverse()} role={role} />
          </CardContent>
        </Card>
      </Main>
    </>
  )
}
