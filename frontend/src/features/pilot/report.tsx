import { useEffect, useState } from 'react'
import { useSearch } from '@tanstack/react-router'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Main } from '@/components/layout/main'
import { type Report as ReportResult, type Session, request } from './api'
import { type History } from './dashboard'
import { roles } from './demo-data'
import { ReportsTable } from './reports-table'
import { PageTitle, PilotHeader } from './shared'
import { allHistory } from './statistics'

const names = {
  technical_correctness: '技术正确性',
  depth: '回答深度',
  logic: '逻辑结构',
  relevance: '岗位相关性',
  expression: '文字表达',
} as const
export function Report() {
  const { iid } = useSearch({ from: '/_authenticated/report/' })
  const [result, setResult] = useState<ReportResult | null>(null)
  const [session, setSession] = useState<Session | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [history, setHistory] = useState<History[]>([])
  const [revision, setRevision] = useState(0)
  const [training, setTraining] = useState<
    { id: string; topic: string; role_id: string }[]
  >([])
  useEffect(() => {
    setTraining([])
    if (!iid || !session?.role_id || result?.status !== 'ready') return
    let live = true
    request<{ id: string; topic: string; role_id: string }[]>(
      `/coach/tasks?role_id=${encodeURIComponent(session.role_id)}&interview_id=${encodeURIComponent(iid)}`
    )
      .then((items) => {
        if (live) setTraining(items)
      })
      .catch(() => {
        if (live) setTraining([])
      })
    return () => {
      live = false
    }
  }, [iid, session?.role_id, result?.status])
  useEffect(() => {
    let live = true
    setResult(null)
    setSession(null)
    if (!iid) {
      void allHistory()
        .then((rows) => {
          if (live) setHistory(rows.filter((row) => row.status !== 'active'))
        })
        .catch(() => {
          if (live) setError('无法加载报告列表。')
        })
    }
    if (iid) {
      void request<Session>(`/interviews/${encodeURIComponent(iid)}`)
        .then((x) => {
          if (live) setSession(x)
        })
        .catch(() => {})
      void request<ReportResult>(
        `/interviews/${encodeURIComponent(iid)}/report`
      )
        .then((x) => {
          if (live) setResult(x)
        })
        .catch((e: unknown) => {
          if (live) setError(e instanceof Error ? e.message : '加载失败')
        })
    }
    return () => {
      live = false
    }
  }, [iid, revision])
  async function retry() {
    if (!iid) return
    setBusy(true)
    setError('')
    try {
      setResult(
        await request<ReportResult>(
          `/interviews/${encodeURIComponent(iid)}/report/retry`,
          { method: 'POST' }
        )
      )
    } catch (e) {
      setError(e instanceof Error ? e.message : '重试失败')
    } finally {
      setBusy(false)
    }
  }
  async function generate(row: History) {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      await request(
        `/interviews/${encodeURIComponent(row.id)}/${row.report_status === 'failed' ? 'report/retry' : 'finish'}`,
        { method: 'POST' }
      )
    } catch (e) {
      setError(e instanceof Error ? e.message : '生成失败')
    } finally {
      setBusy(false)
      setRevision((n) => n + 1)
    }
  }
  const data = result?.report
  const groups = [...new Set(session?.messages.map((m) => m.question_id) || [])]
  const dimensions = Object.keys(names) as (keyof typeof names)[]
  return (
    <>
      <PilotHeader section='Reports' />
      <Main>
        <PageTitle>Reports</PageTitle>
        {data && (
          <div className='mt-3 flex flex-wrap gap-2'>
            {training.length ? (
              training.map((t) => (
                <Button key={t.id} asChild variant='outline'>
                  <a
                    href={`/mentor?role=${encodeURIComponent(t.role_id)}&task=${encodeURIComponent(t.id)}`}
                  >
                    针对性练习：{t.topic}
                  </a>
                </Button>
              ))
            ) : (
              <span className='text-sm text-muted-foreground'>
                暂无可关联的训练任务
              </span>
            )}
          </div>
        )}
        {!iid && (
          <div className='mt-4'>
            <ReportsTable
              data={history}
              onGenerate={(row) => void generate(row)}
            />
          </div>
        )}
        {error && (
          <p role='alert' className='text-destructive'>
            {error}
          </p>
        )}
        {result && !data && (
          <div className='mt-4'>
            报告状态：{result.status}
            {result.error && <p>{result.error}</p>}
            {result.status === 'failed' && (
              <Button disabled={busy} onClick={() => void retry()}>
                重试
              </Button>
            )}
          </div>
        )}
        {data && (
          <div className='mt-4 space-y-4'>
            <Card>
              <CardHeader>
                <CardTitle>Summary</CardTitle>
              </CardHeader>
              <CardContent>
                <p>
                  {session?.interviewer_snapshot?.name || '面试官未记录'} ·{' '}
                  {roles.find((r) => r.id === session?.role_id)?.name ||
                    '岗位未知'}{' '}
                  · {session?.finished_at?.slice(0, 10) || '日期不可用'} · 完成{' '}
                  {session?.completed_questions ?? '—'} /{' '}
                  {session?.question_total ?? 4} 题 · 评分版本{' '}
                  {result?.rubric_version}
                </p>
                <p className='mt-3 text-3xl font-semibold'>
                  {data.overall_score}{' '}
                  <span className='text-sm font-normal'>/ 100</span>
                </p>
                <p className='mt-2 text-xs text-muted-foreground'>
                  {data.notice}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>Competency Profile</CardTitle>
              </CardHeader>
              <CardContent className='space-y-4'>
                {dimensions.map((k) => (
                  <div key={k}>
                    <div className='flex justify-between text-sm'>
                      <span>{names[k]}</span>
                      <span>{data[k].score} 分</span>
                    </div>
                    <div className='mt-2 h-2 rounded bg-muted'>
                      <div
                        className='h-2 rounded bg-primary'
                        style={{ width: `${data[k].score}%` }}
                      />
                    </div>
                    <p className='mt-2 text-sm text-muted-foreground'>
                      {data[k].analysis}
                    </p>
                  </div>
                ))}
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>Performance Analysis</CardTitle>
              </CardHeader>
              <CardContent className='space-y-3'>
                {(
                  [
                    ['优势', data.strengths],
                    ['技术问题', data.technical_errors],
                    ['知识缺口', data.knowledge_gaps],
                  ] as [string, string[]][]
                ).map(([n, v]) => (
                  <details key={n}>
                    <summary>
                      {n}（{v.length}）
                    </summary>
                    <ul className='list-inside list-disc text-sm'>
                      {v.map((x, i) => (
                        <li key={i}>{x}</li>
                      ))}
                    </ul>
                  </details>
                ))}
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>Question Review</CardTitle>
              </CardHeader>
              <CardContent className='space-y-3'>
                {groups.map((id, index) => {
                  const messages =
                    session?.messages.filter((m) => m.question_id === id) || []
                  const answers = messages.filter(
                    (m) => m.speaker === 'student'
                  )
                  return (
                    <details key={id}>
                      <summary>
                        第 {index + 1} 题 ·{' '}
                        {messages.find((m) => m.speaker === 'assistant')
                          ?.text || '题目不可用'}
                      </summary>
                      <div className='space-y-2 py-2 text-sm'>
                        {messages.map((m) => (
                          <p className='whitespace-pre-wrap' key={m.id}>
                            <strong>
                              {m.speaker === 'student' ? '回答：' : '面试官：'}
                            </strong>
                            {m.text}
                          </p>
                        ))}
                        {dimensions
                          .filter((k) =>
                            data[k].evidence_ids.some((eid) =>
                              answers.some((m) => m.id === eid)
                            )
                          )
                          .map((k) => (
                            <p key={k}>
                              {names[k]}：{data[k].analysis}
                            </p>
                          ))}
                        {!answers.length && <p>未回答，暂无评价。</p>}
                      </div>
                    </details>
                  )
                })}
                {!session && <p>会话内容不可用。</p>}
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>Voice Analysis</CardTitle>
              </CardHeader>
              <CardContent>
                {data.voice_observations?.length ? (
                  data.voice_observations.map((x, i) => (
                    <p className='text-sm' key={i}>
                      时长 {String(x.duration_seconds ?? '不可用')} 秒 · 停顿{' '}
                      {String(x.internal_pause_count ?? '不可用')} 次 ·
                      汉字/分钟{' '}
                      {String(x.han_characters_per_minute ?? '不可用')}
                    </p>
                  ))
                ) : (
                  <p className='text-sm'>暂无语音统计。</p>
                )}
                <p className='mt-2 text-xs text-muted-foreground'>
                  统计受环境影响；情绪、清晰度和自信度不可可靠评估。
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>Learning Plan</CardTitle>
              </CardHeader>
              <CardContent>
                {(
                  [
                    ['改进建议', data.improvements],
                    ['学习任务', data.learning_tasks],
                  ] as [string, string[]][]
                ).map(([n, v]) => (
                  <details key={n}>
                    <summary>
                      {n}（{v.length}）
                    </summary>
                    <ul className='list-inside list-disc text-sm'>
                      {v.map((x, i) => (
                        <li key={i}>{x}</li>
                      ))}
                    </ul>
                  </details>
                ))}
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>References</CardTitle>
              </CardHeader>
              <CardContent>
                {data.knowledge_evidence.map((s) => (
                  <details key={s.id}>
                    <summary>
                      {s.title}
                      {s.usage === 'interview_only' ? '（面试引用）' : ''}
                    </summary>
                    {s.usage === 'interview_only' && (
                      <p className='text-xs text-muted-foreground'>
                        该片段用于面试追问，未发送给报告模型。
                      </p>
                    )}
                    <p className='text-sm whitespace-pre-wrap'>{s.content}</p>
                    {s.document_path && (
                      <p className='text-xs'>
                        {s.document_path} · 第 {s.line} 行
                      </p>
                    )}
                    {s.source.startsWith('https://') ? (
                      <a
                        className='text-sm underline'
                        href={s.source}
                        target='_blank'
                        rel='noreferrer'
                      >
                        查看来源
                      </a>
                    ) : (
                      <p className='text-xs'>{s.source}</p>
                    )}
                  </details>
                ))}
              </CardContent>
            </Card>
          </div>
        )}
      </Main>
    </>
  )
}
