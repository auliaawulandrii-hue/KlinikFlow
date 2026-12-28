import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRenderingServer, loadSummary, countQueues, RenderError } from './server.mjs';
import { renderSummary } from './view.mjs';
const ORIGIN='http://localhost:5173', TOKEN='test.eyJzdWIiOiIxIn0.token';
const summary={total:4,waiting:1,called:1,completed:2};

async function runWithServer(getSummary, fn, options={}){
  const server=createRenderingServer({getSummary,...options});
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  try{await fn('http://127.0.0.1:'+server.address().port);}
  finally{await new Promise(resolve=>server.close(resolve));}
}
async function open(base,mode='csr',token=TOKEN,origin=ORIGIN){
  return fetch(base+'/session',{method:'POST',headers:{Origin:origin,'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({token,mode}),redirect:'manual'});
}
async function cookieFor(base,mode='csr'){
  const response=await open(base,mode);
  assert.equal(response.status,303);
  assert.equal(response.headers.get('location'),'/'+mode);
  const set=response.headers.get('set-cookie');
  assert.match(set,/HttpOnly/);assert.match(set,/SameSite=Lax/);
  assert.ok(!set.includes(TOKEN));
  return set.split(';')[0];
}
const get=(base,path,cookie)=>fetch(base+path,{headers:cookie?{Cookie:cookie}:{}});
test('Upstream queue API uses bearer auth; only valid aggregate counts are returned',async()=>{
  const records=[{id:2,registration_id:7,status:'waiting'},{id:3,status:'called'},{id:4,status:'completed'},{id:5,status:'completed'}];
  assert.deepEqual(countQueues(records),summary);
  assert.deepEqual(countQueues([]),{total:0,waiting:0,called:0,completed:0});
  assert.throws(()=>countQueues([{status:'unknown'}]));
  const result=await loadSummary(TOKEN,{fetchImpl:async(url,options)=>{
    assert.equal(url.pathname,'/api/queues');
    assert.equal(options.headers.Authorization,'Bearer '+TOKEN);
    assert.equal(options.redirect,'error');
    return Response.json(records);
  }});
  assert.deepEqual(result,summary);assert.ok(!JSON.stringify(result).includes('registration_id'));
  await assert.rejects(()=>loadSummary(TOKEN,{fetchImpl:async()=>new Response('',{status:401})}),e=>e.status===401);
  await assert.rejects(()=>loadSummary(TOKEN,{fetchImpl:async()=>{throw new Error('network');}}),e=>e.status===503);
});
test('Unauthenticated direct routes and foreign origins do not disclose counts',async()=>{
  await runWithServer(async()=>summary,async base=>{
    for(const path of ['/csr','/ssr','/api/queue-summary']){
      const response=await get(base,path);assert.equal(response.status,401);
      assert.doesNotMatch(await response.text(),/data-value="total"/);
    }
    assert.equal((await open(base,'csr',TOKEN,'https://untrusted.example')).status,403);
    assert.equal((await open(base,'csr','not-a-jwt')).status,400);
  });
});
test('Session rejects invalid and forbidden backend tokens',async()=>{
  for(const status of [401,403,503]){
    await runWithServer(async()=>{throw new RenderError(status);},async base=>{
      const response=await open(base);assert.equal(response.status,status);
      assert.equal(response.headers.get('set-cookie'),null);
    });
  }
});
test('CSR HTML starts loading without counts, fetches current real data via API',async()=>{
  let data=summary;
  await runWithServer(async token=>{assert.equal(token,TOKEN);return data;},async base=>{
    const cookie=await cookieFor(base);
    const html=await (await get(base,'/csr',cookie)).text();
    assert.match(html,/data-summary="loading"/);
    assert.doesNotMatch(html,/data-value="total"/);
    assert.doesNotMatch(html,/Data simulasi|test\.eyJ/);
    assert.match(html,/src="\/assets\/csr.mjs"/);
    assert.deepEqual(await (await get(base,'/api/queue-summary',cookie)).json(),summary);
    data={total:5,waiting:2,called:1,completed:2};
    assert.deepEqual(await (await get(base,'/api/queue-summary',cookie)).json(),data);
  });
});
test('SSR initial HTML renders the current summary and requires no browser JS',async()=>{
  await runWithServer(async()=>summary,async base=>{
    const cookie=await cookieFor(base,'ssr');
    const html=await (await get(base,'/ssr',cookie)).text();
    assert.ok(html.includes(renderSummary(summary)));
    assert.doesNotMatch(html,/<script/);
    assert.match(html,/Data asli PostgreSQL/);
    assert.deepEqual(await (await get(base,'/api/queue-summary',cookie)).json(),summary);
  });
});
test('Backend failure gives safe errors instead of stale/simulated data',async()=>{
  let failure=false;
  await runWithServer(async()=>{if(failure)throw new Error('private detail');return summary;},async base=>{
    const cookie=await cookieFor(base);
    failure=true;
    const json=await get(base,'/api/queue-summary',cookie);
    assert.equal(json.status,503);assert.deepEqual(await json.json(),{detail:'Statistik tidak tersedia'});
    const ssr=await get(base,'/ssr',cookie);
    assert.equal(ssr.status,503);const html=await ssr.text();
    assert.match(html,/data-summary="error"/);assert.doesNotMatch(html,/private detail|data-value="total"/);
    assert.equal((await get(base,'/csr',cookie)).status,200);
  });
});
test('Expired or revoked session is denied; server-side logout invalidates cookie',async()=>{
  let tick=Date.now(), blocked=false;
  await runWithServer(async()=>{if(blocked)throw new RenderError(403);return summary;},async base=>{
    const cookie=await cookieFor(base);
    tick+=2000;
    assert.equal((await get(base,'/api/queue-summary',cookie)).status,401);
    const second=await cookieFor(base);
    blocked=true;
    assert.equal((await get(base,'/ssr',second)).status,403);
    assert.equal((await get(base,'/api/queue-summary',second)).status,401);
    blocked=false;
    const third=await cookieFor(base);
    const logout=await fetch(base+'/session/end',{method:'POST',headers:{Origin:base,Cookie:third},redirect:'manual'});
    assert.equal(logout.status,303);
    assert.equal((await get(base,'/ssr',third)).status,401);
  },{now:()=>tick,sessionTtlMs:1000});
});
test('Hosted HTTPS session uses secure cookie and the configured frontend link',async()=>{
  const frontend='https://demo-web.example.com', publicOrigin='https://demo-render.example.com';
  await runWithServer(async()=>summary,async base=>{
    const denied=await open(base,'csr',TOKEN,'https://untrusted.example');
    assert.equal(denied.status,403);
    const response=await open(base,'ssr',TOKEN,frontend);
    assert.equal(response.status,303);
    const set=response.headers.get('set-cookie');
    assert.match(set,/; Secure/);
    assert.match(set,/HttpOnly/);
    assert.match(set,/SameSite=Lax/);
    assert.ok(!set.includes(TOKEN));
    const cookie=set.split(';')[0];
    const html=await (await get(base,'/ssr',cookie)).text();
    assert.ok(html.includes('href="'+frontend+'"'));
    assert.ok(!html.includes('href="http://localhost:5173"'));
    const foreign=await fetch(base+'/session/end',{method:'POST',headers:{Origin:'https://untrusted.example',Cookie:cookie},redirect:'manual'});
    assert.equal(foreign.status,403);
    assert.equal((await get(base,'/ssr',cookie)).status,200);
    const logout=await fetch(base+'/session/end',{method:'POST',headers:{Origin:publicOrigin,Cookie:cookie},redirect:'manual'});
    assert.equal(logout.status,303);
    assert.match(logout.headers.get('set-cookie'),/; Secure/);
    assert.equal((await get(base,'/ssr',cookie)).status,401);
  },{origins:[frontend],frontendUrl:frontend,publicOrigin});
});
test('Rendering rejects untrusted or malformed frontend configuration',()=>{
  assert.throws(()=>createRenderingServer({origins:['https://web.example.com'],frontendUrl:'https://other.example.com'}));
  assert.throws(()=>createRenderingServer({origins:['*']}));
});
