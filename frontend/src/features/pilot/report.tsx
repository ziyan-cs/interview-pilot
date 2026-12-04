import { useEffect, useState } from 'react'
import { useSearch } from '@tanstack/react-router'
import { Button } from '@/components/ui/button'
import { Main } from '@/components/layout/main'
import { type Report as ReportResult, type Session, request } from './api'
import { roles } from './demo-data'
import { PilotHeader } from './shared'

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
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [session, setSession] = useState<Session | null>(null)
  useEffect(() => {
    let live = true
    setResult(null)
    setSession(null)
    setError('')
    if (iid)
      void request<Session>(`/interviews/${encodeURIComponent(iid)}`)
        .then((s) => {
          if (live) setSession(s)
        })
        .catch(() => {})
    if (iid)
      request<ReportResult>(`/interviews/${encodeURIComponent(iid)}/report`)
        .then((r) => {
          if (live) setResult(r)
        })
        .catch((e: unknown) => {
          if (live) setError(e instanceof Error ? e.message : '加载失败')
        })
    return () => {
      live = false
    }
  }, [iid])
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
  const data = result?.report
  return (
    <>
      <PilotHeader section='评估报告' />
      <Main className='max-w-4xl'>
        <h1 className='text-2xl font-semibold'>评估报告</h1>
        <p className='mt-1 text-sm text-muted-foreground'>
          {iid
            ? `${roles.find((r) => r.id === session?.role_id)?.name || '岗位面试'} · 已完成 ${session?.completed_questions ?? '—'} 题`
            : '请从总览、成长中心或已结束的面试进入报告。'}
        </p>
        {error && (
          <p role='alert' className='mt-4 text-sm text-destructive'>
            {error}
          </p>
        )}
        {result && !data && (
          <div className='mt-8 text-sm'>
            报告状态：{result.status}
            {result.error && (
              <p className='mt-2 text-destructive'>{result.error}</p>
            )}
            {result.status === 'failed' && (
              <Button
                className='mt-3'
                disabled={busy}
                onClick={() => void retry()}
              >
                {busy ? '生成中…' : '重试生成报告'}
              </Button>
            )}
            {result.status === 'pending' && (
              <p className='mt-2 text-muted-foreground'>
                请回到面试工作台，主动生成报告。
              </p>
            )}
          </div>
        )}
        {data && (
          <>
            <div className='mt-6 border-y py-5'>
              <div className='text-sm text-muted-foreground'>
                综合评分 · 标准 {result?.rubric_version}
              </div>
              <div className='mt-1 text-4xl font-semibold'>
                {data.overall_score}
                <span className='ml-1 text-sm font-normal text-muted-foreground'>
                  / 100
                </span>
              </div>
              <p className='mt-2 text-xs text-muted-foreground'>
                {data.notice}
              </p>
            </div>
            <h2 className='mt-6 font-semibold'>维度分析与回答证据</h2>
            <div className='mt-2 divide-y'>
              {(Object.keys(names) as (keyof typeof names)[]).map((key) => (
                <section className='py-4' key={key}>
                  <div className='flex justify-between'>
                    <h3 className='font-medium'>{names[key]}</h3>
                    <span>{data[key].score} 分</span>
                  </div>
                  <div className='mt-2 h-2 rounded bg-muted'>
                    <div
                      className='h-2 rounded bg-primary'
                      style={{ width: `${data[key].score}%` }}
                    />
                  </div>
                  <p className='mt-1 text-sm leading-7 text-muted-foreground'>
                    {data[key].analysis}
                  </p>
                  <details className='mt-2 text-xs text-muted-foreground'>
                    <summary className='cursor-pointer'>查看回答证据</summary>
                    {data[key].evidence_ids.map((id) => (
                      <div
                        className='mt-2 rounded border p-2 whitespace-pre-wrap'
                        key={id}
                      >
                        <span>回答证据</span>
                        <p className='mt-1 text-foreground'>
                          {session?.messages.find(
                            (m) => m.id === id && m.speaker === 'student'
                          )?.text || '回答内容不可用'}
                        </p>
                      </div>
                    ))}
                  </details>
                </section>
              ))}
            </div>
            <div className='grid gap-6 border-t pt-5 md:grid-cols-2'>
              {(
                [
                  ['优势', data.strengths],
                  ['技术问题', data.technical_errors],
                  ['知识缺口', data.knowledge_gaps],
                  ['改进建议', data.improvements],
                  ['学习任务', data.learning_tasks],
                ] as [string, string[]][]
              ).map(([title, items]) => (
                <section key={title}>
                  <h2 className='font-semibold'>{title}</h2>
                  <ul className='mt-2 list-inside list-disc space-y-1 text-sm text-muted-foreground'>
                    {items.length ? (
                      items.map((item, i) => <li key={i}>{item}</li>)
                    ) : (
                      <li>暂无</li>
                    )}
                  </ul>
                </section>
              ))}
            </div>
            <details className='mt-6 border-t pt-4 text-sm'>
              <summary className='cursor-pointer font-medium'>
                知识引用（{data.knowledge_evidence.length}）
              </summary>
              {data.knowledge_evidence.map((s) => (
                <div className='mt-3' key={s.id}>
                  <p>
                    {s.title} ·{' '}
                    {s.source.startsWith('https://') ? (
                      <a
                        className='text-primary underline'
                        href={s.source}
                        target='_blank'
                        rel='noreferrer'
                      >
                        查看来源
                      </a>
                    ) : (
                      s.source
                    )}
                  </p>
                  <p className='whitespace-pre-wrap text-muted-foreground'>
                    {s.content}
                  </p>
                </div>
              ))}
            </details>
            {!!data.voice_observations?.length && (
              <section className='mt-6 border-t pt-4'>
                <h2 className='font-semibold'>语音表达统计</h2>
                {data.voice_observations.map((item, i) => (
                  <p key={i} className='mt-2 text-sm'>
                    录音时长：{String(item.duration_seconds ?? '不可用')} 秒 ·
                    内部停顿：{String(item.internal_pause_count ?? '不可用')} 次
                    · 每分钟汉字数：
                    {String(item.han_characters_per_minute ?? '不可用')}
                  </p>
                ))}
                <p className='mt-2 text-xs text-muted-foreground'>
                  统计受噪声影响，汉字速率包含停顿且不计英文；情绪、清晰度与自信度尚不可可靠评估。
                </p>
              </section>
            )}
          </>
        )}
      </Main>
    </>
  )
}
