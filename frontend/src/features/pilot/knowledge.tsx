import { useEffect, useMemo, useState } from 'react'
import { useSearch } from '@tanstack/react-router'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Main } from '@/components/layout/main'
import { type Source, json, request } from './api'
import { roles, type RoleId } from './demo-data'
import { KnowledgeTable } from './knowledge-table'
import { PilotHeader } from './shared'

type FileItem = {
  path: string
  title: string
  digest: string
  size: number
  status?: string
}
type SearchItem = FileItem & { matches: { line: number; text: string }[] }
type Review = {
  id: number
  path: string
  digest: string
  line: number
  excerpt: string
  summary: string | null
  error: string | null
}
type IndexResult = {
  state: string
  root: string
  scanned: number
  changed: number
  failed: number
  failures: { path: string; error: string }[]
  error: string | null
}
type Tree = { folders: Record<string, Tree>; files: FileItem[] }
function FileTree({
  node,
  onOpen,
}: {
  node: Tree
  onOpen: (p: string) => void
}) {
  return (
    <div className='space-y-1 pl-3'>
      {Object.entries(node.folders)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([name, child]) => (
          <details key={name}>
            <summary className='cursor-pointer'>{name}</summary>
            <FileTree node={child} onOpen={onOpen} />
          </details>
        ))}
      {node.files.map((f) => (
        <button
          className='block w-full truncate rounded p-1 text-left hover:bg-accent'
          key={f.path}
          title={f.path}
          onClick={() => onOpen(f.path)}
        >
          {f.title}
        </button>
      ))}
    </div>
  )
}
function highlight(text: string, q: string) {
  const n = q.trim()
  if (!n) return text
  const i = text.toLowerCase().indexOf(n.toLowerCase())
  return i < 0 ? (
    text
  ) : (
    <>
      {text.slice(0, i)}
      <mark>{text.slice(i, i + n.length)}</mark>
      {text.slice(i + n.length)}
    </>
  )
}
export function Knowledge() {
  const params = useSearch({ from: '/_authenticated/knowledge/' })
  const [root, setRoot] = useState('')
  const [allowed, setAllowed] = useState('')
  const [files, setFiles] = useState<FileItem[]>([])
  const [review, setReview] = useState<Review[]>([])
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<SearchItem[]>([])
  const [selected, setSelected] = useState<{
    path: string
    content: string
    digest: string
  } | null>(null)
  const [index, setIndex] = useState<IndexResult | null>(null)
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [role, setRole] = useState<RoleId>('cpp')
  const [local, setLocal] = useState<Source[]>([])
  const [builtin, setBuiltin] = useState<Source[]>([])
  useEffect(() => {
    let live = true
    void request<Source[]>(`/knowledge/items?role_id=${role}`)
      .then((items) => {
        if (live) setBuiltin(items)
      })
      .catch(() => {
        if (live) setBuiltin([])
      })
    return () => {
      live = false
    }
  }, [role])
  async function refresh() {
    const [c, f, r] = await Promise.all([
      request<{ root: string; allowed_root: string }>('/workspace/config'),
      request<FileItem[]>('/workspace/files'),
      request<Review[]>('/workspace/review'),
    ])
    setRoot(c.root)
    setAllowed(c.allowed_root)
    setFiles(f)
    setReview(r)
  }
  useEffect(() => {
    void refresh().catch((e: unknown) =>
      setError(e instanceof Error ? e.message : '加载失败')
    )
    if (params.path) void open(params.path, params.line)
  }, [])
  async function open(path: string, line?: number) {
    setError('')
    try {
      setSelected(
        await request(`/workspace/file?path=${encodeURIComponent(path)}`)
      )
      if (line)
        setTimeout(() => {
          const el = document.getElementById(`line-${line}`)
          if (el) {
            const details = el.closest('details')
            if (details) details.open = true
            el.scrollIntoView({ block: 'center' })
          }
        }, 100)
    } catch (e) {
      setError(e instanceof Error ? e.message : '读取失败')
    }
  }
  async function saveRoot() {
    setBusy('设置目录')
    setError('')
    try {
      await request('/workspace/config', json({ path: root }))
      setSelected(null)
      setResults([])
      await refresh()
    } catch (e) {
      setError(e instanceof Error ? e.message : '设置失败')
    } finally {
      setBusy('')
    }
  }
  async function build() {
    setBusy('建立索引')
    setError('')
    try {
      await request('/workspace/index', { method: 'POST' })
      for (;;) {
        const status = await request<IndexResult>('/workspace/index/status')
        setIndex(status)
        if (status.state === 'done') {
          await refresh()
          break
        }
        if (status.state === 'failed')
          throw new Error(status.error || '索引失败')
        await new Promise((resolve) => setTimeout(resolve, 500))
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : '索引失败')
    } finally {
      setBusy('')
    }
  }
  async function find() {
    if (!query.trim()) return
    setBusy('搜索')
    setError('')
    try {
      const [a, b] = await Promise.all([
        request<SearchItem[]>(
          `/workspace/search?q=${encodeURIComponent(query)}`
        ),
        request<Source[]>(
          `/knowledge/search?role_id=${role}&q=${encodeURIComponent(query)}&limit=10`
        ),
      ])
      setResults(a)
      setLocal(b)
    } catch (e) {
      setError(e instanceof Error ? e.message : '搜索失败')
    } finally {
      setBusy('')
    }
  }
  async function select(line: number, excerpt: string) {
    if (!selected) return
    setError('')
    try {
      await request(
        '/workspace/review',
        json({ path: selected.path, line, excerpt })
      )
      await refresh()
      setNotice('已加入待审核资料。')
    } catch (e) {
      setError(e instanceof Error ? e.message : '保存失败')
    }
  }
  async function digest(item: Review) {
    if (
      !window.confirm(
        `将向 DeepSeek 发送以下文件的所选片段（${item.excerpt.length} 字），可能产生费用。\n\n文件：${item.path}\n行号：${item.line}\n\n${item.excerpt}\n\n确认发送？`
      )
    )
      return
    setBusy('整理知识')
    setError('')
    setNotice('')
    try {
      const r = await request<{
        cached: boolean
        result: { summary: string; points: string[]; roles: string[] }
      }>(
        '/workspace/digest',
        json({ id: item.id, digest: item.digest, confirm: true })
      )
      setNotice(r.cached ? '已使用缓存结果。' : '模型整理完成，结果待审核。')
      await refresh()
    } catch (e) {
      await refresh().catch(() => {})
      setError(e instanceof Error ? e.message : '模型整理失败')
    } finally {
      setBusy('')
    }
  }
  const tree = useMemo(() => {
    const root: Tree = { folders: {}, files: [] }
    for (const f of files) {
      const parts = f.path.split('/')
      parts.pop()
      let n = root
      for (const part of parts)
        n = n.folders[part] ||= { folders: {}, files: [] }
      n.files.push(f)
    }
    return root
  }, [files])
  const paragraphs = useMemo(() => {
    if (!selected) return []
    const lines = selected.content.split('\n')
    const out: { line: number; text: string }[] = []
    let start = 0,
      part: string[] = []
    for (let i = 0; i <= lines.length; i++) {
      if (i === lines.length || !lines[i].trim()) {
        if (part.length) out.push({ line: start + 1, text: part.join('\n') })
        part = []
      } else {
        if (!part.length) start = i
        part.push(lines[i])
      }
    }
    return out
  }, [selected])
  return (
    <>
      <PilotHeader section='Knowledge' />
      <Main className='flex flex-1 flex-col gap-4 sm:gap-6'>
        <div className='flex flex-wrap items-center justify-between gap-3'>
          <div>
            <h1 className='text-2xl font-semibold'>Knowledge</h1>
            <p className='text-sm text-muted-foreground'>
              只读浏览 Markdown 与项目岗位知识。
            </p>
          </div>
          <Button onClick={() => void build()} disabled={!!busy}>
            Build Index / 建立索引
          </Button>
        </div>
        <Tabs defaultValue='explorer'>
          <TabsList>
            <TabsTrigger value='sources'>Sources</TabsTrigger>
            <TabsTrigger value='explorer'>Explorer</TabsTrigger>
            <TabsTrigger value='retrieval'>Retrieval</TabsTrigger>
          </TabsList>
          <TabsContent value='sources' className='space-y-4'>
            <p className='text-sm'>内置岗位知识 · 随项目提供</p>
            <p className='text-sm'>
              Markdown 知识目录 · {files.length} 个索引文件
            </p>
            <Dialog>
              <DialogTrigger asChild>
                <Button variant='outline'>管理知识来源</Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>知识来源</DialogTitle>
                  <DialogDescription>
                    目录必须位于允许范围，内容只读。
                  </DialogDescription>
                </DialogHeader>
                <div className='mt-4 flex gap-2'>
                  <Input
                    aria-label='知识库目录'
                    value={root}
                    onChange={(e) => setRoot(e.target.value)}
                  />
                  <Button
                    variant='outline'
                    disabled={!!busy}
                    onClick={() => void saveRoot()}
                  >
                    设置目录
                  </Button>
                </div>
                <p className='mt-1 text-xs text-muted-foreground'>
                  额外允许范围：{allowed || '加载中'}；其他目录需设置
                  KNOWLEDGE_ALLOWED_ROOT 并重启后端。
                </p>
              </DialogContent>
            </Dialog>
          </TabsContent>
          <TabsContent value='explorer'>
            <form
              className='mt-4 flex gap-2'
              onSubmit={(e) => {
                e.preventDefault()
                void find()
              }}
            >
              <Input
                aria-label='搜索文件与内容'
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder='搜索文件名与全文'
              />
              <Select
                value={role}
                onValueChange={(value) => setRole(value as RoleId)}
              >
                <SelectTrigger aria-label='岗位' className='w-36'>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {roles.map((r) => (
                    <SelectItem key={r.id} value={r.id}>
                      {r.short}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button disabled={!!busy || !query.trim()}>搜索</Button>
            </form>
            {busy && <p className='mt-2 text-sm'>{busy}中…</p>}
            {error && (
              <p role='alert' className='mt-2 text-sm text-destructive'>
                {error}
              </p>
            )}
            {notice && (
              <p role='status' className='mt-2 text-sm'>
                {notice}
              </p>
            )}
            {index && (
              <details className='mt-3 text-sm'>
                <summary>
                  索引
                  {index.state === 'running'
                    ? '进行中'
                    : index.state === 'done'
                      ? '完成'
                      : '失败'}
                  ：扫描 {index.scanned}，更新 {index.changed}，失败{' '}
                  {index.failed}
                </summary>
                <p>范围：{index.root}</p>
                {index.failures.map((f) => (
                  <p key={f.path}>
                    {f.path}：{f.error}
                  </p>
                ))}
              </details>
            )}
            <details className='mt-4'>
              <summary>内置岗位知识（{builtin.length}）</summary>
              {builtin.map((item) => (
                <details key={item.id} className='mt-2 text-sm'>
                  <summary>{item.title}</summary>
                  <p className='whitespace-pre-wrap'>{item.content}</p>
                  <p className='text-muted-foreground'>{item.source}</p>
                </details>
              ))}
            </details>
            <KnowledgeTable data={files} onOpen={(path) => void open(path)} />
            <div className='mt-5 grid gap-4 lg:grid-cols-[16rem_minmax(0,1fr)]'>
              <aside className='max-h-[70vh] overflow-auto rounded border p-3 text-sm'>
                <p className='mb-2 font-medium'>Files · {files.length}</p>
                <FileTree node={tree} onOpen={(p) => void open(p)} />
                {!files.length && (
                  <p className='text-muted-foreground'>
                    暂无 Markdown 文件，请先建立索引。
                  </p>
                )}
              </aside>
              <section className='min-w-0 space-y-5'>
                {results.length > 0 && (
                  <div className='rounded border p-3'>
                    <h2 className='font-semibold'>搜索结果</h2>
                    {results.map((r) => (
                      <div className='mt-2 text-sm' key={r.path}>
                        <button
                          className='font-medium underline'
                          onClick={() => void open(r.path)}
                        >
                          {highlight(r.path, query)}
                        </button>
                        {r.matches.map((m) => (
                          <button
                            className='block text-left text-muted-foreground'
                            key={m.line}
                            onClick={() => void open(r.path, m.line)}
                          >
                            第 {m.line} 行：{highlight(m.text, query)}
                          </button>
                        ))}
                      </div>
                    ))}
                  </div>
                )}
                {local.length > 0 && (
                  <details>
                    <summary>项目岗位知识（{local.length}）</summary>
                    {local.map((s) => (
                      <p className='mt-2 text-sm' key={s.id}>
                        {s.title} · {s.source}
                      </p>
                    ))}
                  </details>
                )}
                {selected && (
                  <div className='rounded border p-4'>
                    <div className='flex justify-between gap-2'>
                      <h2 className='font-semibold break-all'>
                        {selected.path}
                      </h2>
                      <a
                        className='shrink-0 text-sm underline'
                        href={`/knowledge?path=${encodeURIComponent(selected.path)}`}
                        target='_blank'
                        rel='noreferrer'
                      >
                        新标签页打开
                      </a>
                    </div>
                    <div className='mt-4 max-w-3xl space-y-2 text-sm leading-7 [&_a]:underline [&_h1]:text-xl [&_h2]:text-lg [&_li]:ml-5 [&_ul]:list-disc'>
                      <ReactMarkdown remarkPlugins={[remarkGfm]}>
                        {selected.content}
                      </ReactMarkdown>
                    </div>
                    <details className='mt-5 border-t pt-3'>
                      <summary>选择原文段落并查看位置</summary>
                      {paragraphs.map((p) => (
                        <div
                          key={p.line}
                          className='mt-3 rounded border p-2 text-sm'
                        >
                          <p className='whitespace-pre-wrap'>
                            {p.text.split('\n').map((line, i) => (
                              <span
                                className='block'
                                id={`line-${p.line + i}`}
                                key={i}
                              >
                                {highlight(line, query)}
                              </span>
                            ))}
                          </p>
                          <Button
                            size='sm'
                            variant='ghost'
                            onClick={() => void select(p.line, p.text)}
                          >
                            加入待审核 · 第 {p.line} 行
                          </Button>
                        </div>
                      ))}
                    </details>
                  </div>
                )}
                <div className='rounded border p-4'>
                  <h2 className='font-semibold'>待审核资料</h2>
                  <p className='text-xs text-muted-foreground'>
                    模型只接收明确确认的单个片段，可能产生费用。
                  </p>
                  {review.map((r) => (
                    <details className='mt-3 text-sm' key={r.id}>
                      <summary>
                        {r.path} · 第 {r.line} 行 {r.summary ? '· 已整理' : ''}
                      </summary>
                      <p className='whitespace-pre-wrap'>{r.excerpt}</p>
                      {r.error && (
                        <p className='text-destructive'>上次失败：{r.error}</p>
                      )}
                      {r.summary && (
                        <pre className='overflow-auto whitespace-pre-wrap'>
                          {JSON.stringify(JSON.parse(r.summary), null, 2)}
                        </pre>
                      )}
                      <Button
                        size='sm'
                        variant='outline'
                        disabled={!!busy}
                        onClick={() => void digest(r)}
                      >
                        {r.summary ? '查看缓存结果' : '整理此片段'}
                      </Button>
                    </details>
                  ))}
                  {!review.length && (
                    <p className='mt-2 text-sm text-muted-foreground'>
                      选择原文段落加入。
                    </p>
                  )}
                </div>
              </section>
            </div>
          </TabsContent>
          <TabsContent value='retrieval' className='space-y-3'>
            {error && (
              <p role='alert' className='text-destructive'>
                {error}
              </p>
            )}
            <form
              className='flex gap-2'
              onSubmit={(event) => {
                event.preventDefault()
                void find()
              }}
            >
              <Input
                aria-label='检索测试'
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder='输入检索词'
              />
              <Select
                value={role}
                onValueChange={(value) => setRole(value as RoleId)}
              >
                <SelectTrigger aria-label='检索岗位' className='w-36'>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {roles.map((r) => (
                    <SelectItem key={r.id} value={r.id}>
                      {r.short}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button disabled={!!busy || !query.trim()}>检索</Button>
            </form>
            {local.map((item) => (
              <div key={item.id} className='rounded border p-3 text-sm'>
                <p className='font-medium'>{item.title}</p>
                <p className='whitespace-pre-wrap'>{item.content}</p>
                <p className='text-muted-foreground'>{item.source}</p>
              </div>
            ))}
            {!local.length && (
              <p className='text-sm text-muted-foreground'>暂无检索结果。</p>
            )}
          </TabsContent>
        </Tabs>
      </Main>
    </>
  )
}
