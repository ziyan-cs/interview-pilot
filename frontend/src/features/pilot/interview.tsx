import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Link, useNavigate, useSearch } from '@tanstack/react-router'
import { ArrowUp, Copy, Mic, Square, X } from 'lucide-react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { Main } from '@/components/layout/main'
import {
  type Answer,
  type Report,
  type Session,
  type Transcript,
  json,
  request,
} from './api'
import { toWav } from './audio'
import { type History } from './dashboard'
import { roles, type RoleId } from './demo-data'
import { PilotHeader } from './shared'

type Pending = { iid: string; body: Answer }
type Work = {
  draft: string
  question: string | null
  transcriptionId?: string
  pending: Pending | null
}
const lastKey = 'pilot-interview-id'
const workKey = (id: string) => `pilot-work-v1:${id}`
const emptyWork = (): Work => ({ draft: '', question: null, pending: null })
const errorMessage = (e: unknown) =>
  e instanceof Error ? e.message : '操作失败，请重试。'
function loadWork(id: string): Work {
  try {
    const stored = sessionStorage.getItem(workKey(id))
    if (stored) return JSON.parse(stored) as Work
    const oldId = sessionStorage.getItem(lastKey)
    const oldPending: Pending | null = JSON.parse(
      sessionStorage.getItem('pilot-pending-answer') || 'null'
    )
    if (oldId === id && (!oldPending || oldPending.iid === id)) {
      const work = {
        draft: sessionStorage.getItem('pilot-answer-draft') || '',
        question: oldPending?.body.question_id || null,
        transcriptionId: oldPending?.body.transcription_id,
        pending: oldPending,
      }
      sessionStorage.setItem(workKey(id), JSON.stringify(work))
      sessionStorage.removeItem('pilot-answer-draft')
      sessionStorage.removeItem('pilot-pending-answer')
      return work
    }
  } catch {
    /* 保留无法识别的旧数据 */
  }
  return emptyWork()
}

export function Interview() {
  const search = useSearch({ from: '/_authenticated/interview/' })
  const navigate = useNavigate()
  const [role, setRole] = useState<RoleId>(search.role)
  const [session, setSession] = useState<Session | null>(null)
  const [work, setWork] = useState<Work>(emptyWork)
  const [history, setHistory] = useState<History[]>([])
  const [historyMore, setHistoryMore] = useState(true)
  const [report, setReport] = useState<Report | null>(null)
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const [recording, setRecording] = useState(false)
  const [seconds, setSeconds] = useState(0)
  const [retryAudio, setRetryAudio] = useState<File | null>(null)
  const [contextOpen, setContextOpen] = useState(false)
  const [copied, setCopied] = useState('')
  const scrollRef = useRef<HTMLDivElement>(null)
  const nearBottom = useRef(true)
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const recorderRef = useRef<MediaRecorder | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const audioContext = useRef<AudioContext | null>(null)
  const animation = useRef<number | null>(null)
  const clock = useRef<ReturnType<typeof setInterval> | null>(null)
  const cancelled = useRef(false)
  const mounted = useRef(true)
  useEffect(() => {
    if (session)
      sessionStorage.setItem(workKey(session.id), JSON.stringify(work))
  }, [session, work])
  useEffect(() => {
    const el = scrollRef.current
    if (el && nearBottom.current) el.scrollTop = el.scrollHeight
  }, [session?.messages, busy])
  useLayoutEffect(() => {
    const el = inputRef.current
    if (el) {
      el.style.height = 'auto'
      el.style.height = `${Math.min(el.scrollHeight, 200)}px`
    }
  }, [work.draft, session])
  function stopAudio() {
    if (animation.current !== null) cancelAnimationFrame(animation.current)
    if (clock.current) clearInterval(clock.current)
    animation.current = null
    clock.current = null
    streamRef.current?.getTracks().forEach((t) => t.stop())
    streamRef.current = null
    if (audioContext.current) void audioContext.current.close().catch(() => {})
    audioContext.current = null
  }
  useEffect(() => {
    mounted.current = true
    void loadHistory(0)
    const id = sessionStorage.getItem(lastKey)
    if (id && !search.new) void restore(id)
    return () => {
      mounted.current = false
      cancelled.current = true
      if (recorderRef.current?.state === 'recording') recorderRef.current.stop()
      stopAudio()
    }
  }, [])
  async function loadHistory(offset: number) {
    try {
      const items = await request<History[]>(
        `/interviews?limit=100&offset=${offset}`
      )
      if (!mounted.current) return
      setHistory((old) => (offset ? [...old, ...items] : items))
      setHistoryMore(items.length === 100)
    } catch {
      if (mounted.current) setError('历史记录暂时无法加载。')
    }
  }
  async function loadReport(id: string) {
    try {
      const r = await request<Report>(
        `/interviews/${encodeURIComponent(id)}/report`
      )
      if (mounted.current) setReport(r)
    } catch {
      if (mounted.current) setReport(null)
    }
  }
  async function restore(id: string) {
    setBusy('加载面试')
    setError('')
    try {
      const data = await request<Session>(
        `/interviews/${encodeURIComponent(id)}`
      )
      if (!mounted.current) return
      const stored = loadWork(id)
      setWork(stored)
      setSession(data)
      setRole(data.role_id as RoleId)
      setReport(null)
      setRetryAudio(null)
      nearBottom.current = true
      sessionStorage.setItem(lastKey, id)
      if (data.status !== 'active') await loadReport(id)
    } catch (e) {
      if (mounted.current) setError(errorMessage(e))
    } finally {
      if (mounted.current) setBusy('')
    }
  }
  function newInterview() {
    if (session)
      sessionStorage.setItem(workKey(session.id), JSON.stringify(work))
    setSession(null)
    setWork(emptyWork())
    setReport(null)
    setRetryAudio(null)
    setError('')
    sessionStorage.removeItem(lastKey)
  }
  async function start() {
    setBusy('创建面试')
    setError('')
    try {
      const data = await request<Session>(
        '/interviews',
        json({ role_id: role })
      )
      setWork(emptyWork())
      setSession(data)
      sessionStorage.setItem(lastKey, data.id)
      if (search.new)
        void navigate({
          to: '/interview',
          search: { role: data.role_id as RoleId },
          replace: true,
        })
      void loadHistory(0)
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setBusy('')
    }
  }
  async function send(item?: Pending) {
    if (!session?.current_question_id || (!item && !work.draft.trim())) return
    const pending = item || {
      iid: session.id,
      body: {
        request_id: crypto.randomUUID(),
        question_id: session.current_question_id,
        text: work.draft,
        ...(work.transcriptionId
          ? { transcription_id: work.transcriptionId }
          : {}),
      },
    }
    const saved = { ...work, pending, question: pending.body.question_id }
    setWork(saved)
    sessionStorage.setItem(workKey(session.id), JSON.stringify(saved))
    setError('')
    setBusy('正在回答')
    try {
      await request<Session>(
        `/interviews/${encodeURIComponent(pending.iid)}/answers`,
        json(pending.body)
      )
      // 幂等重试可能返回旧快照，恢复服务端当前状态。
      const data = await request<Session>(
        `/interviews/${encodeURIComponent(pending.iid)}`
      )
      setSession(data)
      setWork(emptyWork())
      nearBottom.current = true
      void loadHistory(0)
      if (data.status !== 'active') await loadReport(data.id)
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setBusy('')
    }
  }
  async function transcribe(file: File) {
    if (!session?.current_question_id) return
    if (file.size > 24 * 1024 * 1024) {
      setError('音频不能超过 24 MiB。')
      return
    }
    setRetryAudio(file)
    setBusy('正在转写')
    setError('')
    const form = new FormData()
    form.append('audio', file)
    form.append('question_id', session.current_question_id)
    try {
      const result = await request<Transcript>(
        `/interviews/${encodeURIComponent(session.id)}/transcriptions`,
        { method: 'POST', body: form }
      )
      setWork((old) => ({
        ...old,
        draft: old.draft ? `${old.draft}\n${result.text}` : result.text,
        question: session.current_question_id,
        transcriptionId: result.id,
      }))
      setRetryAudio(null)
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setBusy('')
    }
  }
  async function startRecording() {
    setError('')
    setBusy('准备录音')
    try {
      cancelled.current = false
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      if (!mounted.current) {
        stream.getTracks().forEach((t) => t.stop())
        return
      }
      streamRef.current = stream
      const context = new AudioContext()
      audioContext.current = context
      const analyser = context.createAnalyser()
      analyser.fftSize = 256
      context.createMediaStreamSource(stream).connect(analyser)
      const rec = new MediaRecorder(stream)
      recorderRef.current = rec
      const chunks: Blob[] = []
      rec.ondataavailable = (e) => {
        if (e.data.size) chunks.push(e.data)
      }
      rec.onstop = () => {
        stopAudio()
        if (!mounted.current) return
        setRecording(false)
        if (cancelled.current) return
        setBusy('处理录音')
        void toWav(new Blob(chunks, { type: rec.mimeType }))
          .then(transcribe)
          .catch((e: unknown) => {
            setBusy('')
            setError(errorMessage(e))
          })
      }
      rec.start()
      setSeconds(0)
      setRecording(true)
      setBusy('')
      const started = Date.now()
      clock.current = setInterval(() => {
        const elapsed = Math.floor((Date.now() - started) / 1000)
        setSeconds(elapsed)
        if (elapsed >= 120 && rec.state === 'recording') rec.stop()
      }, 250)
      const draw = () => {
        const canvas = canvasRef.current
        if (canvas) {
          const c = canvas.getContext('2d')
          if (c) {
            const values = new Uint8Array(analyser.frequencyBinCount)
            analyser.getByteTimeDomainData(values)
            c.clearRect(0, 0, canvas.width, canvas.height)
            c.strokeStyle = getComputedStyle(canvas).color
            c.beginPath()
            values.forEach((v, i) => {
              const x = (i * canvas.width) / (values.length - 1)
              const y = (v * canvas.height) / 255
              if (i === 0) c.moveTo(x, y)
              else c.lineTo(x, y)
            })
            c.stroke()
          }
        }
        animation.current = requestAnimationFrame(draw)
      }
      animation.current = requestAnimationFrame(draw)
    } catch (e) {
      stopAudio()
      setError(errorMessage(e))
      setBusy('')
    }
  }
  function stopRecording(cancel: boolean) {
    cancelled.current = cancel
    if (recorderRef.current?.state === 'recording') recorderRef.current.stop()
  }
  async function finish(retry = false) {
    if (!session) return
    setBusy('正在生成报告')
    setError('')
    try {
      const result = await request<Report>(
        `/interviews/${encodeURIComponent(session.id)}/${retry ? 'report/retry' : 'finish'}`,
        { method: 'POST' }
      )
      setReport(result)
      setSession(
        await request<Session>(`/interviews/${encodeURIComponent(session.id)}`)
      )
      void loadHistory(0)
    } catch (e) {
      setError(errorMessage(e))
      try {
        const current = await request<Session>(
          `/interviews/${encodeURIComponent(session.id)}`
        )
        setSession(current)
        if (current.status !== 'active') await loadReport(current.id)
      } catch {
        /* 原状态保留 */
      }
    } finally {
      setBusy('')
    }
  }
  const active = session?.status === 'active'
  const locked = !!busy || recording
  const name = roles.find((r) => r.id === role)?.name
  return (
    <>
      <PilotHeader section='Interview' />
      <Main fixed fluid className='min-h-0 flex-1 overflow-hidden p-0'>
        <div className='flex min-h-0 flex-1'>
          <aside className='hidden w-60 shrink-0 flex-col border-r bg-muted/20 p-3 md:flex'>
            <Button variant='outline' disabled={locked} onClick={newInterview}>
              New Interview / 新建面试
            </Button>
            <p className='mt-5 mb-2 px-2 text-xs text-muted-foreground'>
              历史面试
            </p>
            <div className='min-h-0 flex-1 space-y-1 overflow-y-auto'>
              {history.map((item) => (
                <button
                  key={item.id}
                  disabled={locked}
                  onClick={() => void restore(item.id)}
                  className={`w-full rounded-md px-2 py-2 text-left text-sm hover:bg-accent disabled:opacity-50 ${session?.id === item.id ? 'bg-accent' : ''}`}
                >
                  <span className='block truncate font-medium'>
                    {roles.find((r) => r.id === item.role_id)?.short ||
                      '岗位面试'}
                  </span>
                  <span className='text-xs text-muted-foreground'>
                    {item.created_at.slice(0, 10)} ·{' '}
                    {item.status === 'active'
                      ? '进行中'
                      : item.report_status === 'ready'
                        ? '报告已生成'
                        : '已结束'}
                  </span>
                </button>
              ))}
              {historyMore && (
                <Button
                  variant='ghost'
                  size='sm'
                  disabled={locked}
                  onClick={() => void loadHistory(history.length)}
                >
                  加载更多
                </Button>
              )}
            </div>
          </aside>
          <section className='flex min-w-0 flex-1 flex-col'>
            <div className='flex items-center gap-2 border-b px-4 py-2 md:hidden'>
              <Button
                variant='outline'
                size='sm'
                disabled={locked}
                onClick={newInterview}
              >
                新建面试
              </Button>
              <select
                aria-label='历史面试'
                className='min-w-0 flex-1 rounded border bg-background p-2 text-sm'
                value={session?.id || ''}
                disabled={locked}
                onChange={(e) => {
                  if (e.target.value) void restore(e.target.value)
                }}
              >
                <option value=''>历史面试</option>
                {history.map((item) => (
                  <option key={item.id} value={item.id}>
                    {roles.find((r) => r.id === item.role_id)?.short} ·{' '}
                    {item.created_at.slice(0, 10)} ·{' '}
                    {item.status === 'active' ? '进行中' : '已结束'}
                  </option>
                ))}
              </select>
            </div>
            {!session ? (
              <div className='m-auto w-full max-w-xl px-6 text-center'>
                <h1 className='text-2xl font-semibold'>准备好开始面试了吗？</h1>
                <p className='mt-2 text-sm text-muted-foreground'>
                  选择目标岗位，开始一次模拟练习。
                </p>
                <div className='mt-6 flex justify-center gap-2'>
                  <select
                    aria-label='选择岗位'
                    className='rounded-md border bg-background px-3 text-sm'
                    value={role}
                    onChange={(e) => setRole(e.target.value as RoleId)}
                  >
                    {roles.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name}
                      </option>
                    ))}
                  </select>
                  <Button disabled={locked} onClick={() => void start()}>
                    开始面试
                  </Button>
                </div>
                {error && (
                  <p role='alert' className='mt-4 text-sm text-destructive'>
                    {error}
                  </p>
                )}
              </div>
            ) : (
              <>
                <div className='mx-auto flex w-full max-w-[800px] items-center justify-between px-5 py-3 text-sm'>
                  <span className='font-medium'>{name}</span>
                  <Button
                    variant='ghost'
                    size='sm'
                    onClick={() => setContextOpen(!contextOpen)}
                  >
                    {contextOpen ? '收起进度' : '面试进度'}
                  </Button>
                </div>
                {contextOpen && (
                  <div className='mx-auto max-h-36 w-full max-w-[800px] overflow-y-auto px-5 pb-3 text-sm text-muted-foreground'>
                    已完成 {session.completed_questions} 题 ·{' '}
                    {active ? `本题追问 ${session.followups} 次` : '面试已结束'}
                  </div>
                )}
                <div
                  ref={scrollRef}
                  onScroll={(e) => {
                    const el = e.currentTarget
                    nearBottom.current =
                      el.scrollHeight - el.scrollTop - el.clientHeight < 80
                  }}
                  className='min-h-0 flex-1 overflow-y-auto px-5'
                  aria-live='polite'
                >
                  <div className='mx-auto w-full max-w-[800px] space-y-8 py-6'>
                    {session.messages.map((m) => (
                      <article
                        key={m.id}
                        className={
                          m.speaker === 'student'
                            ? 'ml-auto max-w-[85%] rounded-2xl bg-muted px-5 py-3'
                            : ''
                        }
                      >
                        <div className='mb-2 flex items-center justify-between gap-3 text-xs text-muted-foreground'>
                          <span>
                            {m.speaker === 'assistant' ? '面试官' : '我'}
                          </span>
                          <button
                            aria-label='复制消息'
                            onClick={() =>
                              void navigator.clipboard
                                .writeText(m.text)
                                .then(() => setCopied(m.id))
                                .catch(() =>
                                  setError('复制失败，请手动选择文本。')
                                )
                            }
                          >
                            {copied === m.id ? '已复制' : <Copy size={14} />}
                          </button>
                        </div>
                        <div className='text-[15px] leading-[1.7] break-words [&_a]:text-primary [&_a]:underline [&_code]:font-mono [&_li]:ml-5 [&_ol]:list-decimal [&_p]:my-3 [&_pre]:overflow-x-auto [&_pre]:rounded-md [&_pre]:bg-muted [&_pre]:p-4 [&_ul]:list-disc'>
                          <ReactMarkdown remarkPlugins={[remarkGfm]}>
                            {m.text}
                          </ReactMarkdown>
                        </div>
                        {m.speaker === 'student' && !!m.knowledge?.length && (
                          <details className='mt-3 text-xs text-muted-foreground'>
                            <summary className='cursor-pointer'>
                              知识引用
                            </summary>
                            {m.knowledge.map((s) => (
                              <div
                                key={s.id}
                                className='mt-2 rounded border p-2'
                              >
                                <p>{s.title}</p>
                                {s.source.startsWith('https://') ? (
                                  <a
                                    className='underline'
                                    href={s.source}
                                    target='_blank'
                                    rel='noreferrer'
                                  >
                                    查看来源
                                  </a>
                                ) : (
                                  <p>{s.source}</p>
                                )}
                                <p className='whitespace-pre-wrap'>
                                  {s.content}
                                </p>
                              </div>
                            ))}
                          </details>
                        )}
                      </article>
                    ))}
                    {busy && (
                      <p className='text-sm text-muted-foreground'>{busy}…</p>
                    )}
                    {!active && (
                      <div className='rounded-lg border p-4 text-sm'>
                        <p className='font-medium'>面试已结束</p>
                        <div className='mt-3 flex flex-wrap gap-2'>
                          {report?.status === 'ready' ? (
                            <Button asChild>
                              <Link
                                to='/report'
                                search={{ role, iid: session.id }}
                              >
                                查看报告
                              </Link>
                            </Button>
                          ) : report?.status === 'generating' ? (
                            <span>报告生成中…</span>
                          ) : (
                            <Button
                              disabled={locked}
                              onClick={() =>
                                void finish(report?.status === 'failed')
                              }
                            >
                              {report?.status === 'failed'
                                ? '重试生成报告'
                                : '生成报告'}
                            </Button>
                          )}
                          <Button
                            variant='outline'
                            disabled={locked}
                            onClick={newInterview}
                          >
                            新建面试
                          </Button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
                <div className='mx-auto w-full max-w-[800px] px-5 pb-5'>
                  {error && (
                    <p role='alert' className='mb-2 text-sm text-destructive'>
                      {error}
                    </p>
                  )}
                  {active && (
                    <>
                      <div className='rounded-2xl border bg-background p-3 shadow-sm'>
                        {recording ? (
                          <div className='flex items-center gap-3'>
                            <canvas
                              ref={canvasRef}
                              width={300}
                              height={35}
                              aria-label='录音波形'
                              className='h-9 min-w-0 flex-1 text-foreground'
                            />
                            <span className='font-mono text-sm'>
                              {Math.floor(seconds / 60)}:
                              {String(seconds % 60).padStart(2, '0')}
                            </span>
                            <Button
                              size='icon'
                              variant='ghost'
                              aria-label='取消录音'
                              onClick={() => stopRecording(true)}
                            >
                              <X />
                            </Button>
                            <Button
                              size='icon'
                              aria-label='确认录音'
                              onClick={() => stopRecording(false)}
                            >
                              <Square />
                            </Button>
                          </div>
                        ) : (
                          <>
                            <Textarea
                              ref={inputRef}
                              aria-label='面试回答'
                              placeholder='输入回答…'
                              value={work.draft}
                              maxLength={10000}
                              disabled={!!busy || !!work.pending}
                              onChange={(e) =>
                                setWork({
                                  ...work,
                                  draft: e.target.value,
                                  question: session.current_question_id,
                                })
                              }
                              onKeyDown={(e) => {
                                if (
                                  e.key === 'Enter' &&
                                  !e.shiftKey &&
                                  !e.nativeEvent.isComposing &&
                                  e.keyCode !== 229
                                ) {
                                  e.preventDefault()
                                  if (
                                    !busy &&
                                    !work.pending &&
                                    work.draft.trim()
                                  )
                                    void send()
                                }
                              }}
                              className='max-h-[200px] min-h-12 resize-none border-0 p-1 shadow-none focus-visible:ring-0'
                            />
                            <div className='mt-2 flex items-center gap-2'>
                              <Button
                                variant='ghost'
                                size='icon'
                                aria-label='开始录音'
                                disabled={locked || !!work.pending}
                                onClick={() => void startRecording()}
                              >
                                <Mic />
                              </Button>
                              <label
                                className={`cursor-pointer rounded-md px-2 py-1 text-xs hover:bg-accent ${locked || work.pending ? 'pointer-events-none opacity-50' : ''}`}
                              >
                                上传 WAV
                                <input
                                  className='sr-only'
                                  type='file'
                                  accept='.wav,audio/wav'
                                  disabled={locked || !!work.pending}
                                  onChange={(e) => {
                                    const file = e.target.files?.[0]
                                    if (file) void transcribe(file)
                                    e.target.value = ''
                                  }}
                                />
                              </label>
                              <span className='flex-1' />
                              {work.pending ? (
                                <Button
                                  disabled={!!busy}
                                  size='sm'
                                  onClick={() => void send(work.pending!)}
                                >
                                  重试发送
                                </Button>
                              ) : (
                                <Button
                                  size='icon'
                                  aria-label='发送回答'
                                  disabled={locked || !work.draft.trim()}
                                  onClick={() => void send()}
                                >
                                  <ArrowUp />
                                </Button>
                              )}
                            </div>
                          </>
                        )}
                      </div>
                      {retryAudio && !busy && !work.pending && (
                        <Button
                          variant='ghost'
                          size='sm'
                          onClick={() => void transcribe(retryAudio)}
                        >
                          重试转写
                        </Button>
                      )}
                      {work.transcriptionId && !work.pending && (
                        <p className='mt-2 text-xs text-muted-foreground'>
                          转写文字已加入草稿，检查后发送。
                        </p>
                      )}
                      <div className='mt-2 flex justify-end'>
                        <Button
                          size='sm'
                          variant='ghost'
                          disabled={
                            locked ||
                            !!work.pending ||
                            !session.messages.some(
                              (m) => m.speaker === 'student'
                            )
                          }
                          onClick={() => void finish()}
                        >
                          结束面试
                        </Button>
                      </div>
                    </>
                  )}
                </div>
              </>
            )}
          </section>
        </div>
      </Main>
    </>
  )
}
