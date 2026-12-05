// 合成数据、模拟 API 和音频；检查 018 对话区域。
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { readFileSync, mkdirSync } from 'node:fs'
import { setTimeout as delay } from 'node:timers/promises'
import { chromium } from 'playwright'

const port = 18938
mkdirSync('../docs/evidence/verification/018', { recursive: true })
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
        interview &&
          u.searchParams.get('interviewer_id') === interview.interviewer_id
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
  const contacts = page
    .locator('main section > div')
    .first()
    .locator('button')
    .filter({ has: page.locator('img[src^="/avatars/interviewers/"]') })
  await page.getByRole('button', { name: /陈远.*C\+\+ 后端技术专家/ }).waitFor()
  assert.equal(await contacts.count(), 6)
  const names = await contacts.allTextContents()
  assert.deepEqual(
    names.map((x) => x.trim()),
    [
      'C++ 后端技术专家',
      'Web 前端技术负责人',
      '资深系统架构师',
      '全栈开发工程师',
      '技术招聘 HR',
      '研发部门负责人',
    ]
  )
  for (const [i, id] of [
    'alex',
    'claire',
    'victor',
    'ethan',
    'grace',
    'marcus',
  ].entries())
    assert(
      (await contacts.nth(i).locator('img').getAttribute('src')).endsWith(
        `/${id}.png`
      )
    )
  const rounds = [
    '后端技术一面',
    '前端技术一面',
    '后端技术二面',
    '项目深挖面',
    '行为与沟通面',
    '研发主管面',
  ]
  for (const [i, id] of [
    'alex',
    'claire',
    'victor',
    'ethan',
    'grace',
    'marcus',
  ].entries()) {
    await contacts.nth(i).click()
    assert.equal(
      await page
        .locator('img[src^="/images/interview-scenes/"]')
        .getAttribute('src'),
      `/images/interview-scenes/${id}.png`
    )
    assert.equal(creates, 0)
    const profile = profiles.find((p) => p.id === id)
    await page.getByText(profile.specialties, { exact: true }).waitFor()
    await page.getByRole('button', { name: '查看面试官详情' }).click()
    await page
      .getByRole('dialog')
      .getByText(rounds[i], { exact: true })
      .waitFor()
    await page
      .getByRole('dialog')
      .getByText('追问示例', { exact: true })
      .waitFor()
    await page.keyboard.press('Escape')
  }
  await page.getByRole('button', { name: /林清.*Web 前端/ }).click()
  assert.equal(creates, 0)
  assert.equal(answers.length, 0)
  await page.getByRole('button', { name: /陈远.*C\+\+ 后端/ }).click()
  assert.equal(creates, 0)
  await page.getByRole('button', { name: '查看面试官详情' }).click()
  await page
    .getByRole('dialog')
    .getByText('现代 C++、Linux、网络编程、并发编程', { exact: true })
    .waitFor()
  assert.equal(
    await page
      .getByRole('dialog')
      .getByText('模拟公司', { exact: true })
      .count(),
    0
  )
  assert.equal(
    await page.getByRole('dialog').getByText('难度', { exact: true }).count(),
    0
  )
  await page.getByRole('dialog').getByText('Professional Background').waitFor()
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: '开始面试', exact: true }).click()
  await page
    .getByRole('dialog')
    .getByRole('button', { name: '开始面试' })
    .click()
  const panel = await page.locator('main section').evaluate((el) => ({
    section: el.getBoundingClientRect().top,
    right: el.children[1].getBoundingClientRect().top,
  }))
  assert.equal(Math.round(panel.section - panel.right), 24)
  const input = page.getByRole('textbox', { name: '面试回答' })
  assert.equal(await input.getAttribute('placeholder'), 'Type your answer...')
  await shot('01-opening-1440')
  const initialHeight = await input.evaluate(
    (el) => el.getBoundingClientRect().height
  )
  assert.equal(
    await input.evaluate((el) => getComputedStyle(el).resize),
    'none'
  )
  await input.fill('第一行\n第二行\n第三行\n第四行')
  assert(
    (await input.evaluate((el) => el.getBoundingClientRect().height)) >
      initialHeight
  )
  await input.fill('原有草稿')
  await page.getByRole('button', { name: '开始录音' }).click()
  await shot('02-recording')
  await page.getByRole('button', { name: '取消录音' }).click()
  assert.equal(transcriptions, 0)
  assert.equal(answers.length, 0)
  await page.getByRole('button', { name: '开始录音' }).click()
  await page.getByRole('button', { name: '确认录音' }).click()
  await page.getByText('转写文字已加入草稿，检查后发送。').waitFor()
  await shot('03-transcription')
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
  await page.getByRole('dialog').getByText('测试原文').waitFor()
  assert.equal(answers.length, 0)
  await page.getByRole('dialog').getByRole('checkbox').check()
  await page.getByRole('button', { name: '确认并发送' }).click()
  await page.getByText('正在回答…').waitFor()
  await shot('04-waiting')
  await page.getByText('模拟失败').waitFor()
  await shot('05-retry')
  assert.equal(answers[0].transcription_id, 'voice-1')
  await page.getByRole('button', { name: /林清.*Web 前端/ }).click()
  await page.getByRole('button', { name: /陈远.*C\+\+ 后端/ }).click()
  await page.getByRole('button', { name: '历史面试' }).click()
  await page
    .getByRole('dialog')
    .getByRole('button', { name: /请解释 RAII/ })
    .click()
  await page.getByRole('button', { name: '重试发送' }).click()
  await page.getByRole('dialog').getByText('测试原文').waitFor()
  await page.getByRole('dialog').getByRole('checkbox').check()
  await page.getByRole('button', { name: '确认并发送' }).click()
  await page.getByText('请继续说明').waitFor()
  assert.deepEqual(answers[0], answers[1])
  await page.getByRole('button', { name: '面试选项' }).click()
  await page.getByRole('menuitem', { name: '清空当前对话并重新开始' }).click()
  await page.getByRole('dialog').getByText('原有面试保留在历史中。').waitFor()
  assert.equal(creates, 1)
  assert.equal(answers.length, 2)
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: '历史面试' }).click()
  await page
    .getByRole('dialog')
    .getByRole('button', { name: /请解释 RAII/ })
    .click()
  await page.getByText('请继续说明').waitFor()
  assert.equal(creates, 1)
  for (let n = 0; n < 12; n++)
    interview.messages.push(message(`合成短消息 ${n + 1}`))
  interview.messages.push(
    message(
      '我负责排查服务延迟。先通过指标确认影响范围，再对比链路追踪与日志定位瓶颈。\n\n- 使用负载测试复现问题\n- 比较优化前后的 P95 延迟\n- 检查异常和回滚条件\n\n```cpp\nstd::vector<int> samples;\nfor (int i = 0; i < 100; ++i) {\n  samples.push_back(i);\n}\n```\n\n这只是合成测试内容，不包含真实面试记录。',
      'student'
    ),
    message('如果优化后吞吐提高，但尾延迟变差，你会如何继续定位？'),
    message('我会先查看排队时间和线程池饱和度。', 'student'),
    message('今天的主要交流先到这里。关于岗位，你还有什么想问的吗？')
  )
  await page.reload()
  await page
    .getByText('如果优化后吞吐提高，但尾延迟变差，你会如何继续定位？')
    .waitFor()
  const pre = page.locator('.chat-box pre').first()
  assert.equal(await pre.count(), 1)
  assert.equal(
    await pre.evaluate((el) => getComputedStyle(el).overflowX),
    'auto'
  )
  await shot('06-markdown-closing-1440')
  await page.setViewportSize({ width: 1280, height: 800 })
  await shot('07-markdown-closing-1280')
  const scroller = page.locator('.chat-flex')
  await scroller.evaluate((el) => {
    el.scrollTop = 0
    el.dispatchEvent(new Event('scroll'))
  })
  await input.fill('模拟滚动位置保留的回答')
  await input.press('Enter')
  await page.getByRole('dialog').getByText('测试原文').waitFor()
  await page.getByRole('dialog').getByRole('checkbox').check()
  await page.getByRole('button', { name: '确认并发送' }).click()
  await page.getByText('正在回答…').waitFor()
  await page.getByText('正在回答…').waitFor({ state: 'hidden' })
  assert(
    (await scroller.evaluate((el) => el.scrollTop)) < 80,
    '浏览历史时新消息不应强制滚到底部'
  )
  await input.fill('模拟结束问题')
  await input.press('Enter')
  await page.getByRole('dialog').getByText('测试原文').waitFor()
  await page.getByRole('dialog').getByRole('checkbox').check()
  await page.getByRole('button', { name: '确认并发送' }).click()
  for (let n = 0; n < 50 && !reportFinishes; n++) await delay(100)
  assert.equal(reportFinishes, 1, '自然结束后自动生成报告')
  console.log(
    '018 opening, voice, waiting, retry, markdown, scroll and report passed'
  )
} finally {
  if (browser) await browser.close()
  server.kill('SIGTERM')
}
