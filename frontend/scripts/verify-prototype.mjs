import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { resolve } from 'node:path'
import { chromium } from 'playwright'

const base = process.env.PREVIEW_URL || 'http://127.0.0.1:4174'
const output = resolve(
  process.env.SCREENSHOT_DIR || '../docs/evidence/verification/006-visual'
)
await mkdir(output, { recursive: true })
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || undefined,
  headless: true,
  args:
    process.env.CHROME_NO_SANDBOX === '1'
      ? ['--no-sandbox', '--disable-dev-shm-usage']
      : [],
})
const pages = [
  ['dashboard', '/', '总览'],
  ['interview', '/interview', '面试工作台'],
  ['report', '/report', '评估报告'],
  ['growth', '/growth', '成长中心'],
  ['knowledge', '/knowledge', '知识库'],
]
const problems = []
try {
  for (const theme of ['light', 'dark']) {
    const context = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      deviceScaleFactor: 1,
    })
    await context.addCookies([
      { name: 'vite-ui-theme', value: theme, url: base },
    ])
    const page = await context.newPage()
    page.on('pageerror', (error) => problems.push(error.message))
    page.on('request', (request) => {
      if (request.url().includes('/api/v1/'))
        problems.push('原型不应调用业务 API')
    })
    for (const [name, path, heading] of pages) {
      const response = await page.goto(base + path, {
        waitUntil: 'networkidle',
      })
      assert.equal(response?.status(), 200)
      assert.equal(await page.locator('h1').first().innerText(), heading)
      assert.ok(
        await page.evaluate(
          (expected) => document.documentElement.classList.contains(expected),
          theme
        )
      )
      assert.equal(
        await page.evaluate(
          () => document.documentElement.scrollWidth > innerWidth
        ),
        false
      )
      await page.screenshot({
        path: `${output}/${name}-${theme}.png`,
        fullPage: true,
      })
      console.log(`${name} ${theme}: OK`)
    }
    await context.close()
  }
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
  })
  const page = await context.newPage()
  page.on('pageerror', (error) => problems.push(error.message))
  page.on('request', (request) => {
    if (request.url().includes('/api/v1/'))
      problems.push('原型不应调用业务 API')
  })
  await page.goto(base, { waitUntil: 'networkidle' })
  await page.getByRole('combobox', { name: '选择目标岗位' }).click()
  await page.getByRole('option', { name: 'Web 前端' }).click()
  await page.getByRole('link', { name: '开始模拟面试' }).click()
  await page
    .getByText('解释 JavaScript 事件循环中微任务和宏任务的执行顺序。')
    .waitFor()
  await page.getByRole('button', { name: '录音入口' }).click()
  await page
    .getByText('当前为演示模式，不会访问麦克风或上传音频。', { exact: false })
    .waitFor()
  await page.getByRole('button', { name: '查看示例转写' }).click()
  await page
    .getByRole('textbox', { name: '检查并修改转写' })
    .fill('这是人工确认的演示回答')
  await page.getByRole('button', { name: '确认转写' }).click()
  assert.equal(
    await page.getByRole('textbox', { name: '输入回答' }).inputValue(),
    '这是人工确认的演示回答'
  )
  await page.getByRole('button', { name: '发送回答' }).click()
  await page.getByText('这是人工确认的演示回答').waitFor()
  await page.getByText('演示追问：', { exact: false }).waitFor()
  await page.getByRole('button', { name: '下一题（演示）' }).click()
  await page.getByText('第 2 题 / 共 4 题').waitFor()
  await page.getByRole('link', { name: '结束面试' }).click()
  await page
    .getByText('Web 前端开发工程师 · 12月03日', { exact: false })
    .waitFor()
  await page.goto(base + '/growth', { waitUntil: 'networkidle' })
  await page.getByRole('combobox', { name: '筛选岗位' }).click()
  await page.getByRole('option', { name: 'Web 前端' }).click()
  await page.getByText('JavaScript 基础').waitFor()
  await page.goto(base + '/knowledge', { waitUntil: 'networkidle' })
  await page.getByRole('tab', { name: 'Web 前端' }).click()
  await page.getByRole('textbox', { name: '搜索知识点' }).fill('React')
  await page.getByText('React 状态和渲染快照').first().waitFor()
  await page.getByRole('button', { name: '切换主题' }).click()
  await page.getByRole('menuitem', { name: '深色' }).click()
  assert.ok(
    await page.evaluate(() =>
      document.documentElement.classList.contains('dark')
    )
  )
  await page.getByRole('button', { name: '搜索页面' }).click()
  await page
    .getByRole('dialog')
    .getByRole('option', { name: '成长中心' })
    .click()
  await page.getByRole('heading', { name: '成长中心' }).waitFor()
  console.log('desktop interactions: OK')
  await context.close()
  const mobile = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 1,
    isMobile: true,
    hasTouch: true,
  })
  const mp = await mobile.newPage()
  mp.on('pageerror', (error) => problems.push(error.message))
  for (const [name, path] of pages) {
    const response = await mp.goto(base + path, { waitUntil: 'networkidle' })
    assert.equal(response?.status(), 200)
    assert.equal(
      await mp.evaluate(
        () => document.documentElement.scrollWidth > innerWidth
      ),
      false
    )
    await mp.screenshot({
      path: `${output}/${name}-mobile.png`,
      fullPage: true,
    })
    console.log(`${name} mobile: OK`)
  }
  await mp.getByRole('button', { name: '切换侧栏' }).click()
  await mp.getByRole('link', { name: '模拟面试' }).click()
  await mp.getByRole('button', { name: '查看面试进度' }).click()
  await mp.getByText('面试进度').waitFor()
  console.log('mobile navigation: OK')
  await mobile.close()
  assert.deepEqual(problems, [])
} finally {
  await browser.close()
}
