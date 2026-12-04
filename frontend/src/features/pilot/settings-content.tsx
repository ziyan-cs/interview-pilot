import { useEffect, useState } from 'react'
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

type Settings = {
  api_key_set: boolean
  model: string
  models: string[]
  timeout: number
  max_followups: number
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
  useEffect(() => {
    {
      setKey('')
      setError('')
      setNotice('')
      void request<{ paths: string[] }>('/workspace/authorizations')
        .then((result) => setAuthorized(result.paths))
        .catch((e) => setError(e.message))
      void request<Settings>('/settings')
        .then(setSettings)
        .catch((e) => setError(e.message))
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
