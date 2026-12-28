import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { randomBytes } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { renderSummary, validateSummary, loadingMarkup, errorMarkup, authMarkup } from './view.mjs';

const assets = new Map([
  ['/assets/styles.css', ['styles.css', 'text/css; charset=utf-8']],
  ['/assets/csr.mjs', ['csr.mjs', 'text/javascript; charset=utf-8']],
  ['/assets/view.mjs', ['view.mjs', 'text/javascript; charset=utf-8']]
]);
const COOKIE = 'klinikflow_render_sid';
const SESSION_TTL = 10 * 60 * 1000;
const MAX_SESSIONS = 256;
const allowedOrigins = (process.env.RENDER_ALLOWED_ORIGINS || 'http://localhost:5173,http://127.0.0.1:5173').split(',').map(x=>x.trim()).filter(Boolean);

export class RenderError extends Error {
  constructor(status) { super('Rendering request failed'); this.status=status; }
}

export function countQueues(rows) {
  if (!Array.isArray(rows)) throw new RenderError(503);
  const data = { total: rows.length, waiting:0, called:0, completed:0 };
  for (const row of rows) {
    if (!row || !['waiting','called','completed'].includes(row.status)) throw new RenderError(503);
    data[row.status]++;
  }
  return validateSummary(data);
}

export async function loadSummary(token, { apiUrl = process.env.KLINIKFLOW_API_URL || 'http://127.0.0.1:8001', fetchImpl = fetch } = {}) {
  if (typeof token !== 'string' || !token) throw new RenderError(401);
  let response;
  try {
    response = await fetchImpl(new URL('/api/queues', apiUrl), {
      headers: { Authorization: 'Bearer ' + token, Accept: 'application/json' },
      cache:'no-store', redirect:'error', signal:AbortSignal.timeout(7000)
    });
  } catch { throw new RenderError(503); }
  if (response.status === 401 || response.status === 403) throw new RenderError(response.status);
  if (!response.ok) throw new RenderError(503);
  try { return countQueues(await response.json()); }
  catch { throw new RenderError(503); }
}

function renderPage(mode, content, authenticated = true, frontendOrigin = 'http://localhost:5173') {
  const isCSR = mode === 'csr';
  const name = isCSR ? 'Client-Side Rendering' : 'Server-Side Rendering';
  return `<!doctype html>
<html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>KlinikFlow | ${mode.toUpperCase()}</title><meta name="description" content="Perbandingan rendering statistik antrean KlinikFlow"><link rel="stylesheet" href="/assets/styles.css"></head>
<body><header><div class="wrap"><a class="brand" href="/csr"><span class="brand-mark" aria-hidden="true"><svg viewBox="0 0 24 24" width="100%" height="100%" display="block"><path d="M12 6v12M6 12h12" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg></span>KlinikFlow</a><nav aria-label="Metode rendering"><a href="/csr"${isCSR?' aria-current="page"':''}>CSR</a><a href="/ssr"${isCSR?'':' aria-current="page"'}>SSR</a></nav></div></header>
<main class="wrap"><p class="mode">${name} (${mode.toUpperCase()})</p><h1>Ringkasan antrean klinik</h1><p class="intro">Pantau antrean menunggu, dipanggil, dan selesai dalam satu tampilan.</p>
<aside class="notice"><strong>Data asli PostgreSQL.</strong> Ringkasan seluruh antrean yang tersimpan (semua jadwal), tanpa identitas pasien. Data diperbarui setiap pemuatan halaman.</aside>
<div id="summary" aria-live="polite" aria-busy="${isCSR && authenticated}">${content}</div>
${isCSR && authenticated?'<noscript><p>Aktifkan JavaScript untuk memuat data pada halaman CSR.</p></noscript>':''}</main>
<footer class="wrap"><a href="${frontendOrigin}">Kembali ke KlinikFlow</a> · Modul Materi 10${authenticated?' <form class="session-end" method="post" action="/session/end"><button type="submit">Akhiri sesi rendering</button></form>':''}</footer>
${isCSR && authenticated?'<script type="module" src="/assets/csr.mjs"></script>':''}</body></html>`;
}

function cookieId(req) {
  const matches = (req.headers.cookie || '').split(';').map(x=>x.trim()).filter(x=>x.startsWith(COOKIE+'='));
  if (matches.length!==1) return null;
  const value=matches[0].slice(COOKIE.length+1);
  return /^[a-f0-9]{64}$/.test(value)?value:null;
}
function sessionCookie(id, seconds, secure) {
  return COOKIE+'='+id+'; Path=/; HttpOnly; SameSite=Lax; Max-Age='+seconds+(secure?'; Secure':'');
}
function exactOrigin(value) {
  const url = new URL(value);
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password ||
      url.pathname !== '/' || url.search || url.hash || value.includes('*'))
    throw new Error('Rendering origin must be an exact HTTP(S) origin');
  return url.origin;
}
function statusFor(error) { return [401,403].includes(error?.status)?error.status:503; }
async function readForm(req) {
  if (!(req.headers['content-type'] || '').startsWith('application/x-www-form-urlencoded')) throw new RenderError(415);
  const chunks=[]; let size=0;
  for await (const chunk of req) {
    size += chunk.length;
    if(size>8192) throw new RenderError(413);
    chunks.push(chunk);
  }
  return new URLSearchParams(Buffer.concat(chunks).toString('utf8'));
}

export function createRenderingServer({
  getSummary=loadSummary, origins=allowedOrigins, sessionTtlMs=SESSION_TTL, now=()=>Date.now(),
  frontendUrl=process.env.RENDER_FRONTEND_URL,
  publicOrigin=process.env.RENDER_PUBLIC_ORIGIN,
}={}) {
  const trustedOrigins=origins.map(exactOrigin);
  const frontendOrigin=exactOrigin(frontendUrl || trustedOrigins[0]);
  if (!trustedOrigins.includes(frontendOrigin)) throw new Error('Rendering frontend must be in RENDER_ALLOWED_ORIGINS');
  const externalOrigin=publicOrigin ? exactOrigin(publicOrigin) : null;
  const secureCookie=externalOrigin?.startsWith('https://') || false;
  const page=(mode,content,authenticated=true)=>renderPage(mode,content,authenticated,frontendOrigin);
  const setCookie=(id,seconds)=>sessionCookie(id,seconds,secureCookie);
  const sessions=new Map();
  const headers={
    'Cache-Control':'no-store',
    'X-Content-Type-Options':'nosniff',
    'Referrer-Policy':'no-referrer',
    'Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'"
  };
  function prune() { for(const [id,s] of sessions) if(s.expires<=now()) sessions.delete(id); }
  function sessionFor(req) {
    const id=cookieId(req);
    const session=id && sessions.get(id);
    if(!session || session.expires<=now()){ if(id)sessions.delete(id); return null; }
    return {id,token:session.token};
  }
  function drop(req) {const id=cookieId(req);if(id)sessions.delete(id);}
  return createServer(async(req,res)=>{
    const send=(status,type,body,extra={})=>{
      res.writeHead(status,{...headers,'Content-Type':type,...extra});
      res.end(req.method==='HEAD'?undefined:body);
    };
    const html='text/html; charset=utf-8', json='application/json; charset=utf-8';
    const route=new URL(req.url,'http://localhost').pathname;

    // JWT is accepted only by POST from the configured frontend; never in the URL.
    if(route==='/session' && req.method==='POST'){
      if(!trustedOrigins.includes(req.headers.origin))return send(403,html,page('csr',authMarkup('Buka menu CSR & SSR dari KlinikFlow.'),false));
      let form;
      try {form=await readForm(req);}
      catch(e){return send(e.status||400,html,page('csr',authMarkup('Permintaan sesi tidak valid.'),false));}
      const mode=form.get('mode'),token=form.get('token');
      if(!['csr','ssr'].includes(mode) || !token || token.length>4096 || !/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(token))
        return send(400,html,page('csr',authMarkup('Sesi tidak valid. Silakan masuk kembali.'),false));
      try {await getSummary(token);}
      catch(e){const status=statusFor(e);return send(status,html,page(mode,authMarkup(status===503?'Backend statistik sedang tidak tersedia. Buka kembali menu setelah backend berjalan.':'Sesi login tidak valid atau akses ditolak.'),false));}
      prune(); drop(req);
      if(sessions.size>=MAX_SESSIONS) return send(503,html,page(mode,authMarkup('Layanan sesi sedang penuh. Coba kembali.'),false));
      let expires=now()+sessionTtlMs;
      try { const payload=JSON.parse(Buffer.from(token.split('.')[1],'base64url').toString('utf8')); if(Number.isFinite(payload.exp))expires=Math.min(expires,payload.exp*1000); } catch {}
      if(expires<=now())return send(401,html,page(mode,authMarkup('Sesi login sudah berakhir.'),false));
      const id=randomBytes(32).toString('hex');
      sessions.set(id,{token,expires});
      return send(303,'text/plain','Redirect',{Location:'/'+mode,'Set-Cookie':setCookie(id,Math.max(1,Math.ceil((expires-now())/1000)))});
    }
    if(route==='/session/end' && req.method==='POST'){
      const expectedOrigin=externalOrigin || 'http://'+req.headers.host;
      // Behind TLS termination the trusted configured public origin, not a spoofable forwarded header,
      // determines the logout origin. Preserve the original local same-origin behavior.
      const allowed=externalOrigin ? req.headers.origin===expectedOrigin :
        (req.headers.origin===expectedOrigin || req.headers['sec-fetch-site']==='same-origin');
      if(!allowed)return send(403,'text/plain','Forbidden');
      drop(req);
      return send(303,'text/plain','Redirect',{Location:'/csr','Set-Cookie':setCookie('',0)});
    }
    if(!['GET','HEAD'].includes(req.method))return send(405,'text/plain','Method not allowed',{Allow:'GET, HEAD'});
    if(route==='/')return send(302,'text/plain','Redirect',{Location:'/csr'});
    if(route==='/favicon.ico')return send(204,'image/x-icon','');
    if(assets.has(route)){
      const [file,type]=assets.get(route);
      try{return send(200,type,await readFile(new URL(file,import.meta.url)));}
      catch{return send(404,'text/plain','Not found');}
    }
    if(route==='/health')return send(200,json,JSON.stringify({status:'healthy'}));
    if(!['/csr','/ssr','/api/queue-summary'].includes(route))return send(404,'text/plain; charset=utf-8','Halaman tidak ditemukan');

    const session=sessionFor(req),mode=route==='/ssr'?'ssr':'csr';
    if(!session){
      if(route==='/api/queue-summary')return send(401,json,JSON.stringify({detail:'Sesi rendering diperlukan'}));
      return send(401,html,page(mode,authMarkup(),false));
    }
    if(route==='/csr')return send(200,html,page('csr',loadingMarkup));
    try{
      const summary=validateSummary(await getSummary(session.token));
      return route==='/ssr'?send(200,html,page('ssr',renderSummary(summary))):send(200,json,JSON.stringify(summary));
    }catch(e){
      const status=statusFor(e);
      if(status===401 || status===403){
        drop(req);
        const extra={'Set-Cookie':setCookie('',0)};
        return route==='/ssr'?send(status,html,page('ssr',authMarkup('Sesi login tidak valid atau akses ditolak.'),false),extra):send(status,json,JSON.stringify({detail:'Sesi login tidak valid atau akses ditolak'}),extra);
      }
      return route==='/ssr'?send(503,html,page('ssr',errorMarkup(false))):send(503,json,JSON.stringify({detail:'Statistik tidak tersedia'}));
    }
  });
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href){
  const port=Number(process.env.RENDER_PORT || process.env.PORT || 8003),host=process.env.RENDER_HOST || '127.0.0.1',server=createRenderingServer();
  server.on('error',error=>{console.error(error.code==='EADDRINUSE'?`Port ${port} sudah digunakan. Jangan menjalankan server dua kali.`:'Rendering server gagal dimulai.');process.exitCode=1;});
  server.listen(port,host,()=>console.log('KlinikFlow Materi 10: listening on '+host+':'+port+' (buka melalui menu CSR & SSR)'));
}