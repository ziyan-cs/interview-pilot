// 模拟知识工作台 API；不访问个人笔记、不截图、不调用真实模型。
import { chromium } from 'playwright'
import { spawn } from 'node:child_process'
import { setTimeout as delay } from 'node:timers/promises'
import assert from 'node:assert/strict'
const port=18932
const server=spawn('./node_modules/.bin/vite',['--host','127.0.0.1','--port',String(port),'--strictPort'],{cwd:process.cwd(),stdio:'ignore'})
let browser
try {
 let ready=false
 for(let i=0;i<100;i++){try{if((await fetch(`http://127.0.0.1:${port}/`)).ok){ready=true;break}}catch{}await delay(100)}
 assert(ready)
 browser=await chromium.launch({executablePath:process.env.VITEST_CHROME_PATH || '/run/current-system/sw/bin/google-chrome',args:['--no-sandbox']})
 const page=await browser.newPage();let review=[];let calls=0;let allow=false
 page.on('dialog',async dialog => {if(allow)await dialog.accept();else await dialog.dismiss()})
 const f={path:'folder/demo.md',title:'示例',digest:'hash',size:16}
 await page.route('**/api/v1/**',async route => {
   const u=new URL(route.request().url()),method=route.request().method(),respond=(body,status=200) => route.fulfill({status,contentType:'application/json',body:JSON.stringify(body)})
   if(u.pathname.endsWith('/health'))return respond({status:'ok'})
   if(u.pathname.endsWith('/workspace/config'))return respond({root:'/allowed',allowed_root:'/allowed'})
   if(u.pathname.endsWith('/workspace/files'))return respond([f])
   if(u.pathname.endsWith('/workspace/file'))return respond({...f,content:'# 示例\n\nRAII 管理资源'})
   if(u.pathname.endsWith('/workspace/review') && method==='GET')return respond(review)
   if(u.pathname.endsWith('/workspace/review')){const body=route.request().postDataJSON();review=[{...body,id:1,digest:'hash',summary:null,error:null}];return respond({ok:true})}
   if(u.pathname.endsWith('/workspace/index/status'))return respond({state:'done',root:'/allowed',scanned:1,changed:1,failed:0,failures:[],error:null})
   if(u.pathname.endsWith('/workspace/index'))return respond({state:'running'})
   if(u.pathname.endsWith('/workspace/digest')){calls++;assert.equal(route.request().postDataJSON().confirm,true);review[0].summary=JSON.stringify({summary:'摘要',points:[],roles:[]});return respond({cached:false,result:{summary:'摘要',points:[],roles:[]}})}
   if(u.pathname.endsWith('/workspace/search'))return respond([{...f,matches:[{line:3,text:'RAII 管理资源'}]}])
   if(u.pathname.endsWith('/knowledge/search'))return respond([])
   return respond({detail:'unexpected'},404)
 })
 await page.goto(`http://127.0.0.1:${port}/knowledge`)
 await page.getByRole('button',{name:'Build Index / 建立索引'}).click()
 await page.getByText(/索引完成：扫描 1/).waitFor()
 await page.getByLabel('搜索文件与内容').fill('RAII');await page.getByRole('button',{name:'搜索',exact:true}).click()
 await page.getByRole('button',{name:/第 3 行/}).click();await page.getByText('选择原文段落并查看位置').waitFor()
 await page.getByRole('button',{name:'加入待审核 · 第 3 行'}).click()
 await page.locator('summary').filter({hasText:'folder/demo.md · 第 3 行'}).click()
 await page.getByRole('button',{name:'整理此片段'}).click();assert.equal(calls,0)
 allow=true;await page.getByRole('button',{name:'整理此片段'}).click();await page.getByText('模型整理完成，结果待审核。').waitFor();assert.equal(calls,1)
 assert((await page.getByText('新标签页打开').getAttribute('href')).includes('folder%2Fdemo.md'))
 console.log('011 knowledge: index status, search, location, review and explicit consent passed')
} finally {if(browser)await browser.close();server.kill('SIGTERM')}
