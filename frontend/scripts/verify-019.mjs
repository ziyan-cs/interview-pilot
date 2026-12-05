// 合成数据、模拟 API 和音频；检查 018 对话区域。
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { readFileSync, mkdirSync } from 'node:fs'
import { setTimeout as delay } from 'node:timers/promises'
import { chromium } from 'playwright'

const port = 18939

const server = spawn(
  './node_modules/.bin/vite',
  ['--host', '127.0.0.1', '--port', String(port), '--strictPort'],
  { cwd: process.cwd(), stdio: 'ignore' }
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
  assert(ready)
  browser = await chromium.launch({
    executablePath:
      process.env.VITEST_CHROME_PATH ||
      '/run/current-system/sw/bin/google-chrome',
    args: ['--no-sandbox'],
  })
  const page = await browser.newPage({
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 1,
  })
  const shot = async (name) =>
    page.screenshot({
      path: `../docs/evidence/verification/018/${name}.png`,
      animations: 'disabled',
    })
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
  let profiles = JSON.parse(
    readFileSync('../backend/data/interviewers.json', 'utf8')
  ).map((p) => ({ ...p, builtin: true }))
  let interview = null
  let creates = 0,
    transcriptions = 0,
    deletes = 0
  const answers = []
  let reportFinishes = 0
  let allowDelete = false
  page.on('dialog', async (dialog) => {
    if (allowDelete) await dialog.accept()
    else await dialog.dismiss()
  })
  const message = (text, speaker = 'assistant') => ({
    id: `${speaker}-${text}`,
    question_id: 'q1',
    speaker,
    text,
    knowledge: [],
    request_id: null,
    transcription_id: null,
    created_at: '2026-12-05T06:00:00Z',
  })
  await page.route('**/api/v1/**', async (route) => {
    const u = new URL(route.request().url()),
      method = route.request().method(),
      respond = (body, status = 200) =>
        route.fulfill({
          status,
          contentType: 'application/json',
          body: JSON.stringify(body),
        })
    if (u.pathname.endsWith('/health')) return respond({ status: 'ok' })
    if (u.pathname === '/api/v1/settings/data/clear') {
      assert.deepEqual(route.request().postDataJSON(), {
        interview_ids: ['one'],
        confirm: '确认清理',
      })
      interview = null
      return respond({ deleted: 1, backup: 'mock' })
    }
    if (u.pathname === '/api/v1/interviewers' && method === 'GET')
      return respond(profiles)
    if (u.pathname === '/api/v1/interviewers' && method === 'POST') {
      const p = {
        ...route.request().postDataJSON(),
        id: 'custom',
        builtin: false,
      }
      profiles.push(p)
      return respond(p, 201)
    }
    if (u.pathname.startsWith('/api/v1/interviewers/') && method === 'DELETE') {
      deletes++
      const id = u.pathname.split('/').pop()
      profiles = profiles.filter((x) => x.id !== id)
      return respond({ ok: true })
    }
    if (u.pathname.startsWith('/api/v1/interviewers/') && method === 'PUT') {
      const id = u.pathname.split('/').pop(),
        old = profiles.find((p) => p.id === id),
        p = { ...route.request().postDataJSON(), id, builtin: old.builtin }
      profiles = profiles.map((x) => (x.id === id ? p : x))
      return respond(p)
    }
    if (u.pathname === '/api/v1/interviews' && method === 'GET')
      return respond(
        interview
          ? [
              {
                id: interview.id,
                role_id: interview.role_id,
                interviewer_id: interview.interviewer_id,
                status: interview.status,
                created_at: '2026-12-04',
                report_status: null,
                topic: '请解释 RAII',
              },
            ]
          : []
      )
    if (u.pathname === '/api/v1/interviews' && method === 'POST') {
      creates++
      const b = route.request().postDataJSON(),
        p = profiles.find((x) => x.id === b.interviewer_id)
      interview = {
        id: 'one',
        role_id: b.role_id,
        interviewer_id: p.id,
        interviewer_snapshot: { ...p },
        status: 'active',
        completed_questions: 0,
        followups: 0,
        current_question_id: 'q1',
        messages: [
          message(
            '你好，这轮会结合你的经历聊聊后端开发。先介绍一下最近做过的项目或学习内容吧。'
          ),
        ],
      }
      return respond(interview, 201)
    }
    if (u.pathname === '/api/v1/interviews/one' && method === 'GET')
      return respond(interview)
    if (u.pathname.endsWith('/knowledge-preview'))
      return respond({
        items: [
          {
            id: 'sample',
            title: '样本',
            content: '测试原文',
            root: '/临时目录',
            path: 'sample.md',
            line: 1,
          },
        ],
        token: 'mock-token',
      })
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
    if (u.pathname.endsWith('/finish')) {
      reportFinishes++
      return respond({
        status: 'ready',
        report: {},
        error: null,
        rubric_version: '2.0',
      })
    }
    if (u.pathname.endsWith('/answers')) {
      await delay(700)
      const body = route.request().postDataJSON()
      answers.push(body)
      if (answers.length === 1)
        return respond({ error: { message: '模拟失败' } }, 503)
      interview = {
        ...interview,
        status: body.text === '模拟结束问题' ? 'completed' : 'active',
        followups: 1,
        messages: [
          ...interview.messages,
          {
            ...message(body.text, 'student'),
            request_id: body.request_id,
            transcription_id: body.transcription_id,
          },
          message('请继续说明'),
        ],
      }
      return respond(interview)
    }
    return respond({ error: { message: 'unexpected' } }, 404)
  })
  await page.goto(`http://127.0.0.1:${port}/interview`)
  await page.getByRole('button', { name: /陈远.*C\+\+ 后端/ }).click()
  await page.getByRole('button', { name: '开始面试', exact: true }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByText('新建面试').waitFor()
  assert.equal(
    await dialog.getByRole('combobox', { name: '选择面试官' }).count(),
    0
  )
  await dialog.getByRole('button', { name: '开始面试' }).click()
  await page.getByRole('textbox', { name: '面试回答' }).waitFor()
  assert.equal(
    await page.getByRole('button', { name: '新建面试', exact: true }).count(),
    0
  )
  assert.equal(await page.getByRole('button', { name: '面试选项' }).count(), 0)
  await page.getByRole('button', { name: '历史面试' }).click()
  await page.getByRole('dialog').getByText('请解释 RAII').waitFor()
  await page.getByRole('dialog').getByRole('button', { name: '操作' }).click()
  allowDelete = true
  await page.getByRole('menuitem', { name: '永久删除' }).click()
  await page.getByRole('dialog').getByText('暂无历史面试。').waitFor()
  console.log('019 选定角色、新建面试、历史与确认删除：通过')
} finally {
  if (browser) await browser.close()
  server.kill('SIGTERM')
}
