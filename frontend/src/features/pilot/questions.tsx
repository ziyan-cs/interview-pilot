import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { Main } from '@/components/layout/main'
import { request } from './api'
import { QuestionsTable } from './questions-table'
import { PageTitle, PilotHeader } from './shared'

export type QuestionRow = {
  id: string
  role_id: string
  category: string
  content: string
  points: string
  difficulty: string
  evaluation: string
  reference: string
  source: string
  title?: string
  followups?: string[]
  knowledge_ids?: string[]
  interviewer_ids?: string[]
  review_status: string
  active: boolean
}
export const categories: Record<string, string> = {
  technical: '技术基础',
  project: '项目深挖',
  scenario: '场景分析',
  behavioral: '行为面试',
}
const empty = (): QuestionRow => ({
  id: '',
  role_id: 'cpp',
  category: 'technical',
  content: '',
  points: '',
  difficulty: '基础',
  evaluation: '',
  reference: '',
  source: '',
  title: '',
  followups: [],
  knowledge_ids: [],
  interviewer_ids: [],
  review_status: '人工录入',
  active: true,
})
export function Questions() {
  const [rows, setRows] = useState<QuestionRow[]>([])
  const [error, setError] = useState('')
  const [documents, setDocuments] = useState<string[]>([])
  const [preview, setPreview] = useState<
    | {
        id: string | null
        content: string | null
        conflict: boolean
        error: string | null
      }[]
    | null
  >(null)
  const [edit, setEdit] = useState<QuestionRow | null>(null)
  const [busy, setBusy] = useState(false)
  async function refresh() {
    try {
      setRows(await request<QuestionRow[]>('/questions'))
    } catch (e) {
      setError(e instanceof Error ? e.message : '加载失败')
    }
  }
  useEffect(() => {
    void refresh()
  }, [])
  async function save(q: QuestionRow) {
    setBusy(true)
    setError('')
    try {
      const { id, ...data } = q
      for (const field of [
        'followups',
        'knowledge_ids',
        'interviewer_ids',
      ] as const)
        data[field] = (data[field] || []).map((x) => x.trim()).filter(Boolean)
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
  async function previewFiles(files: FileList | null) {
    if (!files?.length) return
    setError('')
    setBusy(true)
    try {
      const input = await Promise.all(Array.from(files).map((f) => f.text()))
      const result = await request<typeof preview>(
        '/questions/import/preview',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ documents: input }),
        }
      )
      setDocuments(input)
      setPreview(result)
    } catch (e) {
      setError(e instanceof Error ? e.message : '预览失败')
    } finally {
      setBusy(false)
    }
  }
  async function importFiles() {
    setBusy(true)
    setError('')
    try {
      await request('/questions/import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ documents, confirm: true }),
      })
      setPreview(null)
      setDocuments([])
      await refresh()
    } catch (e) {
      setError(e instanceof Error ? e.message : '导入失败')
    } finally {
      setBusy(false)
    }
  }
  const set = (key: keyof QuestionRow, value: string) =>
    setEdit((old) => (old ? { ...old, [key]: value } : old))
  return (
    <>
      <PilotHeader section='' />
      <Main>
        <div className='flex items-start justify-between gap-4'>
          <PageTitle>Question Bank</PageTitle>
          <div className='flex gap-2'>
            <label className='inline-flex h-9 cursor-pointer items-center rounded-md border px-3 text-sm'>
              导入 Markdown
              <input
                className='sr-only'
                type='file'
                accept='.md,text/markdown'
                multiple
                onChange={(e) => {
                  void previewFiles(e.target.files)
                  e.target.value = ''
                }}
              />
            </label>
            <Button onClick={() => setEdit(empty())}>新增题目</Button>
          </div>
        </div>
        {error && (
          <p role='alert' className='text-destructive'>
            {error}
          </p>
        )}
        <div className='mt-4'>
          <QuestionsTable
            data={rows}
            onEdit={setEdit}
            onToggle={(q) => void save({ ...q, active: !q.active })}
            busy={busy}
          />
        </div>
        <Dialog
          open={preview !== null}
          onOpenChange={(open) => {
            if (!open) setPreview(null)
          }}
        >
          <DialogContent className='max-h-[85vh] overflow-y-auto'>
            <DialogHeader>
              <DialogTitle>导入预览</DialogTitle>
            </DialogHeader>
            <div className='space-y-2'>
              {preview?.map((item, index) => (
                <div key={index} className='rounded border p-2 text-sm'>
                  <p>
                    {item.id || '无效文件'} ·{' '}
                    {item.error ||
                      (item.conflict ? 'ID 冲突，不会覆盖' : '可导入')}
                  </p>
                  {item.content && <p>{item.content}</p>}
                </div>
              ))}
            </div>
            <Button
              disabled={
                busy ||
                !preview?.length ||
                preview.some((item) => !!item.error || item.conflict)
              }
              onClick={() => void importFiles()}
            >
              确认导入
            </Button>
          </DialogContent>
        </Dialog>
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
                    ['title', '标题'],
                    ['content', '正文'],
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
                {edit.id && <p className='text-sm'>题目 ID：{edit.id}</p>}
                {(
                  [
                    ['followups', '参考追问'],
                    ['knowledge_ids', '知识关联 ID'],
                    ['interviewer_ids', '适用面试官 ID'],
                  ] as const
                ).map(([field, label]) => (
                  <label className='grid gap-1 text-sm' key={field}>
                    {label}（每行一项；面试官留空表示不限）
                    <Textarea
                      aria-label={label}
                      value={(edit[field] || []).join('\n')}
                      onChange={(event) =>
                        setEdit({
                          ...edit,
                          [field]: event.target.value.split('\n'),
                        })
                      }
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
