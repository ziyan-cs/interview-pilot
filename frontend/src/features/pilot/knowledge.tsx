import { useMemo, useState } from 'react'
import { BookOpen, Search } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Separator } from '@/components/ui/separator'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Main } from '@/components/layout/main'
import { knowledge, type RoleId } from './demo-data'
import { PageHeading, PilotHeader } from './shared'

export function Knowledge() {
  const [role, setRole] = useState<RoleId>('cpp')
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState('raii')
  const items = useMemo(
    () =>
      knowledge.filter(
        (item) =>
          item.role === role &&
          `${item.title} ${item.summary} ${item.category}`
            .toLowerCase()
            .includes(query.trim().toLowerCase())
      ),
    [role, query]
  )
  const detail = items.find((item) => item.id === selected) ?? items[0]
  return (
    <>
      <PilotHeader section='知识库' />
      <Main>
        <PageHeading
          title='知识库'
          description='按目标岗位整理知识点，为下一次练习做好准备。'
        />
        <div className='flex flex-wrap items-center justify-between gap-3'>
          <Tabs
            value={role}
            onValueChange={(v) => {
              setRole(v as RoleId)
              setSelected(v === 'cpp' ? 'raii' : 'loop')
            }}
          >
            <TabsList>
              <TabsTrigger value='cpp'>C++ 后端</TabsTrigger>
              <TabsTrigger value='web'>Web 前端</TabsTrigger>
            </TabsList>
          </Tabs>
          <div className='relative w-full sm:w-64'>
            <Search className='absolute top-2.5 left-3 size-4 text-muted-foreground' />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder='搜索知识点…'
              aria-label='搜索知识点'
              className='ps-9'
            />
          </div>
        </div>
        <p className='mt-3 text-xs text-muted-foreground'>
          演示资料 · 不连接真实知识库
        </p>
        <div className='mt-4 grid gap-4 lg:grid-cols-7'>
          <Card className='lg:col-span-3'>
            <CardHeader>
              <CardTitle>知识点</CardTitle>
              <CardDescription>选择一项查看内容</CardDescription>
            </CardHeader>
            <CardContent className='space-y-2'>
              {items.length ? (
                items.map((item) => (
                  <button
                    type='button'
                    key={item.id}
                    onClick={() => setSelected(item.id)}
                    className={`w-full rounded-md p-3 text-start text-sm hover:bg-accent ${detail?.id === item.id ? 'bg-muted' : ''}`}
                  >
                    <div className='flex items-center justify-between gap-2'>
                      <span className='font-medium'>{item.title}</span>
                      <Badge variant='outline'>{item.category}</Badge>
                    </div>
                    <p className='mt-1 text-xs text-muted-foreground'>
                      {item.summary}
                    </p>
                  </button>
                ))
              ) : (
                <p className='p-3 text-sm text-muted-foreground'>
                  没有找到匹配的知识点。
                </p>
              )}
            </CardContent>
          </Card>
          <Card className='lg:col-span-4'>
            <CardHeader>
              <CardTitle className='flex items-center gap-2'>
                <BookOpen className='size-4' />
                {detail?.title ?? '知识详情'}
              </CardTitle>
              <CardDescription>
                {detail?.source ?? '调整搜索条件后重试'}
              </CardDescription>
            </CardHeader>
            <CardContent>
              {detail ? (
                <>
                  <p className='text-sm leading-7'>{detail.content}</p>
                  <Separator className='my-5' />
                  <p className='text-xs text-muted-foreground'>
                    资料为演示摘要，正式内容及来源以实际知识库为准。
                  </p>
                </>
              ) : (
                <Button
                  variant='outline'
                  size='sm'
                  onClick={() => setQuery('')}
                >
                  清除搜索
                </Button>
              )}
            </CardContent>
          </Card>
        </div>
      </Main>
    </>
  )
}
