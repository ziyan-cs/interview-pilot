import { Fragment, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Link, useNavigate, useSearch } from '@tanstack/react-router'
import {
  ArrowLeft,
  Edit,
  History as HistoryIcon,
  Plus,
  MoreVertical,
  Search as SearchIcon,
  Send,
  Mic,
  Square,
  X,
} from 'lucide-react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { cn } from '@/lib/utils'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Input } from '@/components/ui/input'
import { ScrollArea } from '@/components/ui/scroll-area'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Separator } from '@/components/ui/separator'
import { Main } from '@/components/layout/main'
import {
  type Interviewer,
  type Answer,
  type Report,
  type Session,
  type Transcript,
  json,
  request,
} from './api'
import { toWav } from './audio'
import { type History } from './dashboard'
import { type RoleId } from './demo-data'
import { interviewerDesign } from './interviewer-design'
import { InterviewerDialog } from './interviewer-dialog'
import { PageTitle, PilotHeader } from './shared'

type Pending = { iid: string; body: Answer }
type KnowledgePreview = {
  items: {
    id: string
    title: string
    content: string
    root: string
    path: string
    line: number
  }[]
  token: string | null
}
type Work = {
  draft: string
  question: string | null
  transcriptionId?: string
  pending: Pending | null
}
const scenes: Record<string, string> = {
  alex: '/images/interview-scenes/alex.png',
  claire: '/images/interview-scenes/claire.png',
  victor: '/images/interview-scenes/victor.png',
  ethan: '/images/interview-scenes/ethan.png',
  grace: '/images/interview-scenes/grace.png',
  marcus: '/images/interview-scenes/marcus.png',
}
const lastKey = 'pilot-interview-id'
const workKey = (id: string) => `pilot-work-v1:${id}`
const emptyWork = (): Work => ({ draft: '', question: null, pending: null })
const errorMessage = (e: unknown) =>
  e instanceof Error ? e.message : '操作失败，请重试。'
function ProfileDetails({
  profile,
}: {
  profile: Omit<Interviewer, 'builtin'> | Interviewer | undefined | null
}) {
  if (!profile) return null
  const design = interviewerDesign(profile)
  return (
    <div className='space-y-4 text-sm'>
      <div className='flex items-center gap-3'>
        <Avatar className='size-14'>
          <AvatarImage src={profile.avatar} alt={profile.name} />
          <AvatarFallback>{profile.name.slice(0, 1)}</AvatarFallback>
        </Avatar>
        <div>
          <p className='font-medium'>{profile.name}</p>
          <p className='text-muted-foreground'>{profile.identity}</p>
        </div>
      </div>
      <dl className='grid grid-cols-2 gap-3'>
        {[
          ['目标岗位', profile.role_id === 'cpp' ? 'C++ 后端' : 'Web 前端'],
          ['专项方向', profile.specialties],
        ].map(([label, value]) => (
          <div key={label}>
            <dt className='font-medium'>{label}</dt>
            <dd className='break-words'>{value || '未设置'}</dd>
          </div>
        ))}
      </dl>
      {design && (
        <div className='space-y-3 border-t pt-4'>
          <div>
            <h3 className='font-medium'>面试环节</h3>
            <p className='mt-1'>{design.round}</p>
          </div>
          <div>
            <h3 className='font-medium'>考察重点</h3>
            <ul className='mt-1 list-inside list-disc space-y-1'>
              {design.focus.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
          <div>
            <h3 className='font-medium'>追问示例</h3>
            <p className='mt-1'>{design.followup}</p>
          </div>
          <p className='text-muted-foreground'>
            以上为角色设计方向，实际提问取决于现有面试流程。
          </p>
        </div>
      )}
      <div>
        <h3 className='font-medium'>Professional Background</h3>
        <p className='mt-1 whitespace-pre-wrap'>
          {profile.background || '未设置'}
        </p>
      </div>
      <div>
        <h3 className='font-medium'>Interview Approach</h3>
        <p className='mt-1 whitespace-pre-wrap'>{profile.style || '未设置'}</p>
      </div>
    </div>
  )
}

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
  const [profiles, setProfiles] = useState<Interviewer[]>([])
  const [selectedId, setSelectedId] = useState('')
  const [profileEditor, setProfileEditor] = useState<'create' | 'edit' | null>(
    null
  )
  const [profileExpanded, setProfileExpanded] = useState(false)
  const [historyOpen, setHistoryOpen] = useState(false)
  const [knowledgeApproval, setKnowledgeApproval] = useState<
    (KnowledgePreview & { pending: Pending }) | null
  >(null)
  const [knowledgeChecked, setKnowledgeChecked] = useState<string[]>([])
  const [history, setHistory] = useState<History[]>([])
  const [historyMore, setHistoryMore] = useState(true)
  const [report, setReport] = useState<Report | null>(null)
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const [recording, setRecording] = useState(false)
  const [seconds, setSeconds] = useState(0)
  const [retryAudio, setRetryAudio] = useState<File | null>(null)
  const [historySearch, setHistorySearch] = useState('')
  const [mobileSelected, setMobileSelected] = useState(false)
  const [newOpen, setNewOpen] = useState(false)
  const [planMode, setPlanMode] = useState<'full' | 'special'>('full')
  const [planFocus, setPlanFocus] = useState('')
  const [planDifficulty, setPlanDifficulty] = useState('any')
  const [planCount, setPlanCount] = useState(4)
  useEffect(() => {
    if (!newOpen) return
    void request<{
      default_difficulty: string
      default_question_count: number
    }>('/settings')
      .then((value) => {
        setPlanDifficulty(value.default_difficulty || 'any')
        setPlanCount(value.default_question_count || 4)
      })
      .catch(() => {})
  }, [newOpen])
  const scrollRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const nearBottom = useRef(true)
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
      el.style.height = `${Math.min(Math.max(el.scrollHeight, 32), 160)}px`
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
    void request<Interviewer[]>('/interviewers')
      .then((data) => {
        if (!mounted.current) return
        setProfiles(data)
        setSelectedId(
          (current) =>
            current ||
            data.find((p) => p.role_id === search.role)?.id ||
            data[0]?.id ||
            ''
        )
      })
      .catch((e: unknown) => setError(errorMessage(e)))
    const id = sessionStorage.getItem(lastKey)
    if (id && !search.new) void restore(id)
    if (search.new) setNewOpen(true)
    return () => {
      mounted.current = false
      cancelled.current = true
      if (recorderRef.current?.state === 'recording') recorderRef.current.stop()
      stopAudio()
    }
  }, [])
  async function loadHistory(offset: number, profileId = selectedId) {
    if (!profileId) return
    try {
      const items = await request<History[]>(
        `/interviews?limit=100&offset=${offset}&interviewer_id=${encodeURIComponent(profileId)}`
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
      if (!mounted.current || !data.interviewer_id) return
      const stored = loadWork(id)
      setSelectedId(data.interviewer_id)
      setHistoryOpen(false)
      setWork(stored)
      setSession(data)
      setMobileSelected(true)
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
        json({
          role_id: profiles.find((p) => p.id === selectedId)?.role_id || role,
          interviewer_id: selectedId,
          mode: planMode,
          focus: planMode === 'special' ? planFocus.trim() : null,
          difficulty: planDifficulty === 'any' ? null : planDifficulty,
          question_count: planCount,
        })
      )
      setWork(emptyWork())
      setSession(data)
      setMobileSelected(true)
      setNewOpen(false)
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
  async function send(item?: Pending, knowledgeToken?: string) {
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
    if (pending.iid !== session.id) return
    if (!knowledgeToken) {
      setError('')
      setBusy('检索资料')
      try {
        const preview = await request<KnowledgePreview>(
          `/interviews/${encodeURIComponent(pending.iid)}/knowledge-preview`,
          json(pending.body)
        )
        if (preview.items.length && preview.token) {
          setKnowledgeChecked([])
          setKnowledgeApproval({ ...preview, pending })
          return
        }
      } catch (e) {
        setError(errorMessage(e))
        return
      } finally {
        setBusy('')
      }
    }
    const saved = { ...work, pending, question: pending.body.question_id }
    setWork(saved)
    sessionStorage.setItem(workKey(session.id), JSON.stringify(saved))
    setError('')
    setBusy('正在回答')
    try {
      await request<Session>(
        `/interviews/${encodeURIComponent(pending.iid)}/answers`,
        json({
          ...pending.body,
          ...(knowledgeToken ? { knowledge_token: knowledgeToken } : {}),
        })
      )
      // 幂等重试可能返回旧快照，恢复服务端当前状态。
      const data = await request<Session>(
        `/interviews/${encodeURIComponent(pending.iid)}`
      )
      setSession(data)
      setWork(emptyWork())
      void loadHistory(0)
      if (data.status !== 'active') {
        setBusy('正在生成报告')
        try {
          const generated = await request<Report>(
            `/interviews/${encodeURIComponent(data.id)}/finish`,
            { method: 'POST' }
          )
          setReport(generated)
          void loadHistory(0)
        } catch (e) {
          setError(errorMessage(e))
          await loadReport(data.id)
        }
      }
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
  const selected = profiles.find((p) => p.id === selectedId)
  const displayProfile = session?.interviewer_snapshot || selected
  function chooseProfile(p: Interviewer) {
    if (locked) return
    if (p.id === selectedId) {
      setMobileSelected(true)
      return
    }
    newInterview()
    setSelectedId(p.id)
    setProfileExpanded(false)
    setRole(p.role_id)
    setMobileSelected(true)
  }
  async function deleteProfile() {
    if (
      !selected ||
      locked ||
      !window.confirm(
        `删除面试官“${selected.name}”？已有面试、报告和角色快照会保留。`
      )
    )
      return
    setBusy('删除面试官')
    setError('')
    try {
      await request(`/interviewers/${encodeURIComponent(selected.id)}`, {
        method: 'DELETE',
      })
      const next = profiles.filter((p) => p.id !== selected.id)
      newInterview()
      setProfiles(next)
      setSelectedId(next[0]?.id || '')
      if (next[0]) setRole(next[0].role_id)
      setProfileExpanded(false)
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setBusy('')
    }
  }
  function showHistory() {
    setHistory([])
    setHistoryOpen(true)
    void loadHistory(0, selectedId)
  }
  const grouped = new Map<string, NonNullable<Session['messages']>>()
  for (const m of session?.messages || []) {
    const day = m.created_at?.slice(0, 10) || '日期不可用'
    grouped.set(day, [...(grouped.get(day) || []), m])
  }
  // 布局来自上游 features/chats/index.tsx；会话、语音和报告使用真实 API。
  const filtered = profiles.filter((p) =>
    `${p.name} ${p.identity}`
      .toLowerCase()
      .includes(historySearch.trim().toLowerCase())
  )
  return (
    <>
      <PilotHeader section='' />
      <Main fixed>
        <section className='flex h-full gap-3 lg:gap-4'>
          <div className='flex w-full flex-col gap-2 sm:w-48 sm:shrink-0 lg:w-56 2xl:w-60'>
            <div className='sticky top-0 z-10 -mx-4 bg-background px-4 pb-3 shadow-md sm:static sm:z-auto sm:mx-0 sm:p-0 sm:shadow-none'>
              <div className='flex items-start justify-between'>
                <div className='flex gap-2'>
                  <PageTitle>Interview</PageTitle>
                </div>
                <Button
                  size='icon'
                  variant='ghost'
                  disabled={locked}
                  onClick={() => setProfileEditor('create')}
                  className='rounded-lg'
                  aria-label='新建面试官'
                >
                  <Edit size={24} className='stroke-muted-foreground' />
                </Button>
              </div>
              <label
                className={cn(
                  'focus-within:ring-1 focus-within:ring-ring focus-within:outline-hidden',
                  'flex h-10 w-full items-center space-x-0 rounded-md border border-border ps-2'
                )}
              >
                <SearchIcon size={15} className='me-2 stroke-slate-500' />
                <span className='sr-only'>搜索面试官</span>
                <input
                  type='text'
                  className='w-full flex-1 bg-inherit text-sm focus-visible:outline-hidden'
                  placeholder='Search interviewers...'
                  value={historySearch}
                  onChange={(e) => setHistorySearch(e.target.value)}
                />
              </label>
            </div>
            <ScrollArea className='-mx-3 h-full overflow-scroll p-3'>
              {filtered.map((item) => (
                <Fragment key={item.id}>
                  <button
                    type='button'
                    disabled={locked}
                    className={cn(
                      'group hover:bg-accent hover:text-accent-foreground',
                      'flex w-full rounded-md px-2 py-2 text-start text-sm',
                      selectedId === item.id &&
                        'bg-accent text-accent-foreground ring-1 ring-border'
                    )}
                    aria-pressed={selectedId === item.id}
                    aria-label={`${item.name} · ${item.identity}`}
                    onClick={() => chooseProfile(item)}
                  >
                    <div className='flex min-w-0 items-center gap-2'>
                      <Avatar className='size-12 shrink-0'>
                        <AvatarImage src={item.avatar} alt='' />
                        <AvatarFallback>
                          {item.identity.slice(0, 1)}
                        </AvatarFallback>
                      </Avatar>
                      <div className='min-w-0'>
                        <span className='block truncate font-medium'>
                          {item.identity}
                        </span>
                      </div>
                    </div>
                  </button>
                  <Separator className='my-1' />
                </Fragment>
              ))}
            </ScrollArea>
          </div>
          {session ? (
            <div
              className={cn(
                'absolute inset-0 start-full z-50 hidden w-full flex-1 flex-col border bg-background shadow-xs sm:static sm:z-auto sm:-mt-6 sm:flex sm:rounded-md',
                mobileSelected && 'inset-s-0 flex'
              )}
            >
              <>
                <div className='mb-1 flex flex-none justify-between bg-card p-4 shadow-lg sm:rounded-t-md'>
                  <div className='flex gap-3'>
                    <Button
                      size='icon'
                      variant='ghost'
                      className='-ms-2 h-full sm:hidden'
                      onClick={() => setMobileSelected(false)}
                    >
                      <ArrowLeft className='rtl:rotate-180' />
                    </Button>

                    <button
                      type='button'
                      aria-label='查看面试官详情'
                      onClick={() => setProfileExpanded(true)}
                      className='flex items-center gap-2 text-start lg:gap-4'
                    >
                      <Avatar className='size-14 lg:size-16'>
                        <AvatarImage
                          src={displayProfile?.avatar}
                          alt={displayProfile?.name || '面试官'}
                        />
                        <AvatarFallback>
                          {displayProfile?.name?.slice(0, 1) || '面'}
                        </AvatarFallback>
                      </Avatar>
                      <div>
                        <span className='col-start-2 row-span-2 text-base font-semibold tracking-tight lg:text-lg'>
                          {displayProfile?.name || '面试官'}
                        </span>
                        <span className='col-start-2 row-span-2 row-start-2 line-clamp-1 block max-w-32 text-xs text-nowrap text-ellipsis text-muted-foreground lg:max-w-none lg:text-sm'>
                          {displayProfile?.identity || '身份未记录'}
                        </span>
                      </div>
                    </button>
                  </div>
                  <div className='-me-1 flex items-center gap-1 lg:gap-2'>
                    <Button
                      size='icon'
                      variant='ghost'
                      aria-label='历史面试'
                      disabled={locked}
                      onClick={showHistory}
                    >
                      <HistoryIcon />
                    </Button>
                    <Button
                      size='icon'
                      variant='ghost'
                      aria-label='新建面试'
                      disabled={locked}
                      onClick={() => setNewOpen(true)}
                    >
                      <Plus />
                    </Button>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button
                          size='icon'
                          variant='ghost'
                          aria-label='面试选项'
                          className='h-10 rounded-md sm:h-8 sm:w-4 lg:h-10 lg:w-6'
                        >
                          <MoreVertical className='stroke-muted-foreground sm:size-5' />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align='end'>
                        <DropdownMenuLabel>
                          已完成 {session.completed_questions} 题 · 追问{' '}
                          {session.followups} 次
                        </DropdownMenuLabel>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem
                          disabled={locked}
                          onSelect={() => {
                            newInterview()
                            setNewOpen(true)
                          }}
                        >
                          清空当前对话并重新开始
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onSelect={() => setProfileExpanded(true)}
                        >
                          角色资料
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          disabled={locked}
                          onSelect={() => setProfileEditor('edit')}
                        >
                          编辑角色
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          disabled={locked}
                          onSelect={() => void deleteProfile()}
                        >
                          删除面试官
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        {active ? (
                          <DropdownMenuItem
                            disabled={
                              locked ||
                              !!work.pending ||
                              !session.messages.some(
                                (m) => m.speaker === 'student'
                              )
                            }
                            onSelect={() => void finish()}
                          >
                            结束面试
                          </DropdownMenuItem>
                        ) : report?.status === 'ready' ? (
                          <DropdownMenuItem asChild>
                            <Link
                              to='/report'
                              search={{ role, iid: session.id }}
                            >
                              查看报告
                            </Link>
                          </DropdownMenuItem>
                        ) : (
                          <DropdownMenuItem
                            disabled={locked || report?.status === 'generating'}
                            onSelect={() =>
                              void finish(report?.status === 'failed')
                            }
                          >
                            {report?.status === 'failed'
                              ? '重试生成报告'
                              : report?.status === 'generating'
                                ? '报告生成中'
                                : '生成报告'}
                          </DropdownMenuItem>
                        )}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </div>
              </>
              <div className='flex flex-1 flex-col gap-2 rounded-md px-4 pt-0 pb-4'>
                <div className='flex size-full flex-1'>
                  <div className='chat-text-container relative -me-4 flex flex-1 flex-col overflow-y-hidden'>
                    <div
                      ref={scrollRef}
                      onScroll={(e) => {
                        const el = e.currentTarget
                        nearBottom.current =
                          el.scrollHeight - el.scrollTop - el.clientHeight < 80
                      }}
                      className='chat-flex flex h-40 w-full grow flex-col justify-start gap-4 overflow-y-auto py-2 pe-4 pb-4'
                    >
                      {[...grouped.entries()].map(([day, messages]) => (
                        <Fragment key={day}>
                          <div className='text-center text-xs text-muted-foreground'>
                            {day}
                          </div>
                          {messages.map((m) => (
                            <div
                              key={m.id}
                              className={cn(
                                'chat-box w-fit min-w-0 px-3 py-2 text-base leading-[1.75] wrap-break-word [&_code]:break-words [&_ol]:list-decimal [&_ol]:ps-5 [&_pre]:max-w-full [&_pre]:overflow-x-auto [&_pre]:rounded-md [&_pre]:p-3 [&_pre]:whitespace-pre [&_pre_code]:break-normal [&_ul]:list-disc [&_ul]:ps-5',
                                m.speaker === 'student'
                                  ? 'max-w-[75%] self-end rounded-[16px_16px_0_16px] bg-secondary text-secondary-foreground'
                                  : 'max-w-[80%] self-start rounded-[16px_16px_16px_0] bg-muted/60'
                              )}
                            >
                              <ReactMarkdown remarkPlugins={[remarkGfm]}>
                                {m.text}
                              </ReactMarkdown>
                              {m.speaker === 'student' &&
                                !!m.knowledge?.length && (
                                  <details>
                                    <summary>知识引用</summary>
                                    {m.knowledge.map((source) => (
                                      <p key={source.id}>
                                        {source.title}{' '}
                                        {source.source.startsWith(
                                          'https://'
                                        ) && (
                                          <a
                                            href={source.source}
                                            target='_blank'
                                            rel='noreferrer'
                                          >
                                            来源
                                          </a>
                                        )}
                                      </p>
                                    ))}
                                  </details>
                                )}
                              <span
                                className={cn(
                                  'mt-1 block text-xs font-light text-foreground/75 italic',
                                  m.speaker === 'student' && 'text-end'
                                )}
                              >
                                {m.created_at
                                  ? new Date(
                                      m.created_at.endsWith('Z')
                                        ? m.created_at
                                        : `${m.created_at}Z`
                                    ).toLocaleTimeString([], {
                                      hour: '2-digit',
                                      minute: '2-digit',
                                    })
                                  : ''}
                              </span>
                            </div>
                          ))}
                        </Fragment>
                      ))}
                      {busy && (
                        <div className='text-center text-xs text-muted-foreground'>
                          {busy}…
                        </div>
                      )}
                      {error && <div role='alert'>{error}</div>}
                    </div>
                  </div>
                </div>
                {active && (
                  <form
                    className='flex w-full flex-none gap-2'
                    onSubmit={(e) => e.preventDefault()}
                  >
                    <div className='flex flex-1 items-center gap-2 rounded-md border border-input bg-card px-2 py-1 focus-within:ring-1 focus-within:ring-ring focus-within:outline-hidden lg:gap-4'>
                      {recording ? (
                        <>
                          <canvas
                            ref={canvasRef}
                            width={300}
                            height={35}
                            aria-label='录音波形'
                          />
                          <span>
                            {Math.floor(seconds / 60)}:
                            {String(seconds % 60).padStart(2, '0')}
                          </span>
                          <Button
                            size='icon'
                            type='button'
                            variant='ghost'
                            aria-label='取消录音'
                            onClick={() => stopRecording(true)}
                          >
                            <X />
                          </Button>
                          <Button
                            size='icon'
                            type='button'
                            aria-label='确认录音'
                            onClick={() => stopRecording(false)}
                          >
                            <Square />
                          </Button>
                        </>
                      ) : (
                        <>
                          <div className='space-x-1'>
                            <Button
                              size='icon'
                              type='button'
                              variant='ghost'
                              className='h-8 rounded-md'
                              aria-label='开始录音'
                              disabled={locked || !!work.pending}
                              onClick={() => void startRecording()}
                            >
                              <Mic
                                size={20}
                                className='stroke-muted-foreground'
                              />
                            </Button>
                          </div>
                          <label className='flex-1'>
                            <span className='sr-only'>面试回答</span>
                            <textarea
                              ref={inputRef}
                              aria-label='面试回答'
                              placeholder='Type your answer...'
                              className='h-8 w-full resize-none bg-inherit focus-visible:outline-hidden'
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
                            />
                          </label>
                          <Button
                            variant='ghost'
                            size='icon'
                            type='button'
                            onClick={() => void send(work.pending || undefined)}
                            className='hidden sm:inline-flex'
                            aria-label={work.pending ? '重试发送' : '发送回答'}
                            disabled={
                              !!busy || (!work.pending && !work.draft.trim())
                            }
                          >
                            <Send size={20} />
                          </Button>
                        </>
                      )}
                    </div>
                    <Button
                      type='button'
                      onClick={() => void send(work.pending || undefined)}
                      className='h-full sm:hidden'
                      disabled={!!busy || (!work.pending && !work.draft.trim())}
                    >
                      <Send size={18} /> {work.pending ? '重试发送' : '发送'}
                    </Button>
                  </form>
                )}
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
                  <p>转写文字已加入草稿，检查后发送。</p>
                )}
              </div>
            </div>
          ) : (
            <div
              className={cn(
                'absolute inset-0 start-full z-50 hidden w-full flex-1 flex-col border bg-background shadow-xs sm:static sm:z-auto sm:-mt-6 sm:flex sm:rounded-md',
                mobileSelected && 'inset-s-0 flex'
              )}
            >
              {selected && (
                <>
                  <div className='mb-1 flex flex-none justify-between bg-card p-4 shadow-lg sm:rounded-t-md'>
                    <div className='flex gap-3'>
                      <Button
                        size='icon'
                        variant='ghost'
                        className='-ms-2 h-full sm:hidden'
                        onClick={() => setMobileSelected(false)}
                      >
                        <ArrowLeft className='rtl:rotate-180' />
                      </Button>

                      <button
                        type='button'
                        aria-label='查看面试官详情'
                        onClick={() => setProfileExpanded(true)}
                        className='flex items-center gap-2 text-start lg:gap-4'
                      >
                        <Avatar className='size-14 lg:size-16'>
                          <AvatarImage
                            src={selected.avatar}
                            alt={selected.name}
                          />
                          <AvatarFallback>
                            {selected.name.slice(0, 1)}
                          </AvatarFallback>
                        </Avatar>
                        <div>
                          <span className='col-start-2 row-span-2 text-base font-semibold tracking-tight lg:text-lg'>
                            {selected.name}
                          </span>
                          <span className='col-start-2 row-span-2 row-start-2 line-clamp-1 block max-w-32 text-xs text-nowrap text-ellipsis text-muted-foreground lg:max-w-none lg:text-sm'>
                            {selected.identity}
                          </span>
                        </div>
                      </button>
                    </div>
                    <div className='-me-1 flex items-center gap-1 lg:gap-2'>
                      <Button
                        size='icon'
                        variant='ghost'
                        aria-label='历史面试'
                        disabled={locked}
                        onClick={showHistory}
                      >
                        <HistoryIcon />
                      </Button>
                      <Button
                        size='icon'
                        variant='ghost'
                        aria-label='新建面试'
                        disabled={locked}
                        onClick={() => setNewOpen(true)}
                      >
                        <Plus />
                      </Button>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button
                            size='icon'
                            variant='ghost'
                            aria-label='面试选项'
                            className='h-10 rounded-md sm:h-8 sm:w-4 lg:h-10 lg:w-6'
                          >
                            <MoreVertical className='stroke-muted-foreground sm:size-5' />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align='end'>
                          <DropdownMenuItem
                            onSelect={() => setProfileExpanded(true)}
                          >
                            角色资料
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            onSelect={() => setProfileEditor('edit')}
                          >
                            编辑角色
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            disabled={locked}
                            onSelect={() => void deleteProfile()}
                          >
                            删除面试官
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  </div>
                </>
              )}
              <div className='min-h-0 flex-1 overflow-y-auto'>
                <div className='flex min-h-full flex-col items-center justify-center gap-4 p-3 sm:p-4'>
                  {selected && (
                    <div className='grid w-full flex-1 items-center gap-4 lg:grid-cols-[minmax(0,1.5fr)_minmax(16rem,0.85fr)] lg:gap-6'>
                      {scenes[selected.id] && (
                        <img
                          src={scenes[selected.id]}
                          alt=''
                          className='max-h-[72vh] w-full rounded-xl object-contain'
                        />
                      )}
                      <div className='min-w-0 space-y-5'>
                        <div>
                          <p className='text-3xl font-semibold tracking-tight'>
                            {selected.name}
                          </p>
                          <p className='mt-1 text-base text-muted-foreground'>
                            {selected.identity}
                          </p>
                        </div>
                        {selected.specialties && (
                          <div className='border-t pt-4'>
                            <h3 className='text-sm font-semibold'>专项方向</h3>
                            <p className='mt-2 text-base leading-7 text-foreground/80'>
                              {selected.specialties}
                            </p>
                          </div>
                        )}
                        {interviewerDesign(selected) && (
                          <div className='border-t pt-4'>
                            <h3 className='text-sm font-semibold'>考察重点</h3>
                            <ul className='mt-2 space-y-2 text-base leading-7 text-foreground/80'>
                              {interviewerDesign(selected)?.focus.map(
                                (item) => (
                                  <li key={item}>{item}</li>
                                )
                              )}
                            </ul>
                          </div>
                        )}
                        {selected.style && (
                          <div className='border-t pt-4'>
                            <h3 className='text-sm font-semibold'>面试方式</h3>
                            <p className='mt-2 text-base leading-7 text-foreground/80'>
                              {selected.style}
                            </p>
                          </div>
                        )}
                        {selected.background && (
                          <div className='border-t pt-4'>
                            <h3 className='text-sm font-semibold'>专业经历</h3>
                            <p className='mt-2 text-base leading-7 text-foreground/80'>
                              {selected.background}
                            </p>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                  <Button
                    className='shrink-0'
                    disabled={!selected}
                    onClick={() => setNewOpen(true)}
                  >
                    开始面试
                  </Button>
                  {error && <p role='alert'>{error}</p>}
                </div>
              </div>
            </div>
          )}
        </section>
        <Dialog
          open={knowledgeApproval !== null}
          onOpenChange={(open) => {
            if (!open) setKnowledgeApproval(null)
          }}
        >
          <DialogContent className='max-h-[85vh] overflow-y-auto sm:max-w-3xl'>
            <DialogHeader>
              <DialogTitle>确认发送知识片段</DialogTitle>
            </DialogHeader>
            <p className='text-sm'>
              以下原文将与回答一起发送给
              DeepSeek，可能产生费用。请逐条核对并确认；取消会保留草稿。
            </p>
            {knowledgeApproval?.items.map((item) => (
              <label
                key={item.id}
                className='block space-y-2 rounded border p-3 text-sm'
              >
                <span className='block font-medium break-all'>
                  {item.root} / {item.path} · 第 {item.line} 行
                </span>
                <span className='block whitespace-pre-wrap'>
                  {item.content}
                </span>
                <span className='flex items-center gap-2'>
                  <input
                    type='checkbox'
                    checked={knowledgeChecked.includes(item.id)}
                    onChange={(event) =>
                      setKnowledgeChecked((old) =>
                        event.target.checked
                          ? [...old, item.id]
                          : old.filter((id) => id !== item.id)
                      )
                    }
                  />
                  确认发送此片段
                </span>
              </label>
            ))}
            <Button
              disabled={
                !knowledgeApproval?.token ||
                knowledgeChecked.length !== knowledgeApproval.items.length
              }
              onClick={() => {
                const approval = knowledgeApproval
                setKnowledgeApproval(null)
                if (approval?.token) void send(approval.pending, approval.token)
              }}
            >
              确认并发送
            </Button>
          </DialogContent>
        </Dialog>
        <Dialog open={profileExpanded} onOpenChange={setProfileExpanded}>
          <DialogContent className='max-h-[85vh] overflow-y-auto sm:max-w-3xl'>
            <DialogHeader>
              <DialogTitle>Profile</DialogTitle>
            </DialogHeader>
            <ProfileDetails profile={displayProfile} />
          </DialogContent>
        </Dialog>
        <Dialog open={newOpen} onOpenChange={setNewOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>新建面试</DialogTitle>
            </DialogHeader>
            <Select
              value={selectedId}
              onValueChange={(id) => setSelectedId(id)}
            >
              <SelectTrigger aria-label='选择面试官'>
                <SelectValue placeholder='选择面试官' />
              </SelectTrigger>
              <SelectContent>
                {profiles.map((profile) => (
                  <SelectItem key={profile.id} value={profile.id}>
                    {profile.name} · {profile.identity}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <label className='grid gap-1 text-sm'>
              面试模式
              <Select
                value={planMode}
                onValueChange={(value) =>
                  setPlanMode(value as 'full' | 'special')
                }
              >
                <SelectTrigger aria-label='面试模式'>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value='full'>完整面试</SelectItem>
                  <SelectItem value='special'>专项面试</SelectItem>
                </SelectContent>
              </Select>
            </label>
            {planMode === 'special' && (
              <label className='grid gap-1 text-sm'>
                专项范围
                <Input
                  aria-label='专项范围'
                  value={planFocus}
                  onChange={(event) => setPlanFocus(event.target.value)}
                  placeholder='输入题目中的知识标签或关键词'
                />
              </label>
            )}
            <label className='grid gap-1 text-sm'>
              题目难度
              <Select value={planDifficulty} onValueChange={setPlanDifficulty}>
                <SelectTrigger aria-label='题目难度'>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value='any'>不限</SelectItem>
                  <SelectItem value='基础'>基础</SelectItem>
                  <SelectItem value='中等'>中等</SelectItem>
                  <SelectItem value='进阶'>进阶</SelectItem>
                </SelectContent>
              </Select>
            </label>
            <label className='grid gap-1 text-sm'>
              主问题数量
              <Input
                aria-label='主问题数量'
                type='number'
                min={planMode === 'full' ? 4 : 1}
                max={20}
                value={planCount}
                onChange={(event) => setPlanCount(Number(event.target.value))}
              />
            </label>
            <p>原有面试保留在历史中。</p>
            <p>
              目标岗位：{selected?.role_id === 'cpp' ? 'C++ 后端' : 'Web 前端'}
            </p>
            <Button
              disabled={
                locked ||
                !selected ||
                (planMode === 'special' && !planFocus.trim()) ||
                planCount < (planMode === 'full' ? 4 : 1) ||
                planCount > 20
              }
              onClick={() => {
                if (selected) {
                  setRole(selected.role_id)
                  newInterview()
                  void start()
                }
              }}
            >
              开始面试
            </Button>
          </DialogContent>
        </Dialog>
        <InterviewerDialog
          open={profileEditor !== null}
          profile={profileEditor === 'edit' ? selected || null : null}
          onOpenChange={(open) => {
            if (!open) setProfileEditor(null)
          }}
          onSaved={(profile) => {
            setProfiles((old) => {
              const found = old.some((p) => p.id === profile.id)
              return found
                ? old.map((p) => (p.id === profile.id ? profile : p))
                : [...old, profile]
            })
            if (!session) {
              setSelectedId(profile.id)
              setRole(profile.role_id)
            }
          }}
        />
        <Dialog open={historyOpen} onOpenChange={setHistoryOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>历史面试 · {selected?.name}</DialogTitle>
            </DialogHeader>
            <div className='max-h-96 overflow-y-auto'>
              {history.map((item) => (
                <Button
                  key={item.id}
                  variant='ghost'
                  className='w-full justify-start'
                  onClick={() => void restore(item.id)}
                >
                  {item.created_at.slice(0, 10)} · {item.topic || '面试'} ·{' '}
                  {item.status === 'active'
                    ? '进行中'
                    : item.report_status === 'ready'
                      ? '报告已生成'
                      : item.report_status === 'failed'
                        ? '报告失败'
                        : '待生成报告'}
                </Button>
              ))}
              {!history.length && <p>暂无历史面试。</p>}
              {historyMore && (
                <Button
                  variant='ghost'
                  onClick={() => void loadHistory(history.length)}
                >
                  加载更多
                </Button>
              )}
            </div>
          </DialogContent>
        </Dialog>
      </Main>
    </>
  )
}
