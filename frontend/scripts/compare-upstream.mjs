// 对照固定版本的 DOM 几何，不截图、不做视觉判断。
import { chromium } from 'playwright'
import { spawn } from 'node:child_process'
import { setTimeout as delay } from 'node:timers/promises'
import assert from 'node:assert/strict'
const upstream=process.env.UPSTREAM_PATH || '/tmp/interview-shadcn-upstream'
const apps=[{cwd:process.cwd(),port:18941},{cwd:upstream,port:18942}]
const children=apps.map((a) => spawn('./node_modules/.bin/vite',['--host','127.0.0.1','--port',String(a.port),'--strictPort'],{cwd:a.cwd,stdio:'ignore'}))
let browser
try {
 for(const app of apps){let ready=false;for(let i=0;i<100;i++){try{if((await fetch(`http://127.0.0.1:${app.port}/`)).ok){ready=true;break}}catch{}await delay(100)}assert(ready,`Vite ${app.port} 未就绪`)}
 browser=await chromium.launch({executablePath:process.env.VITEST_CHROME_PATH || '/run/current-system/sw/bin/google-chrome',args:['--no-sandbox']})
 const targets=[{name:'Chats',paths:['/interview','/chats'],selector:'main section',child:true},{name:'Dashboard',paths:['/','/'],selector:'main [data-slot="card"]'},{name:'Tasks',paths:['/knowledge','/tasks'],selector:'main [data-slot="table-container"]'}]
 for(const viewport of [{width:1440,height:900},{width:1024,height:768},{width:390,height:844}]) for(const target of targets){
  const values=[]
  for(let i=0;i<apps.length;i++){const app=apps[i],page=await browser.newPage({viewport});if(i===0)await page.route('**/api/v1/**',route => {const url=route.request().url();let body=[];if(url.includes('/health'))body={status:'ok'};else if(url.includes('/growth'))body={points:[]};else if(url.includes('/workspace/config'))body={root:'/mock',allowed_root:'/mock'};return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(body)})});await page.goto(`http://127.0.0.1:${app.port}${target.paths[i]}`);await page.locator(target.selector).first().waitFor();values.push(await page.evaluate(({selector,child}) => {const el=document.querySelector(selector),inner=child?el?.firstElementChild:null;return {width:el?.getBoundingClientRect().width,left:inner?.getBoundingClientRect().width,rootFont:getComputedStyle(document.documentElement).fontSize,zoom:getComputedStyle(document.body).zoom}},{selector:target.selector,child:target.child}));await page.close()}
  assert.equal(values[0].rootFont,values[1].rootFont);assert.equal(values[0].zoom,values[1].zoom);assert(Math.abs(values[0].width-values[1].width)<2,JSON.stringify({target:target.name,viewport,values}));if(target.child)assert(Math.abs(values[0].left-values[1].left)<2,JSON.stringify({target:target.name,viewport,values}));console.log(`${target.name} ${viewport.width}x${viewport.height}: width ${values[0].width}px, upstream matched`)
 }
} finally {if(browser)await browser.close();children.forEach((c) => c.kill('SIGTERM'))}
