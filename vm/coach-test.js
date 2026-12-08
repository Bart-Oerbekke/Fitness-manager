"use strict";
const statusEl=document.getElementById("status"),model=document.getElementById("model"),consent=document.getElementById("consent"),ask=document.getElementById("ask"),answer=document.getElementById("answer");
let ready=false,busy=false;
const sync=()=>{ask.disabled=!ready||busy||!consent.checked||!model.value;model.disabled=!ready||busy;consent.disabled=busy};
consent.addEventListener("change",sync);model.addEventListener("change",sync);
async function json(path,options){
 const r=await fetch(path,{cache:"no-store",...options});
 const data=await r.json();if(!r.ok)throw Error(data.error||"Verbinding mislukt.");return data;
}
async function init(){
 try{
  const s=await json("/api/status");if(!s.connected)throw Error("ChatGPT niet verbonden.");
  const data=await json("/api/models");
  for(const m of data.models){const o=document.createElement("option");o.value=m.slug;o.textContent=m.displayName;model.append(o)}
  if(!model.options.length)throw Error("Geen modellen beschikbaar.");
  ready=true;statusEl.textContent="ChatGPT verbonden";
 }catch(e){statusEl.textContent=e.message}
 sync();
}
ask.addEventListener("click",async()=>{
 if(!ready||busy||!consent.checked)return;
 busy=true;sync();answer.textContent="Je coach denkt na…";
 try{
  const r=await json("/api/coach",{method:"POST",headers:{"Content-Type":"application/json","X-FM-Request":"coach-v1"},body:JSON.stringify({model:model.value,consent:true,prompt:"Dit is een fictieve verbindingstest. Ik voetbal dinsdag en donderdag. Welke hersteltip zou je geven op woensdag? Antwoord in maximaal drie korte Nederlandse zinnen."})});
  answer.textContent=r.text;
 }catch(e){answer.textContent=e.message}
 finally{busy=false;consent.checked=false;sync()}
});
init();
