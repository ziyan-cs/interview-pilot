import { useEffect, useState } from 'react'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Main } from '@/components/layout/main'
import { type Interviewer, request } from './api'
import { InterviewerDialog } from './interviewer-dialog'
import { PageTitle, PilotHeader } from './shared'

export function Interviewers() {
  const [profiles, setProfiles] = useState<Interviewer[]>([])
  const [edit, setEdit] = useState<Interviewer | 'new' | null>(null)
  const [error, setError] = useState('')
  async function refresh() {
    try {
      setProfiles(await request<Interviewer[]>('/interviewers'))
    } catch (e) {
      setError(e instanceof Error ? e.message : '加载失败')
    }
  }
  useEffect(() => {
    void refresh()
  }, [])
  async function remove(profile: Interviewer) {
    if (!window.confirm(`删除 ${profile.name}？已有面试和角色快照会保留。`))
      return
    try {
      await request(`/interviewers/${encodeURIComponent(profile.id)}`, {
        method: 'DELETE',
      })
      await refresh()
    } catch (e) {
      setError(e instanceof Error ? e.message : '删除失败')
    }
  }
  return (
    <>
      <PilotHeader section='' />
      <Main>
        <div className='flex items-start justify-between gap-4'>
          <PageTitle>Interviewers</PageTitle>
          <Button onClick={() => setEdit('new')}>新增面试官</Button>
        </div>
        {error && (
          <p role='alert' className='text-destructive'>
            {error}
          </p>
        )}
        <div className='mt-4 overflow-hidden rounded-md border'>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>面试官</TableHead>
                <TableHead>职业身份</TableHead>
                <TableHead>岗位</TableHead>
                <TableHead>专项</TableHead>
                <TableHead>操作</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {profiles.map((p) => (
                <TableRow key={p.id}>
                  <TableCell>
                    <div className='flex items-center gap-2'>
                      <Avatar>
                        <AvatarImage src={p.avatar} alt={p.name} />
                        <AvatarFallback>{p.name.slice(0, 1)}</AvatarFallback>
                      </Avatar>
                      {p.name}
                    </div>
                  </TableCell>
                  <TableCell>{p.identity}</TableCell>
                  <TableCell>
                    {p.role_id === 'cpp' ? 'C++ 后端' : 'Web 前端'}
                  </TableCell>
                  <TableCell>{p.specialties}</TableCell>
                  <TableCell>
                    <Button
                      variant='ghost'
                      size='sm'
                      onClick={() => setEdit(p)}
                    >
                      查看 / 编辑
                    </Button>
                    <Button
                      variant='ghost'
                      size='sm'
                      onClick={() => void remove(p)}
                    >
                      删除
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
        <InterviewerDialog
          open={edit !== null}
          profile={edit && edit !== 'new' ? edit : null}
          onOpenChange={(open) => {
            if (!open) setEdit(null)
          }}
          onSaved={() => void refresh()}
        />
      </Main>
    </>
  )
}
