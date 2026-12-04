import { useEffect, useMemo, useState } from 'react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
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
import { Textarea } from '@/components/ui/textarea'
import { Main } from '@/components/layout/main'
import { request } from './api'
import { PilotHeader } from './shared'

type Q = {
  id: string
  role_id: string
  category: string
  content: string
  points: string
  difficulty: string
  evaluation: string
  reference: string
  source: string
  review_status: string
  active: boolean
}
const categories: Record<string, string> = {
  technical: '技术基础',
  project: '项目深挖',
  scenario: '场景分析',
  behavioral: '行为面试',
}
const empty = (): Q => ({
  id: '',
  role_id: 'cpp',
  category: 'technical',
  content: '',
  points: '',
  difficulty: '基础',
  evaluation: '',
  reference: '',
  source: '',
  review_status: '人工录入',
  active: true,
})
export function Questions() {
  const [rows, setRows] = useState<Q[]>([])
  const [error, setError] = useState('')
  const [query, setQuery] = useState('')
  const [role, setRole] = useState('all')
  const [category, setCategory] = useState('all')
  const [edit, setEdit] = useState<Q | null>(null)
  const [busy, setBusy] = useState(false)
  async function refresh() {
    try {
      setRows(await request<Q[]>('/questions'))
    } catch (e) {
      setError(e instanceof Error ? e.message : '加载失败')
    }
  }
  useEffect(() => {
    void refresh()
  }, [])
  const filtered = useMemo(
    () =>
      rows.filter(
        (q) =>
          (role === 'all' || q.role_id === role) &&
          (category === 'all' || q.category === category) &&
          `${q.content} ${q.points} ${q.reference} ${q.source}`
            .toLowerCase()
            .includes(query.toLowerCase())
      ),
    [rows, role, category, query]
  )
  async function save(q: Q) {
    setBusy(true)
    setError('')
    try {
      const { id, ...data } = q
      await request(
        id ? `/questions/${encodeURIComponent(id)}` : '/questions',
        {
          method: id ? 'PUT' : 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(data),
        }
      )
      setEdit(null)
      await refresh()
    } catch (e) {
      setError(e instanceof Error ? e.message : '保存失败')
    } finally {
      setBusy(false)
    }
  }
  const set = (key: keyof Q, value: string) =>
    setEdit((old) => (old ? { ...old, [key]: value } : old))
  return (
    <>
      <PilotHeader section='' />
      <Main>
        <div className='flex items-center justify-between'>
          <h1 className='text-2xl font-bold'>岗位与题库</h1>
          <Button onClick={() => setEdit(empty())}>新增题目</Button>
        </div>
        <p className='mt-2 text-sm text-muted-foreground'>
          管理内容仅供本机题库维护；新建面试会保存题目快照。
        </p>
        <div className='my-4 flex flex-wrap gap-2'>
          <Input
            className='max-w-xs'
            placeholder='搜索题干或标签'
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <Select value={role} onValueChange={setRole}>
            <SelectTrigger aria-label='岗位筛选' className='w-40'>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value='all'>全部岗位</SelectItem>
              <SelectItem value='cpp'>C++ 后端</SelectItem>
              <SelectItem value='web'>Web 前端</SelectItem>
            </SelectContent>
          </Select>
          <Select value={category} onValueChange={setCategory}>
            <SelectTrigger aria-label='题型筛选' className='w-40'>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value='all'>全部题型</SelectItem>
              {Object.entries(categories).map(([k, v]) => (
                <SelectItem key={k} value={k}>
                  {v}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        {error && (
          <p role='alert' className='text-destructive'>
            {error}
          </p>
        )}
        <div className='overflow-hidden rounded-md border'>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>题干</TableHead>
                <TableHead>岗位</TableHead>
                <TableHead>题型</TableHead>
                <TableHead>难度</TableHead>
                <TableHead>状态</TableHead>
                <TableHead>操作</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((q) => (
                <TableRow key={q.id}>
                  <TableCell>{q.content}</TableCell>
                  <TableCell>
                    {q.role_id === 'cpp' ? 'C++ 后端' : 'Web 前端'}
                  </TableCell>
                  <TableCell>{categories[q.category]}</TableCell>
                  <TableCell>{q.difficulty}</TableCell>
                  <TableCell>{q.active ? '启用' : '停用'}</TableCell>
                  <TableCell>
                    <Button
                      variant='ghost'
                      size='sm'
                      onClick={() => setEdit(q)}
                    >
                      编辑
                    </Button>
                    <Button
                      variant='ghost'
                      size='sm'
                      disabled={busy}
                      onClick={() => void save({ ...q, active: !q.active })}
                    >
                      {q.active ? '停用' : '启用'}
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
        <Dialog
          open={!!edit}
          onOpenChange={(open) => {
            if (!open) setEdit(null)
          }}
        >
          <DialogContent className='max-h-[90vh] overflow-y-auto'>
            <DialogHeader>
              <DialogTitle>{edit?.id ? '编辑题目' : '新增题目'}</DialogTitle>
            </DialogHeader>
            {edit && (
              <div className='space-y-3'>
                <label className='grid gap-1 text-sm'>
                  岗位
                  <Select
                    value={edit.role_id}
                    onValueChange={(v) => set('role_id', v)}
                  >
                    <SelectTrigger aria-label='岗位'>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value='cpp'>C++ 后端</SelectItem>
                      <SelectItem value='web'>Web 前端</SelectItem>
                    </SelectContent>
                  </Select>
                </label>
                <label className='grid gap-1 text-sm'>
                  题型
                  <Select
                    value={edit.category}
                    onValueChange={(v) => set('category', v)}
                  >
                    <SelectTrigger aria-label='题型'>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {Object.entries(categories).map(([k, v]) => (
                        <SelectItem key={k} value={k}>
                          {v}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </label>
                {(
                  [
                    ['content', '题干'],
                    ['points', '知识标签'],
                    ['difficulty', '难度'],
                    ['evaluation', '评分依据'],
                    ['reference', '参考考点'],
                    ['source', '来源'],
                  ] as const
                ).map(([key, label]) => (
                  <label className='grid gap-1 text-sm' key={key}>
                    {label}
                    <Textarea
                      aria-label={label}
                      value={edit[key]}
                      onChange={(e) => set(key, e.target.value)}
                    />
                  </label>
                ))}
                <Button
                  disabled={
                    busy ||
                    !edit.content.trim() ||
                    !edit.points.trim() ||
                    !edit.evaluation.trim() ||
                    !edit.difficulty.trim()
                  }
                  onClick={() => void save(edit)}
                >
                  保存题目
                </Button>
              </div>
            )}
          </DialogContent>
        </Dialog>
      </Main>
    </>
  )
}
