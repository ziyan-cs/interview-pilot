// 本地模拟 API，不访问真实数据库或模型。
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { setTimeout as delay } from 'node:timers/promises'
import { chromium } from 'playwright'

const port = 18935
const server = spawn(
  './node_modules/.bin/vite',
  ['--host', '127.0.0.1', '--port', String(port), '--strictPort'],
  { stdio: 'ignore' }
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
  const page = await browser.newPage()
  let saved = false
  const row = {
    id: 'test',
    role_id: 'cpp',
    category: 'technical',
    content: '测试题干',
    points: '标签',
    difficulty: '基础',
    evaluation: '依据',
    reference: '参考',
    source: '来源',
    review_status: '人工录入',
    active: true,
  }
  await page.route('**/api/v1/**', async (route) => {
    const u = new URL(route.request().url()),
      method = route.request().method()
    const reply = (body) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(body),
      })
    if (u.pathname.endsWith('/health')) return reply({ status: 'ok' })
    if (u.pathname.endsWith('/questions') && method === 'GET')
      return reply([row])
    if (u.pathname.endsWith('/questions/test') && method === 'PUT') {
      saved = true
      Object.assign(row, route.request().postDataJSON())
      return reply(row)
    }
    if (u.pathname.endsWith('/interviewers')) return reply([])
    if (u.pathname.endsWith('/workspace/authorizations'))
      return reply({ paths: [] })
    if (u.pathname.endsWith('/settings'))
      return reply({
        api_key_set: true,
        model: 'deepseek-chat',
        models: ['deepseek-chat'],
        timeout: 60,
        max_followups: 2,
        default_difficulty: 'any',
        default_question_count: 4,
        voice: { model_path: '/mock', available: true },
      })
    return route.fulfill({ status: 404, body: '{}' })
  })
  await page.goto(`http://127.0.0.1:${port}/questions`)
  await page.getByText('测试题干', { exact: true }).waitFor()
  await page.getByRole('button', { name: '查看 / 编辑', exact: true }).click()
  await page.getByLabel('评分依据').fill('更新依据')
  await page.getByRole('button', { name: '保存题目' }).click()
  await page.waitForFunction(() => !document.querySelector('[role="dialog"]'))
  assert(saved)
  assert.equal(row.evaluation, '更新依据')
  await page.getByRole('button', { name: /Local Workspace/ }).click()
  assert.deepEqual(await page.getByRole('menuitem').allTextContents(), [
    '系统设置',
    '服务状态',
    '使用指南',
    '关于项目',
  ])
  await page.getByRole('menuitem', { name: '系统设置' }).click()
  assert.equal(await page.locator('main h1 svg').count(), 1)
  await page.getByLabel('DeepSeek API Key').waitFor()
  assert.equal(await page.getByLabel('DeepSeek API Key').inputValue(), '')
  for (const [name, text] of [
    ['语音服务', '模型文件已就绪'],
    ['知识库权限', '本地目录'],
    ['面试配置', '追问上限'],
    ['数据管理', '备份并导出数据库'],
  ]) {
    await page.getByRole('link', { name }).click()
    if (name === '知识库权限') await page.getByLabel(text).waitFor()
    else await page.getByText(text, { exact: false }).first().waitFor()
  }
  await page.getByRole('button', { name: /Local Workspace/ }).click()
  await page.getByRole('menuitem', { name: '服务状态' }).click()
  await page
    .getByRole('dialog')
    .getByRole('heading', { name: '服务状态' })
    .waitFor()
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: /Local Workspace/ }).click()
  await page.getByRole('menuitem', { name: '使用指南' }).click()
  await page.getByRole('heading', { name: 'User Guide' }).waitFor()
  assert.equal(await page.locator('main h1 svg').count(), 1)
  await page.getByRole('button', { name: /Local Workspace/ }).click()
  await page.getByRole('menuitem', { name: '关于项目' }).click()
  await page
    .getByRole('dialog')
    .getByRole('heading', { name: '关于项目' })
    .waitFor()
  await page.keyboard.press('Escape')
  await page.goto(`http://127.0.0.1:${port}/interviewers`)
  await page.getByRole('heading', { name: 'Interviewers' }).waitFor()
  await page.goto(`http://127.0.0.1:${port}/growth`)
  assert.equal(await page.getByRole('heading', { name: 'Reports' }).count(), 0)
  const positions = []
  for (const path of [
    '/',
    '/interview',
    '/interviewers',
    '/questions',
    '/knowledge',
    '/report',
    '/growth',
  ]) {
    await page.goto(`http://127.0.0.1:${port}${path}`)
    const title = page.locator('main h1').first()
    await title.waitFor()
    assert.equal(await title.locator('svg').count(), 1)
    positions.push({ path, ...(await title.boundingBox()) })
  }
  for (const position of positions)
    assert(
      Math.abs(position.x - positions[0].x) < 1 &&
        Math.abs(position.y - positions[0].y) < 1,
      JSON.stringify(positions)
    )
  console.log(
    'Workspace menu, settings pages, guide and page title positions passed'
  )
} finally {
  if (browser) await browser.close()
  server.kill('SIGTERM')
}
