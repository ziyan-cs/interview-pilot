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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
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
  const dimensionNames: Record<string, string> = {
    technical_correctness: '技术正确性',
    depth: '回答深度',
    logic: '逻辑结构',
    relevance: '岗位相关性',
    expression: '文字表达',
  }
  const gapCounts = new Map<string, number>()
  for (const point of valid)
    for (const gap of new Set(point.knowledge_gaps || []))
      gapCounts.set(gap, (gapCounts.get(gap) || 0) + 1)
  const recurringGaps = [...gapCounts]
    .filter(([, count]) => count > 1)
    .sort((a, b) => b[1] - a[1])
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
            <Select
              value={role}
              onValueChange={(value) => setRole(value as RoleId)}
            >
              <SelectTrigger aria-label='岗位' className='w-44'>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {roles.map((r) => (
                  <SelectItem key={r.id} value={r.id}>
                    {r.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select
              value={String(days)}
              onValueChange={(value) => setDays(Number(value))}
            >
              <SelectTrigger aria-label='时间范围' className='w-36'>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value='0'>全部时间</SelectItem>
                <SelectItem value='30'>最近 30 天</SelectItem>
                <SelectItem value='90'>最近 90 天</SelectItem>
              </SelectContent>
            </Select>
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
            <CardTitle>能力维度</CardTitle>
          </CardHeader>
          <CardContent className='space-y-2'>
            {latest ? (
              Object.entries(dimensionNames).map(([key, label]) => (
                <p key={key}>
                  {label}：{latest.dimensions?.[key] ?? '—'} 分{' '}
                  {previous?.dimensions?.[key] != null &&
                  latest.dimensions?.[key] != null
                    ? `（较上次 ${(latest.dimensions[key] - previous.dimensions[key]).toFixed(0)} 分）`
                    : '（能力基线）'}
                </p>
              ))
            ) : (
              <p>暂无可比评估。</p>
            )}
          </CardContent>
        </Card>
        <Card className='mt-4'>
          <CardHeader>
            <CardTitle>持续出现的知识薄弱点</CardTitle>
          </CardHeader>
          <CardContent>
            {recurringGaps.length ? (
              recurringGaps.map(([gap, count]) => (
                <p key={gap}>
                  {gap} · {count} 次
                </p>
              ))
            ) : (
              <p>暂无重复出现的明确记录。</p>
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
