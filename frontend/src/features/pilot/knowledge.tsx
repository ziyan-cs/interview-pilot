import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Main } from '@/components/layout/main'
import { type Source, request } from './api'
import { roles, type RoleId } from './demo-data'
import { PilotHeader } from './shared'

export function Knowledge() {
  const [role, setRole] = useState<RoleId>('cpp')
  const [query, setQuery] = useState('')
  const [items, setItems] = useState<Source[]>([])
  const [searched, setSearched] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function search() {
    if (!query.trim()) return
    setBusy(true)
    setError('')
    try {
      setItems(
        await request<Source[]>(
          `/knowledge/search?role_id=${role}&q=${encodeURIComponent(query)}&limit=10`
        )
      )
      setSearched(true)
    } catch (e) {
      setItems([])
      setError(e instanceof Error ? e.message : '检索失败')
    } finally {
      setBusy(false)
    }
  }
  return (
    <>
      <PilotHeader section='岗位知识库' />
      <Main>
        <h1 className='text-2xl font-semibold'>岗位知识库</h1>
        <p className='mt-1 text-sm text-muted-foreground'>
          按岗位检索后端实际收录的资料。
        </p>
        <form
          className='mt-5 flex flex-wrap gap-2'
          onSubmit={(e) => {
            e.preventDefault()
            void search()
          }}
        >
          <Input
            aria-label='搜索知识'
            className='max-w-sm'
            placeholder='搜索知识点'
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <select
            aria-label='选择岗位'
            className='rounded-md border bg-background px-3 text-sm'
            value={role}
            onChange={(e) => {
              setRole(e.target.value as RoleId)
              setItems([])
              setSearched(false)
            }}
          >
            {roles.map((r) => (
              <option value={r.id} key={r.id}>
                {r.name}
              </option>
            ))}
          </select>
          <Button disabled={busy || !query.trim()}>
            {busy ? '检索中…' : '搜索'}
          </Button>
        </form>
        {error && (
          <p role='alert' className='mt-3 text-sm text-destructive'>
            {error}
          </p>
        )}
        <div className='mt-5 rounded-md border'>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>资料</TableHead>
                <TableHead>来源</TableHead>
                <TableHead>内容</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((s) => (
                <TableRow key={s.id}>
                  <TableCell className='font-medium'>{s.title}</TableCell>
                  <TableCell>{s.source}</TableCell>
                  <TableCell>
                    <details>
                      <summary className='cursor-pointer'>查看片段</summary>
                      <p className='mt-2 whitespace-pre-wrap text-muted-foreground'>
                        {s.content}
                      </p>
                    </details>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
        {!items.length && (
          <p className='py-10 text-center text-sm text-muted-foreground'>
            {error
              ? '检索不可用'
              : searched
                ? '没有匹配的资料'
                : '输入关键词开始检索'}
          </p>
        )}
      </Main>
    </>
  )
}
