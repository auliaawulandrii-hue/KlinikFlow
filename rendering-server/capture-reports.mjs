import * as chromeLauncher from 'chrome-launcher';
import { readFile,writeFile } from 'node:fs/promises';
import { dirname,join } from 'node:path';
import { fileURLToPath,pathToFileURL } from 'node:url';
const here=dirname(fileURLToPath(import.meta.url));
const docs=join(here,'..','docs','materi10');
const chromePath=process.env.CHROME_PATH||'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe';
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const chrome=await chromeLauncher.launch({chromePath,chromeFlags:['--headless=new','--window-size=1440,1080','--disable-gpu'],logLevel:'silent'});
let ws;
try{
  const tabs=await (await fetch('http://127.0.0.1:'+chrome.port+'/json/list')).json();
  ws=new WebSocket(tabs.find(t=>t.type==='page').webSocketDebuggerUrl);
  await new Promise((resolve,reject)=>{ws.addEventListener('open',resolve,{once:true});ws.addEventListener('error',reject,{once:true});});
  let last=0; const pending=new Map();
  ws.addEventListener('message',evt=>{const m=JSON.parse(evt.data);if(pending.has(m.id)){const {resolve,reject}=pending.get(m.id);pending.delete(m.id);m.error?reject(new Error(m.error.message)):resolve(m.result);}});
  const send=(method,params={})=>new Promise((resolve,reject)=>{const id=++last;pending.set(id,{resolve,reject});ws.send(JSON.stringify({id,method,params}));setTimeout(()=>{if(pending.delete(id))reject(new Error('Timeout: '+method));},10000).unref();});
  await send('Page.enable');
  await send('Emulation.setDeviceMetricsOverride',{width:1440,height:1080,deviceScaleFactor:1,mobile:false});
  for(const mode of ['CSR','SSR']){
    const report=join(docs,'Lighthouse-'+mode+'.html');
    await readFile(report);
    await send('Page.navigate',{url:pathToFileURL(report).href});
    const end=Date.now()+15000;
    let ready=false;
    while(Date.now()<end){
      try{
        const out=await send('Runtime.evaluate',{expression:'document.body.innerText.includes("First Contentful Paint") && document.body.innerText.includes("Largest Contentful Paint")',returnByValue:true});
        if(out.result.value){ready=true;break;}
      }catch{}
      await sleep(200);
    }
    if(!ready)throw new Error('Lighthouse report not rendered: '+mode);
    await sleep(500);
    const result=await send('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});
    await writeFile(join(docs,'Lighthouse-'+mode+'.png'),Buffer.from(result.data,'base64'));
    console.log('Captured actual Lighthouse report: '+mode);
  }
}finally{ws?.close();await chrome.kill();}
