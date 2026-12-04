// 模拟 API；不连接模型或用户数据库。
import { chromium } from 'playwright'
import { spawn } from 'node:child_process'
import { setTimeout as delay } from 'node:timers/promises'
import assert from 'node:assert/strict'
const port = 18934
const server = spawn('./node_modules/.bin/vite', ['--host','127.0.0.1','--port',String(port),'--strictPort'], { stdio:'ignore' })
let browser
try {
  let ready = false
  for (let i=0;i<100;i++) { try { if ((await fetch(`http://127.0.0.1:${port}/`)).ok) { ready=true; break } } catch {} await delay(100) }
  assert(ready)
  browser = await chromium.launch({executablePath: process.env.VITEST_CHROME_PATH || '/run/current-system/sw/bin/google-chrome', args:['--no-sandbox']})
  const page = await browser.newPage()
  let retried=0
  const rows=[{id:'one',role_id:'cpp',status:'completed',created_at:'2026-12-04',report_status:'ready',complete:true,overall_score:80,interviewer_name:'陈远'}, {id:'two',role_id:'web',status:'completed',created_at:'2026-12-03',report_status:'failed',complete:false,overall_score:null,interviewer_name:'林清'}]
  await page.route('**/api/v1/**', async route => {
    const u=new URL(route.request().url()), method=route.request().method()
    const send=(body,status=200) => route.fulfill({status,contentType:'application/json',body:JSON.stringify(body)})
    if (u.pathname.endsWith('/health')) return send({status:'ok'})
    if (u.pathname.endsWith('/interviews') && method==='GET') return send(rows)
    if (u.pathname.endsWith('/two/report/retry') && method==='POST') { retried++; return send({status:'ready',report:{},error:null,rubric_version:'2.0'}) }
    return send({},404)
  })
  await page.goto(`http://127.0.0.1:${port}/report`)
  await page.getByText('陈远',{exact:true}).waitFor()
  await page.getByText('林清',{exact:true}).waitFor()
  const search=page.getByPlaceholder('搜索报告...')
  await search.fill('林清')
  assert.equal(await page.getByText('陈远',{exact:true}).count(),0)
  await page.getByRole('button',{name:'重试',exact:true}).click()
  await page.waitForTimeout(100)
  assert.equal(retried,1)
  console.log('Reports list, search and failed report retry passed')
} finally { if (browser) await browser.close(); server.kill('SIGTERM') }
