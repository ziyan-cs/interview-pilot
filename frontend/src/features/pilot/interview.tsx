import { useEffect, useRef, useState } from 'react'
import { Link, useSearch } from '@tanstack/react-router'
import { Bot, UserRound } from 'lucide-react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { Main } from '@/components/layout/main'
import {
  type Answer,
  type Session,
  type Transcript,
  json,
  request,
} from './api'
import { toWav } from './audio'
import { roles, type RoleId } from './demo-data'
import { PilotHeader } from './shared'

type Pending = { iid: string; body: Answer }
const sessionKey = 'pilot-interview-id'
const pendingKey = 'pilot-pending-answer'
const draftKey = 'pilot-answer-draft'
function readPending(): Pending | null {
  try {
    return JSON.parse(
      sessionStorage.getItem(pendingKey) || 'null'
    ) as Pending | null
  } catch {
    return null
  }
}
const message = (e: unknown) =>
  e instanceof Error ? e.message : '请求失败，请重试。'

export function Interview() {
  const search = useSearch({ from: '/_authenticated/interview/' })
  const [role, setRole] = useState<RoleId>(search.role)
  const [session, setSession] = useState<Session | null>(null)
  const [draft, setDraft] = useState(
    () => sessionStorage.getItem(draftKey) || ''
  )
  const [pending, setPending] = useState<Pending | null>(readPending)
  const [transcript, setTranscript] = useState<Transcript | null>(null)
  const [confirmedId, setConfirmedId] = useState<string | undefined>()
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const [recording, setRecording] = useState(false)
  const [contextOpen, setContextOpen] = useState(true)
  const scrollRef = useRef<HTMLDivElement>(null)
  const nearBottom = useRef(true)
  useEffect(() => {
    const el = scrollRef.current
    if (el && nearBottom.current) el.scrollTop = el.scrollHeight
  }, [session?.messages, busy])
  const recorder = useRef<MediaRecorder | null>(null)
  const stream = useRef<MediaStream | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  useEffect(() => {
    sessionStorage.setItem(draftKey, draft)
  }, [draft])
  useEffect(() => {
    const id = sessionStorage.getItem(sessionKey)
    if (id)
      request<Session>(`/interviews/${encodeURIComponent(id)}`)
        .then((data) => {
          setSession(data)
          setRole(data.role_id as RoleId)
        })
        .catch((e: unknown) => setError(message(e)))
    return () => {
      if (timer.current) clearTimeout(timer.current)
      if (recorder.current?.state === 'recording') {
        recorder.current.onstop = null
        recorder.current.stop()
      }
      stream.current?.getTracks().forEach((track) => track.stop())
    }
  }, [])
  async function start() {
    setError('')
    setBusy('创建面试')
    try {
      const data = await request<Session>(
        '/interviews',
        json({ role_id: role })
      )
      setSession(data)
      sessionStorage.setItem(sessionKey, data.id)
      setDraft('')
      setPending(null)
      sessionStorage.removeItem(pendingKey)
      setConfirmedId(undefined)
      setTranscript(null)
    } catch (e) {
      setError(message(e))
    } finally {
      setBusy('')
    }
  }
  async function send(item: Pending) {
    setError('')
    setBusy('提交回答')
    setPending(item)
    sessionStorage.setItem(pendingKey, JSON.stringify(item))
    try {
      const data = await request<Session>(
        `/interviews/${encodeURIComponent(item.iid)}/answers`,
        json(item.body)
      )
      setSession(data)
      setDraft('')
      setPending(null)
      sessionStorage.removeItem(pendingKey)
      setConfirmedId(undefined)
      setTranscript(null)
    } catch (e) {
      setError(message(e))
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
    setBusy('语音转写')
    setError('')
    const form = new FormData()
    form.append('audio', file)
    form.append('question_id', session.current_question_id)
    try {
      const result = await request<Transcript>(
        `/interviews/${encodeURIComponent(session.id)}/transcriptions`,
        { method: 'POST', body: form }
      )
      setTranscript(result)
      setDraft(result.text)
      setConfirmedId(undefined)
    } catch (e) {
      setError(message(e))
    } finally {
      setBusy('')
    }
  }
  async function startRecording() {
    setError('')
    try {
      const media = await navigator.mediaDevices.getUserMedia({ audio: true })
      stream.current = media
      const rec = new MediaRecorder(media)
      recorder.current = rec
      const chunks: Blob[] = []
      rec.ondataavailable = (event) => {
        if (event.data.size) chunks.push(event.data)
      }
      rec.onstop = () => {
        if (timer.current) clearTimeout(timer.current)
        media.getTracks().forEach((track) => track.stop())
        stream.current = null
        setRecording(false)
        setBusy('处理录音')
        void toWav(new Blob(chunks, { type: rec.mimeType }))
          .then(transcribe)
          .catch((e: unknown) => {
            setBusy('')
            setError(message(e))
          })
      }
      rec.start()
      setRecording(true)
      timer.current = setTimeout(() => {
        if (rec.state === 'recording') rec.stop()
      }, 120000)
    } catch (e) {
      stream.current?.getTracks().forEach((track) => track.stop())
      setError(message(e))
    }
  }
  async function finish() {
    if (!session) return
    setError('')
    setBusy('生成报告')
    try {
      await request(`/interviews/${encodeURIComponent(session.id)}/finish`, {
        method: 'POST',
      })
      setSession(
        await request<Session>(`/interviews/${encodeURIComponent(session.id)}`)
      )
    } catch (e) {
      setError(message(e))
      try {
        setSession(
          await request<Session>(
            `/interviews/${encodeURIComponent(session.id)}`
          )
        )
      } catch {
        /* 保留当前状态 */
      }
    } finally {
      setBusy('')
    }
  }
  const active = session?.status === 'active'
  const locked = !!busy || recording || !!pending
  const completed = [
    ...new Set(
      session?.messages
        .filter(
          (m) =>
            m.speaker === 'student' &&
            m.question_id !== session.current_question_id
        )
        .map((m) => m.question_id) || []
    ),
  ]
  return (
    <>
      <PilotHeader section='模拟面试' />
      <Main
        fixed
        className='flex min-h-0 flex-1 flex-col gap-4 lg:h-[calc(100dvh-4rem)]'
      >
        <div className='flex flex-wrap items-start justify-between gap-3'>
          <div>
            <h1 className='text-2xl font-semibold tracking-tight'>模拟面试</h1>
            <p className='text-sm text-muted-foreground'>
              真实面试会话 · 回答与报告由后端调用模型
            </p>
          </div>
          {!session && (
            <div className='flex gap-2'>
              <select
                aria-label='选择岗位'
                className='rounded-md border bg-background px-3 text-sm'
                value={role}
                onChange={(e) => setRole(e.target.value as RoleId)}
              >
                {roles.map((item) => (
                  <option value={item.id} key={item.id}>
                    {item.name}
                  </option>
                ))}
              </select>
              <Button
                disabled={!!busy || !!pending}
                onClick={() => void start()}
              >
                开始面试
              </Button>
            </div>
          )}
        </div>
        {error && (
          <div
            role='alert'
            className='rounded-md border border-destructive/40 p-3 text-sm text-destructive'
          >
            {error}
            {pending && '。可使用相同请求重试，避免重复提交。'}
          </div>
        )}
        <div
          className={`grid min-h-0 flex-1 overflow-hidden rounded-lg border ${contextOpen ? 'lg:grid-cols-[minmax(0,1fr)_17rem]' : ''}`}
        >
          <section className='flex min-h-0 min-w-0 flex-col'>
            <div className='flex items-center justify-between border-b px-4 py-3 text-sm'>
              <span className='font-medium'>面试对话</span>
              <Button
                variant='ghost'
                size='sm'
                onClick={() => setContextOpen(!contextOpen)}
              >
                {contextOpen ? '收起上下文' : '显示上下文'}
              </Button>
              <span className='text-muted-foreground'>
                {busy
                  ? `${busy}中 · 后端未提供分阶段事件`
                  : session
                    ? '等待操作'
                    : '尚未开始'}
              </span>
            </div>
            <div
              ref={scrollRef}
              onScroll={(e) => {
                const el = e.currentTarget
                nearBottom.current =
                  el.scrollHeight - el.scrollTop - el.clientHeight < 80
              }}
              className='min-h-0 flex-1 space-y-5 overflow-y-auto p-4'
              aria-live='polite'
            >
              {!session && (
                <p className='py-16 text-center text-sm text-muted-foreground'>
                  选择岗位并开始面试。回答提交后将发送至后端配置的模型服务。
                </p>
              )}
              {session?.messages.map((m) => (
                <article
                  key={m.id}
                  className={`flex gap-3 ${m.speaker === 'student' ? 'ml-auto flex-row-reverse' : ''} max-w-3xl`}
                >
                  <div className='flex size-8 shrink-0 items-center justify-center rounded-full bg-muted'>
                    {m.speaker === 'assistant' ? (
                      <Bot size={16} />
                    ) : (
                      <UserRound size={16} />
                    )}
                  </div>
                  <div
                    className={`min-w-0 rounded-lg px-4 py-3 ${m.speaker === 'student' ? 'bg-primary/10' : 'bg-muted/50'}`}
                  >
                    <div className='mb-2 text-xs font-medium text-muted-foreground'>
                      {m.speaker === 'assistant' ? 'AI 面试官' : '我的回答'}
                    </div>
                    <div className='space-y-3 text-sm leading-7 break-words [&_a]:text-primary [&_a]:underline [&_code]:font-mono [&_li]:ml-5 [&_ol]:list-decimal [&_p]:my-2 [&_pre]:overflow-x-auto [&_pre]:rounded-md [&_pre]:bg-background [&_pre]:p-3 [&_ul]:list-disc'>
                      <ReactMarkdown remarkPlugins={[remarkGfm]}>
                        {m.text}
                      </ReactMarkdown>
                    </div>
                    {m.speaker === 'student' && m.knowledge?.length > 0 && (
                      <details className='mt-3 text-xs text-muted-foreground'>
                        <summary className='cursor-pointer'>
                          知识引用（{m.knowledge.length}）
                        </summary>
                        {m.knowledge.map((source) => (
                          <div
                            className='mt-2 rounded border p-2'
                            key={source.id}
                          >
                            <div className='font-medium text-foreground'>
                              {source.title}
                            </div>
                            {source.source.startsWith('https://') ? (
                              <a
                                className='underline'
                                href={source.source}
                                target='_blank'
                                rel='noreferrer'
                              >
                                {source.source}
                              </a>
                            ) : (
                              <div>{source.source}</div>
                            )}
                            <p className='mt-1 whitespace-pre-wrap'>
                              {source.content}
                            </p>
                          </div>
                        ))}
                      </details>
                    )}
                  </div>
                </article>
              ))}
            </div>
            <div className='border-t bg-background p-4'>
              <div className='mb-2 flex flex-wrap gap-2 text-xs text-muted-foreground'>
                <span>文字回答上限 10,000 字</span>
                <span>·</span>
                <span>录音仅本地转写，确认发送后文本会交给模型</span>
              </div>
              <Textarea
                aria-label='回答内容'
                placeholder={
                  active
                    ? '输入回答，支持 Markdown 和代码'
                    : '开始面试后输入回答'
                }
                value={draft}
                maxLength={10000}
                disabled={!active || locked}
                onChange={(e) => setDraft(e.target.value)}
                className='min-h-24 resize-y'
              />
              {transcript && !confirmedId && (
                <div className='mt-2 flex items-center gap-3 text-sm'>
                  <span>请检查并编辑转写文本，然后确认。</span>
                  <Button
                    size='sm'
                    variant='outline'
                    disabled={!draft.trim()}
                    onClick={() => setConfirmedId(transcript.id)}
                  >
                    确认转写
                  </Button>
                </div>
              )}
              {confirmedId && (
                <p className='mt-2 text-xs text-muted-foreground'>
                  已确认转写，可继续编辑，发送后关联此转写记录。
                </p>
              )}
              <div className='mt-3 flex flex-wrap items-center gap-2'>
                <Button
                  variant='outline'
                  size='sm'
                  disabled={!active || !!busy || !!pending}
                  onClick={() =>
                    recording ? recorder.current?.stop() : void startRecording()
                  }
                >
                  {recording ? '停止录音' : '开始录音'}
                </Button>
                <label
                  className={`inline-flex h-8 items-center rounded-md border px-3 text-xs ${!active || locked ? 'pointer-events-none opacity-50' : 'cursor-pointer hover:bg-accent'}`}
                >
                  上传 WAV
                  <input
                    className='sr-only'
                    type='file'
                    accept='.wav,audio/wav'
                    disabled={!active || locked}
                    onChange={(e) => {
                      const file = e.target.files?.[0]
                      if (file) void transcribe(file)
                      e.target.value = ''
                    }}
                  />
                </label>
                <span className='flex-1' />
                {pending ? (
                  <Button
                    size='sm'
                    disabled={!!busy || !session || pending.iid !== session.id}
                    onClick={() => void send(pending)}
                  >
                    重试提交
                  </Button>
                ) : (
                  <Button
                    size='sm'
                    disabled={
                      !active ||
                      locked ||
                      !draft.trim() ||
                      (!!transcript && !confirmedId)
                    }
                    onClick={() => {
                      if (session?.current_question_id)
                        void send({
                          iid: session.id,
                          body: {
                            request_id: crypto.randomUUID(),
                            question_id: session.current_question_id,
                            text: draft,
                            ...(confirmedId
                              ? { transcription_id: confirmedId }
                              : {}),
                          },
                        })
                    }}
                  >
                    发送回答
                  </Button>
                )}
              </div>
            </div>
          </section>
          {contextOpen && (
            <aside className='max-h-60 space-y-5 overflow-y-auto border-t bg-muted/20 p-4 text-sm lg:max-h-none lg:border-t-0 lg:border-l'>
              <div>
                <h2 className='font-semibold'>会话上下文</h2>
                <p className='mt-1 text-xs text-muted-foreground'>
                  仅展示后端返回的信息
                </p>
              </div>
              <div>
                <p className='text-xs text-muted-foreground'>当前岗位</p>
                <p className='mt-1'>
                  {
                    roles.find((item) => item.id === (session?.role_id || role))
                      ?.name
                  }
                </p>
              </div>
              <div>
                <p className='text-xs text-muted-foreground'>面试进度</p>
                <p className='mt-1'>
                  {session
                    ? `已完成 ${session.completed_questions} 题 · ${session.status === 'active' ? '进行中' : '已结束'}`
                    : '尚未开始'}
                </p>
              </div>
              <div>
                <p className='text-xs text-muted-foreground'>当前题目 / 追问</p>
                <p className='mt-1'>
                  {active ? '当前问题' : '暂无'}
                  {active ? ` · 已追问 ${session.followups} 次` : ''}
                </p>
                <p className='mt-1 text-xs text-muted-foreground'>
                  题型及内部执行阶段未由接口提供
                </p>
              </div>
              <div>
                <p className='text-xs text-muted-foreground'>
                  已回答的其他题目
                </p>
                <p className='mt-1 break-all'>
                  {completed.length ? `已回答 ${completed.length} 题` : '暂无'}
                </p>
              </div>
              {session && (
                <div className='space-y-2 border-t pt-4'>
                  {session.messages.some((m) => m.speaker === 'student') && (
                    <Button
                      className='w-full'
                      variant='outline'
                      disabled={locked}
                      onClick={() => void finish()}
                    >
                      {active ? '结束并生成报告' : '生成或获取报告'}
                    </Button>
                  )}
                  {!active && (
                    <Button className='w-full' asChild>
                      <Link to='/report' search={{ role, iid: session.id }}>
                        查看报告
                      </Link>
                    </Button>
                  )}
                  <Button
                    className='w-full'
                    variant='ghost'
                    disabled={locked}
                    onClick={() => {
                      setSession(null)
                      sessionStorage.removeItem(sessionKey)
                      setDraft('')
                      setTranscript(null)
                      setConfirmedId(undefined)
                    }}
                  >
                    开始另一场
                  </Button>
                </div>
              )}
            </aside>
          )}
        </div>
      </Main>
    </>
  )
}
