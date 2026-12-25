import { renderSummary, loadingMarkup, errorMarkup, authMarkup } from '/assets/view.mjs';

const content=document.getElementById('summary');
async function load(){
  content.setAttribute('aria-busy','true');
  content.innerHTML=loadingMarkup;
  try{
    const response=await fetch('/api/queue-summary',{headers:{Accept:'application/json'},credentials:'same-origin',cache:'no-store',signal:AbortSignal.timeout(12000)});
    if(response.status===401 || response.status===403){content.innerHTML=authMarkup('Sesi login tidak valid atau akses ditolak.');return;}
    if(!response.ok)throw new Error('Request failed');
    content.innerHTML=renderSummary(await response.json());
  }catch{
    content.innerHTML=errorMarkup(true);
    document.getElementById('retry').addEventListener('click',load,{once:true});
  }finally{content.setAttribute('aria-busy','false');}
}
load();