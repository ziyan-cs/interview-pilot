import { useEffect, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { apiBase, request } from './api'
import { toWav } from './audio'
import type { History } from './dashboard'
import { allHistory } from './statistics'

type Settings = {
  api_key_set: boolean
  model: string
  models: string[]
  timeout: number
  max_followups: number
  default_difficulty: string
  default_question_count: number
  voice: { model_path: string; available: boolean }
}
export function SettingsContent({
  section,
}: {
  section: 'model' | 'voice' | 'knowledge' | 'interview' | 'data'
}) {
  const [settings, setSettings] = useState<Settings | null>(null)
  const [key, setKey] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const [authorized, setAuthorized] = useState<string[]>([])
  const [path, setPath] = useState('')
  const [voicePath, setVoicePath] = useState('')
  const [records, setRecords] = useState<History[]>([])
  const [selectedRecords, setSelectedRecords] = useState<string[]>([])
  const [recording, setRecording] = useState(false)
  const recorder = useRef<MediaRecorder | null>(null)
  const cancelRecording = useRef(false)
  const stream = useRef<MediaStream | null>(null)
  useEffect(() => {
    {
      setKey('')
      setError('')
      setNotice('')
      void request<{ paths: string[] }>('/workspace/authorizations')
        .then((result) => setAuthorized(result.paths))
        .catch((e) => setError(e.message))
      if (section === 'data')
        void allHistory()
          .then(setRecords)
          .catch((e) => setError(e.message))
      void request<Settings>('/settings')
        .then((value) => {
          setSettings(value)
          setVoicePath(value.voice.model_path)
        })
        .catch((e) => setError(e.message))
    }
    return () => {
      cancelRecording.current = true
      if (recorder.current?.state === 'recording') recorder.current.stop()
      stream.current?.getTracks().forEach((track) => track.stop())
    }
  }, [])
  async function save() {
    if (!settings) return
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const updated = await request<Settings>('/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          api_key: key || null,
          model: settings.model,
          timeout: settings.timeout,
          max_followups: settings.max_followups,
          default_difficulty: settings.default_difficulty,
          default_question_count: settings.default_question_count,
          ...(section === 'voice' ? { voice_model_path: voicePath } : {}),
        }),
      })
      setSettings(updated)
      setKey('')
      setNotice('设置已保存，后续请求立即生效。')
    } catch (e) {
      setError(e instanceof Error ? e.message : '保存失败')
    } finally {
      setBusy(false)
    }
  }
  async function clearKey() {
    if (!window.confirm('确认清除已保存的 DeepSeek API Key？')) return
    setBusy(true)
    setError('')
    setNotice('')
    try {
      setSettings(
        await request<Settings>('/settings/api-key', { method: 'DELETE' })
      )
      setKey('')
      setNotice('API Key 已清除。')
    } catch (e) {
      setError(e instanceof Error ? e.message : '清除失败')
    } finally {
      setBusy(false)
    }
  }
  async function test() {
    if (
      !window.confirm(
        '连接测试会向 DeepSeek 发送一条测试请求，可能产生费用。是否继续？'
      )
    )
      return
    setBusy(true)
    setError('')
    setNotice('')
    try {
      await request('/settings/test', { method: 'POST' })
      setNotice('连接测试成功。')
    } catch (e) {
      setError(e instanceof Error ? e.message : '连接失败')
    } finally {
      setBusy(false)
    }
  }
  async function authorize(target: string, revoke = false) {
    const action = revoke ? '撤销目录授权' : '授权本地目录供只读索引和浏览'
    if (!target.trim() || !window.confirm(`${action}：${target}？`)) return
    setBusy(true)
    setError('')
    try {
      const result = await request<{ paths: string[] }>(
        '/workspace/authorizations',
        {
          method: revoke ? 'DELETE' : 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ path: target, confirm: true }),
        }
      )
      setAuthorized(result.paths)
      setPath('')
      setNotice(
        revoke ? '已撤销授权。' : '已授权目录，可在知识库选择并建立索引。'
      )
    } catch (e) {
      setError(e instanceof Error ? e.message : '操作失败')
    } finally {
      setBusy(false)
    }
  }
  async function recordTest() {
    if (recording) {
      recorder.current?.stop()
      setRecording(false)
      return
    }
    setError('')
    setNotice('')
    try {
      cancelRecording.current = false
      const microphone = await navigator.mediaDevices.getUserMedia({
        audio: true,
      })
      if (cancelRecording.current) {
        microphone.getTracks().forEach((track) => track.stop())
        return
      }
      stream.current = microphone
      const current = new MediaRecorder(microphone)
      recorder.current = current
      const chunks: Blob[] = []
      current.ondataavailable = (event) => {
        if (event.data.size) chunks.push(event.data)
      }
      current.onstop = async () => {
        if (cancelRecording.current) {
          microphone.getTracks().forEach((track) => track.stop())
          stream.current = null
          return
        }
        setBusy(true)
        try {
          const wav = await toWav(
            new Blob(chunks, { type: current.mimeType || 'audio/webm' })
          )
          const body = new FormData()
          body.append('audio', wav)
          const response = await fetch(
            `${apiBase}/api/v1/settings/voice-test`,
            { method: 'POST', body }
          )
          const result = await response.json()
          if (!response.ok)
            throw new Error(
              result?.detail || result?.error?.message || '转写失败'
            )
          setNotice(`转写结果：${result.text}`)
        } catch (e) {
          setError(e instanceof Error ? e.message : '转写失败')
        } finally {
          microphone.getTracks().forEach((track) => track.stop())
          stream.current = null
          setBusy(false)
        }
      }
      current.start()
      setRecording(true)
    } catch (e) {
      stream.current?.getTracks().forEach((track) => track.stop())
      stream.current = null
      setError(e instanceof Error ? e.message : '无法访问麦克风')
    }
  }
  async function manageRecords(action: 'export' | 'clear') {
    if (!selectedRecords.length) return
    if (
      action === 'clear' &&
      window.prompt(
        '将先备份数据库，再清理所选面试及其回答、转写和报告。请输入“确认清理”继续。'
      ) !== '确认清理'
    )
      return
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const result = await request<Record<string, unknown>>(
        `/settings/data/${action}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            interview_ids: selectedRecords,
            ...(action === 'clear' ? { confirm: '确认清理' } : {}),
          }),
        }
      )
      if (action === 'export') {
        const url = URL.createObjectURL(
          new Blob([JSON.stringify(result, null, 2)], {
            type: 'application/json',
          })
        )
        const link = document.createElement('a')
        link.href = url
        link.download = 'interview-export.json'
        link.click()
        setTimeout(() => URL.revokeObjectURL(url), 1000)
        setNotice('已导出所选面试。')
      } else {
        setNotice(`已清理所选面试，备份：${String(result.backup)}`)
        setSelectedRecords([])
        setRecords(await allHistory())
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : '操作失败')
    } finally {
      setBusy(false)
    }
  }
  async function backup() {
    setBusy(true)
    setError('')
    try {
      const result = await request<{ name: string }>('/settings/backup', {
        method: 'POST',
      })
      const link = document.createElement('a')
      link.href = `${apiBase}/api/v1/settings/backup/${encodeURIComponent(result.name)}`
      link.download = result.name
      link.click()
      setNotice('数据库备份已生成并开始下载。')
    } catch (e) {
      setError(e instanceof Error ? e.message : '备份失败')
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className='space-y-4'>
      {settings && (
        <div className='space-y-4'>
          {section === 'model' && (
            <>
              <label className='grid gap-1 text-sm'>
                DeepSeek API Key
                <Input
                  type='password'
                  aria-label='DeepSeek API Key'
                  value={key}
                  onChange={(e) => setKey(e.target.value)}
                  placeholder={
                    settings.api_key_set ? '已配置；留空保持不变' : '输入密钥'
                  }
                  autoComplete='off'
                />
              </label>
              <label className='grid gap-1 text-sm'>
                模型
                <Select
                  value={settings.model || undefined}
                  onValueChange={(model) => setSettings({ ...settings, model })}
                >
                  <SelectTrigger aria-label='模型'>
                    <SelectValue placeholder='选择模型' />
                  </SelectTrigger>
                  <SelectContent>
                    {settings.models.map((model) => (
                      <SelectItem value={model} key={model}>
                        {model}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </label>
              <div className='flex gap-2'>
                <Button
                  onClick={() => void save()}
                  disabled={busy || !settings.model}
                >
                  保存设置
                </Button>
                <Button
                  variant='outline'
                  onClick={() => void clearKey()}
                  disabled={busy || !settings.api_key_set}
                >
                  清除密钥
                </Button>
                <Button
                  variant='outline'
                  onClick={() => void test()}
                  disabled={busy || !settings.api_key_set || !settings.model}
                >
                  测试已保存的连接
                </Button>
              </div>
            </>
          )}
          {section === 'interview' && (
            <>
              <label className='grid gap-1 text-sm'>
                默认难度
                <Select
                  value={settings.default_difficulty}
                  onValueChange={(value) =>
                    setSettings({ ...settings, default_difficulty: value })
                  }
                >
                  <SelectTrigger aria-label='默认难度'>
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
                默认主问题数量
                <Input
                  type='number'
                  min={4}
                  max={20}
                  value={settings.default_question_count}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      default_question_count: Number(e.target.value),
                    })
                  }
                />
              </label>
              <label className='grid gap-1 text-sm'>
                请求超时（秒）
                <Input
                  type='number'
                  min={5}
                  max={300}
                  value={settings.timeout}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      timeout: Number(e.target.value),
                    })
                  }
                />
              </label>
              <label className='grid gap-1 text-sm'>
                追问上限
                <Input
                  type='number'
                  min={0}
                  max={5}
                  value={settings.max_followups}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      max_followups: Number(e.target.value),
                    })
                  }
                />
              </label>
              <Button
                onClick={() => void save()}
                disabled={busy || !settings.model}
              >
                保存设置
              </Button>
            </>
          )}
          {section === 'voice' && (
            <>
              <label className='grid gap-1 text-sm'>
                模型目录
                <Input
                  aria-label='语音模型目录'
                  value={voicePath}
                  onChange={(e) => setVoicePath(e.target.value)}
                />
              </label>
              <Button
                variant='outline'
                disabled={busy || !settings.model}
                onClick={() => void save()}
              >
                保存模型目录
              </Button>
              <Button
                variant='outline'
                disabled={busy}
                onClick={() => void recordTest()}
              >
                {recording ? '停止并转写' : '开始麦克风测试'}
              </Button>
              <p className='text-sm'>
                SenseVoice：
                {settings.voice.available ? '模型文件已就绪' : '模型文件不可用'}
                <br />
                {settings.voice.model_path}
              </p>
            </>
          )}
          {section === 'knowledge' && (
            <>
              <div className='space-y-2 text-sm'>
                <p className='font-medium'>知识库目录权限</p>
                <p className='text-muted-foreground'>
                  授权后仍需在知识库选择目录并建立索引；原文件只读。
                </p>
                <div className='flex gap-2'>
                  <Input
                    aria-label='本地目录'
                    value={path}
                    onChange={(e) => setPath(e.target.value)}
                    placeholder='本地目录的绝对路径'
                  />
                  <Button
                    variant='outline'
                    disabled={busy || !path.trim()}
                    onClick={() => void authorize(path)}
                  >
                    授权
                  </Button>
                </div>
                {authorized.map((item) => (
                  <div
                    key={item}
                    className='flex items-center justify-between gap-2'
                  >
                    <span className='break-all'>{item}</span>
                    <Button
                      size='sm'
                      variant='ghost'
                      disabled={busy}
                      onClick={() => void authorize(item, true)}
                    >
                      撤销
                    </Button>
                  </div>
                ))}
              </div>
            </>
          )}
          {section === 'data' && (
            <>
              <p className='text-sm'>选择需要导出或清理的面试记录。</p>
              <div className='max-h-64 space-y-2 overflow-y-auto rounded border p-3'>
                {records.map((record) => (
                  <label
                    key={record.id}
                    className='flex items-center gap-2 text-sm'
                  >
                    <input
                      type='checkbox'
                      checked={selectedRecords.includes(record.id)}
                      onChange={(event) =>
                        setSelectedRecords((old) =>
                          event.target.checked
                            ? [...old, record.id]
                            : old.filter((id) => id !== record.id)
                        )
                      }
                    />
                    <span>
                      {record.interviewer_name || '面试官未记录'} ·{' '}
                      {record.role_id === 'cpp' ? 'C++ 后端' : 'Web 前端'} ·{' '}
                      {record.created_at.slice(0, 10)} ·{' '}
                      {record.status === 'active' ? '进行中' : '已结束'}
                    </span>
                  </label>
                ))}
                {!records.length && (
                  <p className='text-sm text-muted-foreground'>
                    暂无面试记录。
                  </p>
                )}
              </div>
              <div className='flex gap-2'>
                <Button
                  variant='outline'
                  disabled={busy || !selectedRecords.length}
                  onClick={() => void manageRecords('export')}
                >
                  导出所选
                </Button>
                <Button
                  variant='destructive'
                  disabled={busy || !selectedRecords.length}
                  onClick={() => void manageRecords('clear')}
                >
                  清理所选
                </Button>
              </div>
              <Button
                variant='outline'
                onClick={() => void backup()}
                disabled={busy}
              >
                备份并导出数据库
              </Button>
            </>
          )}
        </div>
      )}
      {error && (
        <p role='alert' className='text-destructive'>
          {error}
        </p>
      )}
      {notice && <p role='status'>{notice}</p>}
    </div>
  )
}
