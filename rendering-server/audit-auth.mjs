import { createInterface } from 'node:readline/promises';
import { Writable } from 'node:stream';

export const auditOrigin=(process.env.RENDER_ALLOWED_ORIGINS||'http://localhost:5173').split(',')[0].trim();
export async function getAuditToken() {
  if(process.env.RENDER_AUDIT_TOKEN)return process.env.RENDER_AUDIT_TOKEN;
  if(!process.stdin.isTTY)throw new Error('Jalankan di terminal interaktif, lalu login saat diminta.');
  const rl=createInterface({input:process.stdin,output:process.stdout});
  let email;
  try{email=(await rl.question('Email akun KlinikFlow untuk pengujian: ')).trim();}
  finally{rl.close();}
  const muted=new Writable({write(_chunk,_encoding,callback){callback();}});
  const secret=createInterface({input:process.stdin,output:muted,terminal:true});
  let password;
  process.stdout.write('Password (tidak ditampilkan): ');
  try{password=await secret.question('');}
  finally{secret.close();process.stdout.write('\n');}
  let response;
  try{
    response=await fetch(new URL('/auth/login',process.env.KLINIKFLOW_API_URL||'http://127.0.0.1:8001'),{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({username:email,password}),redirect:'error',signal:AbortSignal.timeout(12000)});
  }catch{throw new Error('Backend login tidak tersedia.');}
  finally{password=undefined;}
  if(!response.ok)throw new Error('Login pengujian gagal. Periksa akun dan backend.');
  const token=(await response.json()).access_token;
  if(typeof token!=='string'||!token)throw new Error('Token pengujian tidak tersedia.');
  return token;
}
export async function sessionForAudit(base,mode,token) {
  const response=await fetch(base+'/session',{method:'POST',headers:{Origin:auditOrigin,'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({mode,token}),redirect:'manual'});
  if(response.status!==303)throw new Error('Tidak dapat membuat sesi rendering (HTTP '+response.status+').');
  const cookie=response.headers.get('set-cookie')?.split(';')[0];
  if(!cookie)throw new Error('Tidak ada cookie sesi.');
  return cookie;
}
export async function setBrowserCookie(debugPort,base,cookie){
  const tabs=await (await fetch('http://127.0.0.1:'+debugPort+'/json/list')).json();
  const target=tabs.find(tab=>tab.type==='page');
  if(!target)throw new Error('Chrome tab tidak tersedia.');
  const ws=new WebSocket(target.webSocketDebuggerUrl);
  try{
    await new Promise((resolve,reject)=>{ws.addEventListener('open',resolve,{once:true});ws.addEventListener('error',reject,{once:true});});
    const split=cookie.indexOf('=');
    const params={name:cookie.slice(0,split),value:cookie.slice(split+1),url:base+'/',path:'/',httpOnly:true,sameSite:'Lax'};
    const result=await new Promise((resolve,reject)=>{
      const timer=setTimeout(()=>reject(new Error('Chrome cookie timeout')),8000);
      ws.addEventListener('message',event=>{const m=JSON.parse(event.data);if(m.id===1){clearTimeout(timer);m.error?reject(new Error('Chrome cookie failed')):resolve(m.result);}});
      ws.send(JSON.stringify({id:1,method:'Network.setCookie',params}));
    });
    if(!result.success)throw new Error('Chrome session cookie was not set.');
  }finally{ws.close();}
}