import lighthouse from 'lighthouse';
import * as chromeLauncher from 'chrome-launcher';
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRenderingServer,loadSummary } from './server.mjs';
import { getAuditToken,sessionForAudit,setBrowserCookie } from './audit-auth.mjs';

const here=dirname(fileURLToPath(import.meta.url)),out=join(here,'..','docs','materi10');
const port=Number(process.env.RENDER_AUDIT_PORT||8003),base='http://127.0.0.1:'+port;
const chromePath=process.env.CHROME_PATH||'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe';
let measuring=null;
const auditResponses={csr:[],ssr:[]};
const server=createRenderingServer({getSummary:async token=>{
  const data=await loadSummary(token);
  if(measuring)auditResponses[measuring].push(data);
  return data;
}});
const config={extends:'lighthouse:default',settings:{
  onlyCategories:['performance'],formFactor:'mobile',throttlingMethod:'devtools',
  // Empty, independent browser profile for each audit; preserve only pre-established session cookie.
  disableStorageReset:true,
  throttling:{requestLatencyMs:150,downloadThroughputKbps:1600,uploadThroughputKbps:750,cpuSlowdownMultiplier:4}
}};
const token=await getAuditToken();
const before=await loadSummary(token);
await mkdir(out,{recursive:true});
await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(port,'127.0.0.1',resolve);});
const summary=[];
const observed=[];
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
try{
  for(const page of ['csr','ssr']){
    const cookie=await sessionForAudit(base,page,token);
    const chrome=await chromeLauncher.launch({chromePath,chromeFlags:['--headless=new','--disable-gpu','--no-first-run','--no-default-browser-check'],logLevel:'silent'});
    try{
      await setBrowserCookie(chrome.port,base,cookie);
      const url=base+'/'+page;
      console.log('Auditing '+url+' using Fast 3G (1600 / 750 kbps, 150 ms latency), authenticated session');
      measuring=page;
      const result=await lighthouse(url,{port:chrome.port,output:['html','json'],logLevel:'error'},config);
      if(!result?.lhr||result.lhr.runtimeError)throw new Error(JSON.stringify(result?.lhr?.runtimeError||'No Lighthouse result'));
      const lhr=result.lhr;
      if(lhr.finalDisplayedUrl!==url || lhr.audits['http-status-code']?.score===0)throw new Error('Unexpected audit page or HTTP status');
      measuring=null;
      // Lighthouse closes its temporary tab. Verify data delivery at the server during
      // the measured navigation, not through a separate post-audit request.
      const delivered=auditResponses[page];
      if(!delivered.length)throw new Error('No authenticated real-data response during Lighthouse audit.');
      const data=delivered[0];
      if(!delivered.every(x=>same(x,data)))throw new Error('Queue data changed during navigation.');
      observed.push(data);
      const name='Lighthouse-'+page.toUpperCase();
      // Reports may contain session cookie metadata in network details. A fresh opaque session is
      // destroyed with this temporary rendering server. Never include a JWT in reports or URLs.
      await writeFile(join(out,name+'.html'),result.report[0],'utf8');
      await writeFile(join(out,name+'.json'),result.report[1],'utf8');
      const row={page,url,fcp_ms:lhr.audits['first-contentful-paint'].numericValue,lcp_ms:lhr.audits['largest-contentful-paint'].numericValue,score:Math.round(lhr.categories.performance.score*100),lighthouseVersion:lhr.lighthouseVersion,fetchTime:lhr.fetchTime,userAgent:lhr.environment.hostUserAgent,queueSummary:data,settings:{formFactor:lhr.configSettings.formFactor,throttlingMethod:lhr.configSettings.throttlingMethod,throttling:lhr.configSettings.throttling,disableStorageReset:lhr.configSettings.disableStorageReset}};
      if(!Number.isFinite(row.fcp_ms)||!Number.isFinite(row.lcp_ms))throw new Error('Invalid measured metrics');
      summary.push(row);console.log(JSON.stringify(row));
    }finally{measuring=null;await chrome.kill();}
  }
  const after=await loadSummary(token);
  const comparable=observed.every(x=>same(x,before))&&same(before,after);
  await writeFile(join(out,'lighthouse-results.json'),JSON.stringify({dataSource:'FastAPI GET /api/queues → PostgreSQL',comparable,before,after,results:summary},null,2),'utf8');
  if(!comparable)throw new Error('Data antrean berubah selama audit. Ulangi pada saat data stabil.');
}finally{await new Promise(resolve=>server.close(resolve));}
console.log('Lighthouse actual database reports saved in docs/materi10; data remained identical.');