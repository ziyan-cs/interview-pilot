// 实际页面截图：临时数据库、无模型调用、浏览器内容区全屏。
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { chromium } from 'playwright'

const root = resolve('..')
const temp = mkdtempSync(join(tmpdir(), 'interview-scene-'))
const port = 18950
const env = { ...process.env, DATABASE_URL: `sqlite:///${temp}/test.db`, INTERVIEW_INDEX_DIR: `${temp}/index`, INTERVIEW_SETTINGS_PATH: `${temp}/settings.json`, INTERVIEW_BACKUP_DIR: `${temp}/backups`, DEEPSEEK_API_KEY: '', ONLINE_SEARCH_ENABLED: 'false' }
const server = spawn(`${root}/.venv/bin/python`, ['-m', 'uvicorn', '--app-dir', `${root}/backend`, 'app.main:app', '--host', '127.0.0.1', '--port', String(port)], { cwd: root, env, stdio: 'ignore' })
let browser
try {
  let ready = false
  for (let i = 0; i < 120; i++) {
    if (server.exitCode !== null) break
    try { if ((await fetch(`http://127.0.0.1:${port}/api/v1/health`)).ok) { ready = true; break } } catch {}
    await delay(250)
  }
  assert(ready, '临时服务没有就绪')
  browser = await chromium.launch({ executablePath: process.env.VITEST_CHROME_PATH || '/run/current-system/sw/bin/google-chrome', args: ['--no-sandbox'] })
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 })
  await page.goto(`http://127.0.0.1:${port}/interview`)
  await page.getByRole('button', { name: /陈远.*C\+\+ 后端/ }).click()
  await page.locator('img[src="/images/interview-scenes/alex.png"]').waitFor()
  await page.evaluate(() => document.fonts.ready)
  const png = await page.screenshot({ animations: 'disabled' })
  // 仅转换文件格式，不改变截图的内容或尺寸。
  const webp = await page.evaluate(async (base64) => {
    const img = new Image()
    img.src = `data:image/png;base64,${base64}`
    await img.decode()
    const canvas = document.createElement('canvas')
    canvas.width = img.naturalWidth
    canvas.height = img.naturalHeight
    canvas.getContext('2d').drawImage(img, 0, 0)
    return canvas.toDataURL('image/webp', 0.95).split(',')[1]
  }, png.toString('base64'))
  writeFileSync(`${root}/docs/screenshots/interview.webp`, Buffer.from(webp, 'base64'))
  console.log('已保存 1440×900 真实页面截图；数据库和模型均为隔离状态。')
} finally {
  if (browser) await browser.close()
  if (server.exitCode === null) server.kill('SIGTERM')
  await Promise.race([new Promise((resolve) => server.once('exit', resolve)), delay(5000)])
  rmSync(temp, { recursive: true, force: true })
}
