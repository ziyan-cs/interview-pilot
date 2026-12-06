import { useEffect, useState } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Textarea } from '@/components/ui/textarea'
import { json, request } from './api'

type Conversation = {
  id: string
  created_at: string
  messages: { id: string; speaker: string; text: string }[]
}
export function MentorChat({ role, mentor }: { role: string; mentor: string }) {
  const [conversations, setConversations] = useState<Conversation[]>([])
  const [active, setActive] = useState<Conversation | null>(null)
  const [draft, setDraft] = useState('')
  const [direction, setDirection] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  function history() {
    return request<Conversation[]>(
      `/mentor/conversations?interviewer_id=${encodeURIComponent(mentor)}`
    ).then(setConversations)
  }
  useEffect(() => {
    setActive(null)
    if (mentor) history().catch((e) => setError(e.message))
  }, [mentor]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    request<{ role_id: string; direction: string } | null>('/mentor/goal')
      .then((goal) =>
        setDirection(goal?.role_id === role ? goal.direction : '')
      )
      .catch((e) => setError(e.message))
  }, [role])
  async function create() {
    const item = await request<Conversation>(
      '/mentor/conversations',
      json({ interviewer_id: mentor, role_id: role })
    )
    setActive(item)
    await history()
    return item
  }
  async function send() {
    if (!draft.trim() || !mentor) return
    setBusy(true)
    setError('')
    let current = active
    try {
      if (!current) current = await create()
      const result = await request<Conversation>(
        `/mentor/conversations/${current.id}/turn`,
        json({ text: draft })
      )
      setActive(result)
      setDraft('')
      await history()
    } catch (e) {
      setError(e instanceof Error ? e.message : '发送失败')
      if (current)
        await request<Conversation>(`/mentor/conversations/${current.id}`).then(
          setActive
        )
    } finally {
      setBusy(false)
    }
  }
  async function remove(id: string) {
    if (!window.confirm('删除这段导师对话？此操作不可撤销。')) return
    try {
      await request(`/mentor/conversations/${id}`, { method: 'DELETE' })
      if (active?.id === id) setActive(null)
      await history()
    } catch (e) {
      setError(e instanceof Error ? e.message : '删除失败')
    }
  }
  async function saveGoal() {
    try {
      await request('/mentor/goal', {
        ...json({ role_id: role, direction }),
        method: 'PUT',
      })
      setError('学习目标已保存。')
    } catch (e) {
      setError(e instanceof Error ? e.message : '保存失败')
    }
  }
  return (
    <Card>
      <CardHeader>
        <CardTitle>导师交流</CardTitle>
      </CardHeader>
      <CardContent className='space-y-4'>
        <div className='flex gap-2'>
          <input
            aria-label='学习方向'
            className='w-full rounded border bg-background p-2 text-sm'
            value={direction}
            onChange={(e) => setDirection(e.target.value)}
            placeholder='学习方向或目标（可选）'
          />
          <Button variant='outline' onClick={saveGoal}>
            保存目标
          </Button>
        </div>
        <div className='flex flex-wrap gap-2'>
          <Button
            variant='outline'
            disabled={!mentor || busy}
            onClick={() => {
              setActive(null)
              setDraft('')
            }}
          >
            新对话
          </Button>
          {conversations.map((c) => (
            <span
              key={c.id}
              className='inline-flex items-center rounded border'
            >
              <Button variant='ghost' size='sm' onClick={() => setActive(c)}>
                {c.messages
                  .find((m) => m.speaker === 'student')
                  ?.text.slice(0, 20) || '新对话'}
              </Button>
              <Button
                variant='ghost'
                size='sm'
                aria-label='删除对话'
                onClick={() => remove(c.id)}
              >
                ×
              </Button>
            </span>
          ))}
        </div>
        {error && (
          <p role='status' className='text-sm'>
            {error}
          </p>
        )}
        <div className='max-h-96 space-y-3 overflow-auto'>
          {active?.messages.map((m) => (
            <div key={m.id} className='rounded border p-3 text-sm'>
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
          placeholder='直接提出技术问题，讨论目标或项目经历'
        />
        <Button disabled={busy || !mentor || !draft.trim()} onClick={send}>
          发送
        </Button>
      </CardContent>
    </Card>
  )
}
