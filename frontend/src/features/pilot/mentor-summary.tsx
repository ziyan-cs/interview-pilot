import { useEffect, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { request } from './api'

type Item = {
  id: string
  topic: string
  status: string
  ability_status: string
  role_id: string
}
export function MentorSummary({ role }: { role: string }) {
  const [items, setItems] = useState<Item[]>([])
  const [error, setError] = useState(false)
  useEffect(() => {
    let active = true
    const roles = role === 'all' ? ['cpp', 'web'] : [role]
    setError(false)
    Promise.all(
      roles.map((id) => request<Item[]>(`/coach/tasks?role_id=${id}`))
    )
      .then((results) => {
        if (active) setItems(results.flat())
      })
      .catch(() => {
        if (active) {
          setItems([])
          setError(true)
        }
      })
    return () => {
      active = false
    }
  }, [role])
  const pending = items.filter((t) => t.status !== 'passed')
  return (
    <div className='my-4 rounded-lg border p-4 text-sm'>
      <div className='font-medium'>训练概况</div>
      {error ? (
        <p>无法加载训练任务。</p>
      ) : pending.length ? (
        <p className='mt-1'>
          待训练 {pending.length} 项 · 下一项：{pending[0].topic}（
          {pending[0].ability_status}）
        </p>
      ) : (
        <p className='mt-1'>暂无待训练事项，可以直接与 Mentor 交流。</p>
      )}
      {pending[0] && (
        <a
          href={`/mentor?role=${encodeURIComponent(pending[0].role_id)}&task=${encodeURIComponent(pending[0].id)}`}
          className='mt-1 inline-block underline'
        >
          继续此项训练
        </a>
      )}
      {items
        .filter((item) => item.status === 'passed')
        .map((item) => (
          <p key={item.id} className='mt-1'>
            本次复测通过：{item.topic} ·{' '}
            <a
              className='underline'
              href={`/mentor?role=${encodeURIComponent(item.role_id)}&task=${encodeURIComponent(item.id)}`}
            >
              查看依据
            </a>
          </p>
        ))}
      <Link to='/mentor' className='mt-1 inline-block underline'>
        查看训练与证据
      </Link>
    </div>
  )
}
