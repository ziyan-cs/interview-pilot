import { useState } from 'react'
import { Link, useSearch } from '@tanstack/react-router'
import { ArrowLeft, Check, Mic, Send } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Separator } from '@/components/ui/separator'
import { Textarea } from '@/components/ui/textarea'
import { Main } from '@/components/layout/main'
import {
  examples,
  followup,
  questions,
  roles,
  stageQuestions,
  stages,
  type RoleId,
} from './demo-data'
import { PilotHeader } from './shared'

type Message = { from: 'interviewer' | 'student'; text: string }
export function Interview() {
  const { role } = useSearch({ from: '/_authenticated/interview/' })
  const [selectedRole, setSelectedRole] = useState<RoleId>(role)
  const [stage, setStage] = useState(0)
  const [messages, setMessages] = useState<Message[]>([
    { from: 'interviewer', text: questions[role] },
  ])
  const [input, setInput] = useState('')
  const [dialog, setDialog] = useState(false)
  const [preview, setPreview] = useState('')
  const [showChat, setShowChat] = useState(true)
  const roleInfo = roles.find((item) => item.id === selectedRole)!
  function switchRole(next: RoleId) {
    setSelectedRole(next)
    setStage(0)
    setMessages([{ from: 'interviewer', text: questions[next] }])
    setInput('')
    setShowChat(true)
  }
  function send(event: React.FormEvent) {
    event.preventDefault()
    const text = input.trim()
    if (!text) return
    setMessages((old) => [
      ...old,
      { from: 'student', text },
      { from: 'interviewer', text: followup },
    ])
    setInput('')
  }
  function nextQuestion() {
    if (stage >= stages.length - 1) return
    const next = stage + 1
    setStage(next)
    setMessages((old) => [
      ...old,
      { from: 'interviewer', text: stageQuestions[next] },
    ])
  }
  return (
    <>
      <PilotHeader section='模拟面试' />
      <Main fixed>
        <section className='flex h-full gap-6'>
          <div
            className={cn(
              'flex w-full flex-col gap-2 sm:w-56 lg:w-72 2xl:w-80',
              showChat && 'hidden sm:flex'
            )}
          >
            <div className='sticky top-0 z-10 -mx-4 bg-background px-4 pb-3 shadow-md sm:static sm:z-auto sm:mx-0 sm:p-0 sm:shadow-none'>
              <div className='flex items-center justify-between py-2'>
                <h1 className='text-2xl font-bold'>面试工作台</h1>
                <Badge variant='secondary'>演示</Badge>
              </div>
              <p className='text-sm text-muted-foreground'>
                选择岗位，开始一次模拟练习。
              </p>
            </div>
            <ScrollArea className='-mx-3 h-full p-3'>
              <div className='space-y-1'>
                {roles.map((item) => (
                  <button
                    key={item.id}
                    type='button'
                    onClick={() => switchRole(item.id)}
                    className={cn(
                      'flex w-full rounded-md px-2 py-3 text-start text-sm hover:bg-accent hover:text-accent-foreground',
                      selectedRole === item.id && 'bg-muted'
                    )}
                  >
                    <div className='flex gap-3'>
                      <Avatar>
                        <AvatarFallback>
                          {item.id === 'cpp' ? 'C++' : 'Web'}
                        </AvatarFallback>
                      </Avatar>
                      <div>
                        <p className='font-medium'>{item.short}</p>
                        <p className='mt-1 text-xs text-muted-foreground'>
                          {item.topics}
                        </p>
                      </div>
                    </div>
                  </button>
                ))}
              </div>
              <Separator className='my-4' />
              <div className='px-2'>
                <div className='flex justify-between text-sm'>
                  <span className='font-medium'>面试进度</span>
                  <span className='text-muted-foreground'>{stage + 1} / 4</span>
                </div>
                <div className='mt-3 h-2 overflow-hidden rounded-full bg-muted'>
                  <div
                    className='h-full bg-primary'
                    style={{ width: `${(stage + 1) * 25}%` }}
                  />
                </div>
                <div className='mt-4 space-y-4'>
                  {stages.map((item, i) => (
                    <div
                      key={item.title}
                      className='flex items-start gap-3 text-sm'
                    >
                      <div className='flex size-6 shrink-0 items-center justify-center rounded-full border text-xs'>
                        {i < stage ? <Check className='size-3' /> : i + 1}
                      </div>
                      <div>
                        <p className='font-medium'>{item.title}</p>
                        <p className='text-xs text-muted-foreground'>
                          {i === stage
                            ? '当前问题'
                            : i < stage
                              ? '已完成'
                              : '未开始'}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </ScrollArea>
          </div>
          <div
            className={cn(
              'flex w-full flex-1 flex-col rounded-md border bg-background shadow-xs',
              !showChat && 'hidden sm:flex'
            )}
          >
            <div className='mb-1 flex flex-none items-center justify-between gap-3 bg-card p-4 shadow-lg sm:rounded-t-md'>
              <div className='flex items-center gap-3'>
                <Button
                  size='icon'
                  variant='ghost'
                  className='sm:hidden'
                  aria-label='查看面试进度'
                  onClick={() => setShowChat(false)}
                >
                  <ArrowLeft />
                </Button>
                <Avatar className='size-9 lg:size-11'>
                  <AvatarFallback>AI</AvatarFallback>
                </Avatar>
                <div>
                  <p className='text-sm font-medium lg:text-base'>AI 面试官</p>
                  <p className='text-xs text-muted-foreground'>
                    {roleInfo.short} · 第 {stage + 1} 题 / 共 4 题
                  </p>
                </div>
              </div>
              <Button size='sm' variant='outline' asChild>
                <Link to='/report' search={{ role: selectedRole }}>
                  结束面试
                </Link>
              </Button>
            </div>
            <div className='flex min-h-0 flex-1 flex-col gap-2 rounded-md px-4 pb-4'>
              <div className='flex flex-1 flex-col gap-4 overflow-y-auto py-4'>
                <p className='text-center text-xs text-muted-foreground'>
                  演示对话 · 不会发送给模型或保存
                </p>
                {messages.map((message, i) => (
                  <div
                    key={`${i}-${message.from}`}
                    className={cn(
                      'max-w-96 px-3 py-2 text-sm wrap-break-word shadow-lg',
                      message.from === 'student'
                        ? 'self-end rounded-[16px_16px_0_16px] bg-primary/90 text-primary-foreground'
                        : 'self-start rounded-[16px_16px_16px_0] bg-muted'
                    )}
                  >
                    {message.text}
                  </div>
                ))}
              </div>
              <div className='flex justify-end'>
                <Button
                  size='sm'
                  variant='ghost'
                  onClick={nextQuestion}
                  disabled={stage === 3}
                >
                  下一题（演示）
                </Button>
              </div>
              <form onSubmit={send} className='flex w-full flex-none gap-2'>
                <div className='flex flex-1 items-center gap-2 rounded-md border border-input bg-card px-2 py-1 focus-within:ring-1 focus-within:ring-ring'>
                  <Button
                    type='button'
                    variant='ghost'
                    size='icon'
                    aria-label='录音入口'
                    onClick={() => {
                      setPreview('')
                      setDialog(true)
                    }}
                  >
                    <Mic className='size-4' />
                  </Button>
                  <label className='flex-1'>
                    <span className='sr-only'>输入回答</span>
                    <input
                      value={input}
                      onChange={(e) => setInput(e.target.value)}
                      placeholder='输入你的回答…'
                      className='h-8 w-full bg-inherit text-sm focus-visible:outline-hidden'
                    />
                  </label>
                  <Button
                    type='submit'
                    variant='ghost'
                    size='icon'
                    aria-label='发送回答'
                  >
                    <Send className='size-4' />
                  </Button>
                </div>
              </form>
            </div>
          </div>
        </section>
        <Dialog open={dialog} onOpenChange={setDialog}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>语音回答</DialogTitle>
              <DialogDescription>
                当前为演示模式，不会访问麦克风或上传音频。可查看示例转写并确认文字。
              </DialogDescription>
            </DialogHeader>
            {preview ? (
              <>
                <label htmlFor='transcript' className='text-sm font-medium'>
                  检查并修改转写
                </label>
                <Textarea
                  id='transcript'
                  value={preview}
                  onChange={(e) => setPreview(e.target.value)}
                />
                <DialogFooter>
                  <Button variant='outline' onClick={() => setPreview('')}>
                    重新查看
                  </Button>
                  <Button
                    onClick={() => {
                      setInput(preview)
                      setDialog(false)
                    }}
                  >
                    确认转写
                  </Button>
                </DialogFooter>
              </>
            ) : (
              <DialogFooter>
                <Button variant='outline' onClick={() => setDialog(false)}>
                  取消
                </Button>
                <Button onClick={() => setPreview(examples[selectedRole])}>
                  查看示例转写
                </Button>
              </DialogFooter>
            )}
          </DialogContent>
        </Dialog>
      </Main>
    </>
  )
}
