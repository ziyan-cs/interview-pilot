import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { type Interviewer, json, request } from './api'

type Fields = Omit<Interviewer, 'id' | 'builtin'>
const blank: Fields = {
  name: '',
  identity: '',
  role_id: 'cpp',
  avatar: '/avatars/interviewers/alex.png',
  company: '',
  background: '',
  specialties: '',
  style: '',
  difficulty: '标准',
}
const avatars = ['alex', 'claire', 'victor', 'ethan', 'grace', 'marcus']
const avatarNames = ['陈远', '林清', '周衡', '许程', '苏宁', '沈毅']
export function InterviewerDialog({
  open,
  onOpenChange,
  profile,
  onSaved,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  profile: Interviewer | null
  onSaved: (profile: Interviewer) => void
}) {
  const [fields, setFields] = useState<Fields>(blank)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    if (open) {
      if (profile) {
        const { id: _id, builtin: _builtin, ...data } = profile
        setFields(data)
      } else setFields(blank)
      setError('')
    }
  }, [open, profile])
  const set = (name: keyof Fields, value: string) =>
    setFields((old) => ({ ...old, [name]: value }))
  async function save() {
    setBusy(true)
    setError('')
    try {
      const options = json(fields)
      const result = await request<Interviewer>(
        profile
          ? `/interviewers/${encodeURIComponent(profile.id)}`
          : '/interviewers',
        { ...options, method: profile ? 'PUT' : 'POST' }
      )
      onSaved(result)
      onOpenChange(false)
    } catch (e) {
      setError(e instanceof Error ? e.message : '保存失败')
    } finally {
      setBusy(false)
    }
  }
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className='max-h-[90vh] overflow-y-auto sm:max-w-2xl'>
        <DialogHeader>
          <DialogTitle>{profile ? '编辑面试官' : '新建面试官'}</DialogTitle>
          <DialogDescription>
            虚拟面试官；岗位题库仅支持 C++ 后端和 Web 前端。
          </DialogDescription>
        </DialogHeader>
        <div className='grid gap-3 sm:grid-cols-2'>
          {(
            [
              ['name', '姓名'],
              ['identity', '职业身份'],
              ['company', '模拟公司'],
              ['specialties', '专项方向'],
              ['style', '面试风格'],
              ['difficulty', '难度'],
            ] as [keyof Fields, string][]
          ).map(([key, label]) => (
            <label className='grid gap-1 text-sm' key={key}>
              {label}
              <Input
                aria-label={label}
                value={fields[key]}
                onChange={(e) => set(key, e.target.value)}
              />
            </label>
          ))}
          <label className='grid gap-1 text-sm'>
            目标岗位
            <Select
              value={fields.role_id}
              onValueChange={(value) => set('role_id', value)}
            >
              <SelectTrigger aria-label='目标岗位'>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value='cpp'>C++ 后端</SelectItem>
                <SelectItem value='web'>Web 前端</SelectItem>
              </SelectContent>
            </Select>
          </label>
          <label className='grid gap-1 text-sm'>
            头像
            <Select
              value={fields.avatar}
              onValueChange={(value) => set('avatar', value)}
            >
              <SelectTrigger aria-label='头像'>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {avatars.map((a, i) => (
                  <SelectItem key={a} value={`/avatars/interviewers/${a}.png`}>
                    {avatarNames[i]}头像
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </label>
          <label className='grid gap-1 text-sm sm:col-span-2'>
            职业背景与技术经历
            <Textarea
              aria-label='职业背景与技术经历'
              value={fields.background}
              onChange={(e) => set('background', e.target.value)}
            />
          </label>
          {error && (
            <p role='alert' className='text-destructive'>
              {error}
            </p>
          )}
          <Button
            disabled={busy || !fields.name.trim() || !fields.identity.trim()}
            onClick={() => void save()}
          >
            {busy ? '保存中…' : '保存'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
