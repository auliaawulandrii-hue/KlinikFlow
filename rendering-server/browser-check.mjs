import * as chromeLauncher from 'chrome-launcher';
import { mkdir,writeFile } from 'node:fs/promises';
import { dirname,join } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { createRenderingServer,loadSummary } from './server.mjs';
import { getAuditToken } from './audit-auth.mjs';

const here=dirname(fileURLToPath(import.meta.url));
const chromePath=process.env.CHROME_PATH||'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe';
const frontend=process.env.RENDER_TEST_FRONTEND||'http://localhost:5173';
const port=Number(process.env.RENDER_PORT||8003),base='http://127.0.0.1:'+port;
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function until(fn,limit=18000){
  const end=Date.now()+limit;
  while(Date.now()<end){try{const result=await fn();if(result)return result;}catch{}await sleep(100);}
  throw new Error('Timeout waiting for browser');
}
async function connect(target){
  const ws=new WebSocket(target.webSocketDebuggerUrl);let last=0;
  const pending=new Map(),listeners=new Map();
  await new Promise((resolve,reject)=>{ws.addEventListener('open',resolve,{once:true});ws.addEventListener('error',reject,{once:true});});
  ws.addEventListener('message',event=>{
    const m=JSON.parse(event.data);
    if(m.id&&pending.has(m.id)){const {resolve,reject}=pending.get(m.id);pending.delete(m.id);m.error?reject(new Error(m.error.message)):resolve(m.result);}
    if(m.method)for(const fn of listeners.get(m.method)||[])fn(m.params);
  });
  const send=(method,params={})=>new Promise((resolve,reject)=>{
    const id=++last;pending.set(id,{resolve,reject});ws.send(JSON.stringify({id,method,params}));
    setTimeout(()=>{if(pending.delete(id))reject(new Error('CDP timeout: '+method));},12000).unref();
  });
  const evaluate=async expression=>(await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true,userGesture:true})).result.value;
  const navigate=async url=>{
    await send('Page.navigate',{url});
    await until(()=>evaluate('location.href === '+JSON.stringify(url)+' && document.readyState !== "loading"'));
  };
  await send('Page.enable');await send('Network.enable');await send('Runtime.enable');
  return {ws,send,evaluate,navigate,listeners};
}
const token=await getAuditToken();
const expected=await loadSummary(token);
const server=createRenderingServer();
await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(port,'127.0.0.1',resolve);});
let chrome,main,tab;
try{
  chrome=await chromeLauncher.launch({chromePath,chromeFlags:['--headless=new','--disable-gpu','--window-size=1280,900'],logLevel:'silent'});
  const tabs=async()=>(await(await fetch('http://127.0.0.1:'+chrome.port+'/json/list')).json()).filter(t=>t.type==='page');
  main=await connect((await tabs())[0]);
  await main.navigate(frontend+'/');
  await main.evaluate('localStorage.setItem("access_token",'+JSON.stringify(token)+')');
  await main.send('Page.reload');
  const button=(text)=>'Array.from(document.querySelectorAll("button")).find(b=>b.textContent.trim()==='+JSON.stringify(text)+')';
  await until(()=>main.evaluate('!!('+button('CSR & SSR')+')'));
  await main.evaluate('('+button('CSR & SSR')+').click()');
  await until(()=>main.evaluate('!!('+button('Buka halaman CSR')+')'));
  await main.evaluate('('+button('Buka halaman CSR')+').click()');
  const target=await until(async()=> (await tabs()).find(t=>t.url===base+'/csr' || t.url===base+'/session'));
  tab=await connect(target);
  if(target.url.endsWith('/session')) {
    const status = await tab.evaluate('document.querySelector("[data-summary=auth]")?.textContent');
    if(status)throw new Error('Session handoff: '+status);
  }
  const ready=()=>tab.evaluate('!!document.querySelector("[data-summary=ready]")');
  const values='Object.fromEntries(Array.from(document.querySelectorAll("[data-value]"),el=>[el.dataset.value,Number(el.textContent.replace(/\\./g,""))]))';
  await until(ready);
  assert.deepEqual(await tab.evaluate(values),expected);
  assert.ok(await tab.evaluate('document.cookie.indexOf("klinikflow_render_sid") === -1'));
  assert.ok(await tab.evaluate('!location.href.includes("?")'));
  console.log('Frontend menu -> authenticated CSR navigation succeeded; opaque HttpOnly session');
  async function screenshot(name){
    const docs=join(here,'..','docs','materi10');await mkdir(docs,{recursive:true});
    await tab.send('Emulation.setDeviceMetricsOverride',{width:1280,height:900,deviceScaleFactor:1,mobile:false});
    const shot=await tab.send('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});
    await writeFile(join(docs,name),Buffer.from(shot.data,'base64'));
  }
  await tab.send('Network.setBlockedURLs',{urls:['*api/queue-summary*']});
  await tab.navigate(base+'/csr');
  await until(()=>tab.evaluate('!!document.querySelector("[data-summary=error]")'));
  assert.equal(await tab.evaluate('document.querySelector("#retry").textContent'),'Coba lagi');
  await screenshot('CSR-error.png');
  await tab.send('Network.setBlockedURLs',{urls:[]});
  await tab.evaluate('document.querySelector("#retry").click()');await until(ready);
  assert.deepEqual(await tab.evaluate(values),expected);
  console.log('CSR network failure and retry: recovered original database statistics');
  await tab.send('Fetch.enable',{patterns:[{urlPattern:'*api/queue-summary*'}]});
  let paused=null;tab.listeners.set('Fetch.requestPaused',[e=>{paused=e.requestId;}]);
  await tab.navigate(base+'/csr');await until(()=>paused);
  assert.ok(await tab.evaluate('!!document.querySelector("[data-summary=loading]")'));
  await screenshot('CSR-loading.png');
  await tab.send('Fetch.continueRequest',{requestId:paused});await tab.send('Fetch.disable');
  await until(ready);assert.deepEqual(await tab.evaluate(values),expected);
  await screenshot('CSR-data.png');
  const requests=[];tab.listeners.set('Network.requestWillBeSent',[e=>requests.push(e.request.url)]);
  await tab.navigate(base+'/ssr');
  assert.deepEqual(await tab.evaluate(values),expected);
  await sleep(500);assert.ok(!requests.some(url=>url.includes('/api/queue-summary')));
  await screenshot('SSR-data.png');
  console.log('SSR data in initial HTML, no browser API request; both show '+JSON.stringify(expected));
  // End renderer session and ensure direct access is now denied.
  await tab.evaluate('document.querySelector(".session-end button").click()');
  await until(()=>tab.evaluate('!!document.querySelector("[data-summary=auth]")'));
  assert.equal(await tab.evaluate('document.querySelector("[data-value=total]")'),null);
  assert.deepEqual(await loadSummary(token),expected);
  console.log('Logout, access denial, real data equality and regression browser checks passed.');
}finally{
  tab?.ws.close();main?.ws.close();
  if(chrome)await chrome.kill();
  await new Promise(resolve=>server.close(resolve));
}
