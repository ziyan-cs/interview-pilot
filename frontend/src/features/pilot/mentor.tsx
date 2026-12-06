import { useEffect, useRef, useState } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Textarea } from '@/components/ui/textarea'
import { Main } from '@/components/layout/main'
import { json, request, type Interviewer } from './api'
import { toWav } from './audio'
import { PageTitle, PilotHeader } from './shared'

type Task = {
  id: string
  role_id: string
  topic: string
  status: string
  ability_status: string
  evidence: { kind: string; text: string; result: string }[]
  resources: { id: string; title: string; source: string }[]
  messages?: { speaker: string; text: string }[]
}
const mentorFocus: Record<string, string> = {
  alex: 'C++ 原理、底层技术与后端学习',
  claire: 'Web 技术栈与前端工程实践',
  victor: '系统设计、架构思维与技术取舍',
  ethan: '项目实践、工程实现与项目复盘',
  grace: '沟通表达、职业规划与面试准备',
  marcus: '工程素养、技术决策与综合能力培养',
}

export function Mentor() {
  const [role, setRole] = useState('cpp')
  const [tasks, setTasks] = useState<Task[]>([])
  const [selected, setSelected] = useState<Task | null>(null)
  const [draft, setDraft] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [profiles, setProfiles] = useState<Interviewer[]>([])
  const [mentor, setMentor] = useState('')
  const [topics, setTopics] = useState<{ id: string; topic: string }[]>([])
  const [topic, setTopic] = useState('')
  const [recording, setRecording] = useState(false)
  const [transcript, setTranscript] = useState('')
  const recorder = useRef<MediaRecorder | null>(null)
  useEffect(
    () => () => {
      const rec = recorder.current
      if (rec) {
        rec.onstop = null
        if (rec.state === 'recording') rec.stop()
        rec.stream.getTracks().forEach((track) => track.stop())
      }
    },
    []
  )
  async function transcribe(blob: Blob) {
    setBusy(true)
    setError('')
    try {
      const file = await toWav(blob)
      const data = new FormData()
      data.append('audio', file)
      const result = await request<{ text: string }>('/settings/voice-test', {
        method: 'POST',
        body: data,
      })
      setTranscript(result.text)
    } catch (e) {
      setError(e instanceof Error ? e.message : '转写失败')
    } finally {
      setBusy(false)
    }
  }
  async function toggleRecording() {
    if (recording) {
      recorder.current?.stop()
      return
    }
    let stream: MediaStream | undefined
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const activeStream = stream
      const rec = new MediaRecorder(stream)
      recorder.current = rec
      const chunks: Blob[] = []
      rec.ondataavailable = (e) => {
        if (e.data.size) chunks.push(e.data)
      }
      rec.onstop = () => {
        activeStream.getTracks().forEach((track) => track.stop())
        setRecording(false)
        void transcribe(new Blob(chunks, { type: rec.mimeType }))
      }
      rec.start()
      setRecording(true)
    } catch (e) {
      stream?.getTracks().forEach((track) => track.stop())
      setError(e instanceof Error ? e.message : '无法使用麦克风')
    }
  }
  function load(id: string) {
    return request<Task>(`/coach/tasks/${id}`).then(setSelected)
  }
  function refresh() {
    return request<Task[]>(`/coach/tasks?role_id=${role}`).then(setTasks)
  }
  useEffect(() => {
    setSelected(null)
    setMentor('')
    refresh().catch((e) => setError(e.message))
    request<{ id: string; topic: string }[]>(`/coach/topics?role_id=${role}`)
      .then((items) => {
        setTopics(items)
        setTopic(items[0]?.id || '')
      })
      .catch((e) => setError(e.message))
    request<Interviewer[]>('/interviewers')
      .then((all) => {
        const matching = all.filter((p) => p.role_id === role)
        setProfiles(matching)
        setMentor(matching[0]?.id || '')
      })
      .catch((e) => setError(e.message))
  }, [role]) // eslint-disable-line react-hooks/exhaustive-deps
  async function start() {
    try {
      const t = await request<Task>(
        '/coach/tasks',
        json({ role_id: role, question_id: topic })
      )
      await refresh()
      await load(t.id)
    } catch (e) {
      setError(e instanceof Error ? e.message : '创建失败')
    }
  }
  async function send() {
    if (!selected || !draft.trim()) return
    setBusy(true)
    setError('')
    try {
      await request(
        `/coach/tasks/${selected.id}/turn`,
        json({
          text: draft,
          mode: selected.status === 'retest' ? 'retest' : 'practice',
          interviewer_id: mentor,
        })
      )
      setDraft('')
      await load(selected.id)
      await refresh()
    } catch (e) {
      setError(e instanceof Error ? e.message : '发送失败')
      await load(selected.id)
    } finally {
      setBusy(false)
    }
  }
  async function retest() {
    if (!selected) return
    setBusy(true)
    setError('')
    try {
      await request(
        `/coach/tasks/${selected.id}/retest`,
        json({ interviewer_id: mentor })
      )
      await load(selected.id)
      await refresh()
    } catch (e) {
      setError(e instanceof Error ? e.message : '复测失败')
    } finally {
      setBusy(false)
    }
  }
  return (
    <>
      <PilotHeader section='Mentor' />
      <Main>
        <div className='mb-5 flex items-center justify-between'>
          <PageTitle>Mentor</PageTitle>
          <select
            aria-label='目标岗位'
            className='rounded border bg-background p-2 text-sm'
            value={role}
            onChange={(e) => setRole(e.target.value)}
          >
            <option value='cpp'>C++ 后端</option>
            <option value='web'>Web 前端</option>
          </select>
        </div>
        {error && (
          <p role='alert' className='mb-4 text-destructive'>
            {error}
          </p>
        )}
        <div className='grid gap-4 lg:grid-cols-[20rem_1fr]'>
          <Card>
            <CardHeader>
              <CardTitle>训练任务</CardTitle>
            </CardHeader>
            <CardContent className='space-y-2'>
              <select
                aria-label='训练主题'
                className='w-full rounded border bg-background p-2 text-sm'
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
              >
                {topics.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.topic}
                  </option>
                ))}
              </select>
              <Button variant='outline' disabled={!topic} onClick={start}>
                开始初始练习
              </Button>
              {tasks.length === 0 && (
                <p className='text-sm text-muted-foreground'>
                  暂无训练任务。可以选择主题开始练习，也可在面试报告生成后查看关联的知识缺口。
                </p>
              )}
              {tasks.map((t) => (
                <Button
                  key={t.id}
                  variant={selected?.id === t.id ? 'secondary' : 'ghost'}
                  className='h-auto w-full justify-start text-left whitespace-normal'
                  onClick={() => load(t.id).catch((e) => setError(e.message))}
                >
                  <span>
                    {t.topic}
                    <br />
                    <small>{t.ability_status}</small>
                  </span>
                </Button>
              ))}
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>{selected?.topic || '选择一项训练'}</CardTitle>
            </CardHeader>
            <CardContent className='space-y-4'>
              {selected && (
                <>
                  <label className='text-sm'>
                    导师：{' '}
                    <select
                      className='rounded border bg-background p-2'
                      value={mentor}
                      onChange={(e) => setMentor(e.target.value)}
                    >
                      {profiles.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} · {mentorFocus[p.id] || p.identity}
                        </option>
                      ))}
                    </select>
                  </label>
                  <div className='text-sm text-muted-foreground'>
                    状态：{selected.ability_status}
                  </div>
                  <div className='space-y-2'>
                    {selected.evidence
                      .filter((e) => e.kind === 'gap')
                      .map((e, i) => (
                        <div key={i} className='rounded border p-3 text-sm'>
                          <b>面试依据</b>
                          <p>{e.text}</p>
                          <p>{e.result}</p>
                        </div>
                      ))}
                  </div>
                  <div className='text-sm'>
                    相关资料：
                    {selected.resources.length
                      ? selected.resources.map((r) => r.title).join('、')
                      : '暂无匹配资料'}
                  </div>
                  <div className='max-h-96 space-y-3 overflow-auto'>
                    {selected.messages?.map((m, i) => (
                      <div
                        key={i}
                        className='rounded border p-3 text-sm whitespace-pre-wrap'
                      >
                        <b>{m.speaker === 'student' ? '我' : 'Mentor'}</b>
                        <ReactMarkdown remarkPlugins={[remarkGfm]}>
                          {m.text}
                        </ReactMarkdown>
                      </div>
                    ))}
                  </div>
                  <Textarea
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    placeholder={
                      selected.status === 'retest'
                        ? '回答复测问题'
                        : '输入你的问题或练习回答'
                    }
                  />
                  {transcript && (
                    <div className='space-y-2'>
                      <label className='text-sm'>转写预览（可编辑）</label>
                      <Textarea
                        value={transcript}
                        onChange={(e) => setTranscript(e.target.value)}
                      />
                      <Button
                        variant='outline'
                        onClick={() => {
                          setDraft((old) =>
                            old ? `${old}\n${transcript}` : transcript
                          )
                          setTranscript('')
                        }}
                      >
                        加入草稿
                      </Button>
                    </div>
                  )}
                  <div className='flex gap-2'>
                    <Button
                      variant='outline'
                      disabled={busy}
                      onClick={toggleRecording}
                    >
                      {recording ? '结束录音' : '录音'}
                    </Button>
                    <label className='cursor-pointer rounded-md border px-3 py-2 text-sm'>
                      上传音频
                      <input
                        type='file'
                        accept='audio/*'
                        className='sr-only'
                        disabled={busy || recording}
                        onChange={(e) => {
                          const file = e.target.files?.[0]
                          if (file) void transcribe(file)
                          e.target.value = ''
                        }}
                      />
                    </label>
                    <Button
                      disabled={busy || recording || !mentor || !draft.trim()}
                      onClick={send}
                    >
                      发送
                    </Button>
                    <Button
                      variant='outline'
                      disabled={
                        busy ||
                        recording ||
                        !mentor ||
                        selected.status !== 'practicing'
                      }
                      onClick={retest}
                    >
                      开始独立复测
                    </Button>
                  </div>
                </>
              )}
            </CardContent>
          </Card>
        </div>
      </Main>
    </>
  )
}
