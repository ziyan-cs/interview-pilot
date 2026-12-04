import { useState } from 'react'
import { Bar, BarChart, ResponsiveContainer, XAxis, YAxis } from 'recharts'
import { Badge } from '@/components/ui/badge'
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Main } from '@/components/layout/main'
import { records, roles, type RoleId } from './demo-data'
import { PageHeading, PilotHeader } from './shared'

export function Growth() {
  const [role, setRole] = useState<RoleId>('cpp')
  const filtered = records.filter((item) => item.role === role)
  const chart = [...filtered]
    .reverse()
    .map((item) => ({ name: item.date, score: item.score }))
  return (
    <>
      <PilotHeader section='成长中心' />
      <Main>
        <PageHeading
          title='成长中心'
          description='回顾练习过程，观察同一岗位的变化。'
        />
        <div className='mb-4 flex flex-wrap items-center justify-between gap-3'>
          <div>
            <p className='text-sm font-medium'>岗位筛选</p>
            <p className='text-xs text-muted-foreground'>
              不同评分标准版本不直接比较
            </p>
          </div>
          <Select value={role} onValueChange={(v) => setRole(v as RoleId)}>
            <SelectTrigger className='w-56' aria-label='筛选岗位'>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {roles.map((item) => (
                <SelectItem key={item.id} value={item.id}>
                  {item.short}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <Card>
          <CardHeader>
            <CardTitle>成长趋势</CardTitle>
            <CardDescription>演示数据 · 评分标准 2.0</CardDescription>
          </CardHeader>
          <CardContent className='ps-2'>
            <ResponsiveContainer width='100%' height={300}>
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
        <Card className='mt-4'>
          <CardHeader>
            <CardTitle>练习记录</CardTitle>
            <CardDescription>最近的模拟面试 · 演示数据</CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>练习编号</TableHead>
                  <TableHead>日期</TableHead>
                  <TableHead>重点</TableHead>
                  <TableHead>时长</TableHead>
                  <TableHead className='text-right'>评分</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell className='font-medium'>{item.id}</TableCell>
                    <TableCell>{item.date}</TableCell>
                    <TableCell>{item.focus}</TableCell>
                    <TableCell>{item.duration}</TableCell>
                    <TableCell className='text-right'>
                      <Badge variant='secondary'>{item.score} 分</Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </Main>
    </>
  )
}
