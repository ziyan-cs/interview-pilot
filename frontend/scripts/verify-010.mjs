// 仅验证交互，不截图、不连接真实模型或后端。
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { setTimeout as delay } from 'node:timers/promises'
import { chromium } from 'playwright'

const port = 18931
const server = spawn(
  './node_modules/.bin/vite',
  ['--host', '127.0.0.1', '--port', String(port), '--strictPort'],
  { stdio: 'ignore', cwd: process.cwd() }
)
let browser
try {
  let ready = false
  for (let i = 0; i < 100; i++) {
    try {
      if ((await fetch(`http://127.0.0.1:${port}/`)).ok) {
        ready = true
        break
      }
    } catch {}
    await delay(100)
  }
  assert(ready, 'Vite 未就绪')
  browser = await chromium.launch({
    executablePath:
      process.env.VITEST_CHROME_PATH ||
      '/run/current-system/sw/bin/google-chrome',
    args: ['--no-sandbox'],
  })
  const page = await browser.newPage()
  await page.addInitScript(() => {
    const stream = { getTracks: () => [{ stop() {} }] }
    Object.defineProperty(navigator, 'mediaDevices', {
      value: { getUserMedia: async () => stream },
    })
    class Recorder {
      state = 'inactive'
      mimeType = 'audio/webm'
      ondataavailable = null
      onstop = null
      start() {
        this.state = 'recording'
      }
      stop() {
        this.state = 'inactive'
        this.ondataavailable?.({ data: new Blob(['audio']) })
        this.onstop?.()
      }
    }
    class AudioCtx {
      createAnalyser() {
        return {
          fftSize: 0,
          frequencyBinCount: 128,
          getByteTimeDomainData(v) {
            v.fill(128)
          },
        }
      }
      createMediaStreamSource() {
        return { connect() {} }
      }
      async decodeAudioData() {
        return { duration: 1 }
      }
      async close() {}
    }
    class OfflineCtx {
      destination = {}
      createBufferSource() {
        return { connect() {}, start() {}, buffer: null }
      }
      async startRendering() {
        return { getChannelData: () => new Float32Array(16000) }
      }
    }
    window.MediaRecorder = Recorder
    window.AudioContext = AudioCtx
    window.OfflineAudioContext = OfflineCtx
  })
  const message = (text, speaker = 'assistant') => ({
    id: `${speaker}-${text}`,
    question_id: 'q1',
    speaker,
    text,
    knowledge: [],
    request_id: null,
    transcription_id: null,
  })
  const profiles = JSON.parse(
    readFileSync('../backend/data/interviewers.json', 'utf8')
  ).map((p) => ({ ...p, builtin: true }))
  let a = {
    id: 'a',
    interviewer_id: 'alex',
    interviewer_snapshot: profiles[0],
    role_id: 'cpp',
    status: 'active',
    completed_questions: 0,
    followups: 0,
    current_question_id: 'q1',
    messages: [message('请解释 RAII')],
  }
  const b = {
    id: 'b',
    interviewer_id: 'claire',
    interviewer_snapshot: profiles[1],
    role_id: 'web',
    status: 'active',
    completed_questions: 0,
    followups: 0,
    current_question_id: 'w1',
    messages: [message('请解释事件循环')],
  }
  const history = [
    {
      id: 'b',
      interviewer_id: 'claire',
      topic: '请解释事件循环',
      role_id: 'web',
      status: 'active',
      created_at: '2026-12-04',
      report_status: null,
    },
    {
      id: 'a',
      interviewer_id: 'alex',
      topic: '请解释 RAII',
      role_id: 'cpp',
      status: 'active',
      created_at: '2026-12-03',
      report_status: null,
    },
  ]
  const answers = []
  let transcriptions = 0
  await page.route('**/api/v1/**', async (route) => {
    const u = new URL(route.request().url())
    const method = route.request().method()
    const respond = (data, status = 200) =>
      route.fulfill({
        status,
        contentType: 'application/json',
        body: JSON.stringify(data),
      })
    if (u.pathname.endsWith('/health')) return respond({ status: 'ok' })
    if (u.pathname === '/api/v1/interviewers') return respond(profiles)
    if (u.pathname === '/api/v1/interviews' && method === 'GET')
      return respond(
        history.filter(
          (h) =>
            !u.searchParams.get('interviewer_id') ||
            h.interviewer_id === u.searchParams.get('interviewer_id')
        )
      )
    if (u.pathname === '/api/v1/interviews' && method === 'POST')
      return respond(a, 201)
    if (u.pathname === '/api/v1/interviews/a' && method === 'GET')
      return respond(a)
    if (u.pathname === '/api/v1/interviews/b' && method === 'GET')
      return respond(b)
    if (u.pathname.endsWith('/knowledge-preview'))
      return respond({ items: [], token: null })
    if (u.pathname.endsWith('/transcriptions')) {
      transcriptions++
      return respond(
        {
          id: 'voice-1',
          text: '语音内容',
          requires_confirmation: true,
          metrics: {},
        },
        201
      )
    }
    if (u.pathname.endsWith('/answers')) {
      const body = route.request().postDataJSON()
      answers.push(body)
      if (answers.length === 1)
        return respond({ error: { message: '模拟失败' } }, 503)
      a = {
        ...a,
        followups: 1,
        messages: [
          ...a.messages,
          {
            ...message(body.text, 'student'),
            request_id: body.request_id,
            transcription_id: body.transcription_id,
          },
          message('请继续说明'),
        ],
      }
      return respond(a)
    }
    return respond({ error: { message: 'unexpected' } }, 404)
  })
  await page.goto(`http://127.0.0.1:${port}/interview?role=cpp`)
  await page.getByRole('button', { name: /陈远.*C\+\+ 后端/ }).waitFor()
  await page.getByRole('button', { name: '开始面试' }).click()
  await page
    .getByRole('dialog')
    .getByRole('button', { name: '开始面试' })
    .click()
  const input = page.getByRole('textbox', { name: '面试回答' })
  await input.fill('原有草稿')
  await page.getByRole('button', { name: '开始录音' }).click()
  await page.getByRole('button', { name: '取消录音' }).click()
  assert.equal(transcriptions, 0)
  assert.equal(await input.inputValue(), '原有草稿')
  await page.getByRole('button', { name: '开始录音' }).click()
  await page.getByRole('button', { name: '确认录音' }).click()
  await page.getByText('转写文字已加入草稿，检查后发送。').waitFor()
  assert.equal(await input.inputValue(), '原有草稿\n语音内容')
  assert.equal(transcriptions, 1)
  assert.equal(answers.length, 0)
  await input.evaluate((el) =>
    el.dispatchEvent(
      new KeyboardEvent('keydown', {
        key: 'Enter',
        bubbles: true,
        isComposing: true,
      })
    )
  )
  assert.equal(answers.length, 0)
  await input.press('Shift+Enter')
  assert.equal(answers.length, 0)
  await input.press('Enter')
  await page.getByText('模拟失败').waitFor()
  assert.equal(answers.length, 1)
  assert.equal(answers[0].transcription_id, 'voice-1')
  assert(answers[0].text.includes('原有草稿\n语音内容'))
  await page.getByRole('button', { name: /林清.*Web 前端/ }).click()
  await page.getByRole('button', { name: /陈远.*C\+\+ 后端/ }).click()
  await page.getByRole('button', { name: '历史面试' }).click()
  await page
    .getByRole('dialog')
    .getByRole('button', { name: /请解释 RAII/ })
    .click()
  await page.getByRole('button', { name: '重试发送' }).click()
  await page.getByText('请继续说明').waitFor()
  assert.deepEqual(answers[0], answers[1])
  await page.goto(`http://127.0.0.1:${port}/interview?role=web&new=true`)
  await page.getByRole('dialog').waitFor()
  await page.getByRole('dialog').getByText(/林清/).waitFor()
  assert.equal(await page.getByRole('textbox', { name: '面试回答' }).count(), 0)
  await page
    .getByRole('dialog')
    .getByRole('button', { name: '开始面试' })
    .click()
  await page.getByRole('textbox', { name: '面试回答' }).waitFor()
  await page.reload()
  await page.getByRole('textbox', { name: '面试回答' }).waitFor()
  console.log(
    '010 interaction: new interview, cancel/confirm audio, draft, IME, Shift+Enter, retry and session switch passed'
  )
} finally {
  if (browser) await browser.close()
  server.kill('SIGTERM')
}
