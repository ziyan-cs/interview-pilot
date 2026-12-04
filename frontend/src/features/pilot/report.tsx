import { Link, useSearch } from '@tanstack/react-router'
import { CheckCircle2, Lightbulb, MessageSquareText } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Separator } from '@/components/ui/separator'
import { Main } from '@/components/layout/main'
import { dimensions, examples, questions, reportDemo, roles } from './demo-data'
import { PageHeading, PilotHeader } from './shared'

export function Report() {
  const { role } = useSearch({ from: '/_authenticated/report/' })
  const report = reportDemo[role]
  const roleName = roles.find((item) => item.id === role)!.name
  return (
    <>
      <PilotHeader section='评估报告' />
      <Main>
        <PageHeading
          title='评估报告'
          description={`${roleName} · 12月03日 · 本报告内容仅供界面演示`}
        />
        <div className='grid gap-4 sm:grid-cols-2 lg:grid-cols-4'>
          {[
            {
              title: '综合评分',
              value: `${report.score} 分`,
              detail: '基于五个文字维度',
            },
            {
              title: '面试时长',
              value: report.duration,
              detail: '模拟练习',
            },
            {
              title: '题目覆盖',
              value: report.coverage,
              detail: '四类主问题',
            },
            {
              title: '评估标准',
              value: report.rubric,
              detail: '示例标准版本',
            },
          ].map((item) => (
            <Card key={item.title}>
              <CardHeader className='pb-2'>
                <CardTitle className='text-sm font-medium'>
                  {item.title}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className='text-2xl font-bold'>{item.value}</div>
                <p className='text-xs text-muted-foreground'>{item.detail}</p>
              </CardContent>
            </Card>
          ))}
        </div>
        <div className='mt-4 grid gap-4 lg:grid-cols-7'>
          <Card className='lg:col-span-4'>
            <CardHeader>
              <CardTitle>维度评分</CardTitle>
              <CardDescription>根据文字回答生成的示例评分</CardDescription>
            </CardHeader>
            <CardContent className='space-y-5'>
              {dimensions[role].map((item) => (
                <div key={item.name}>
                  <div className='mb-2 flex items-center justify-between text-sm'>
                    <span>{item.name}</span>
                    <span className='font-medium'>{item.value} 分</span>
                  </div>
                  <div className='h-2 overflow-hidden rounded-full bg-muted'>
                    <div
                      className='h-full bg-primary'
                      style={{ width: `${item.value}%` }}
                    />
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
          <Card className='lg:col-span-3'>
            <CardHeader>
              <CardTitle>回答证据</CardTitle>
              <CardDescription>每项评价应关联实际回答</CardDescription>
            </CardHeader>
            <CardContent className='space-y-4'>
              <div className='flex items-center gap-2 text-sm font-medium'>
                <MessageSquareText className='size-4' />
                技术基础 · {role === 'cpp' ? '资源管理' : '事件循环'}
              </div>
              <p className='text-sm text-muted-foreground'>{questions[role]}</p>
              <div className='rounded-md bg-muted p-4 text-sm leading-relaxed'>
                “{examples[role]}”
              </div>
              <p className='text-xs text-muted-foreground'>
                以上为演示文本，并非真实面试证据。
              </p>
            </CardContent>
          </Card>
        </div>
        <div className='mt-4 grid gap-4 md:grid-cols-2'>
          <Card>
            <CardHeader>
              <CardTitle className='flex items-center gap-2'>
                <CheckCircle2 className='size-4' />
                亮点与不足
              </CardTitle>
              <CardDescription>
                将回答中的具体表现转化为下一步练习
              </CardDescription>
            </CardHeader>
            <CardContent className='space-y-3 text-sm'>
              <p>亮点：{report.highlight}</p>
              <p className='text-muted-foreground'>待加强：{report.gap}</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle className='flex items-center gap-2'>
                <Lightbulb className='size-4' />
                提升建议
              </CardTitle>
              <CardDescription>适合下一次练习的方向</CardDescription>
            </CardHeader>
            <CardContent className='space-y-3 text-sm'>
              {report.improvements.map((item) => (
                <p key={item}>{item}</p>
              ))}
              <Button variant='outline' size='sm' asChild>
                <Link to='/knowledge'>查看相关知识</Link>
              </Button>
            </CardContent>
          </Card>
        </div>
        <Card className='mt-4'>
          <CardHeader>
            <CardTitle>语音观察</CardTitle>
            <CardDescription>
              声学统计仅供练习参考，不代表招聘结论
            </CardDescription>
          </CardHeader>
          <CardContent className='flex flex-wrap items-center gap-4 text-sm'>
            <span>录音时长：示例 {report.audioDuration}</span>
            <Separator orientation='vertical' className='h-4' />
            <span>
              清晰度 <Badge variant='outline'>不可评估</Badge>
            </span>
            <span>
              情绪 <Badge variant='outline'>不可评估</Badge>
            </span>
            <span>
              自信度 <Badge variant='outline'>不可评估</Badge>
            </span>
          </CardContent>
        </Card>
      </Main>
    </>
  )
}
