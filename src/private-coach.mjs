// The private PWA is served by the owner-only VM; never contact it from the public preview.
export function createPrivateCoach(location,request=globalThis.fetch){
 if(location.protocol!=="https:"||!location.hostname.endsWith(".ts.net")||!["/app/","/app/index.html"].includes(location.pathname))return null;
 async function call(path,options={}){
  let response;try{response=await request(path,{...options,cache:"no-store",credentials:"same-origin",redirect:"error",signal:AbortSignal.timeout(path==="/api/status"?15000:path==="/api/models"?35000:135000)})}
  catch{throw Error("Privécoach niet bereikbaar. Controleer Tailscale en je internetverbinding.")}
  if(!response.ok)throw Error(response.status===429?"Coach is bezig of de gebruikslimiet is bereikt. Probeer later opnieuw.":response.status===403?"Geen toegang tot de privécoach. Controleer je Tailscale-account.":"Coach tijdelijk niet beschikbaar. Controleer de VM en ChatGPT-verbinding.");
  try{return await response.json()}catch{throw Error("Ongeldig antwoord van de privécoach.")}
 }
 return Object.freeze({
  async status(){const x=await call("/api/status");return {status:x?.connected===true?"connected":"disconnected",sharing:x?.connected===true}},
  async models(){const x=await call("/api/models");if(!Array.isArray(x?.models)||!x.models.every(m=>typeof m?.slug==="string"&&typeof m?.displayName==="string"))throw Error("Ongeldige modellijst.");return x.models},
  async ask(model,prompt){const body=JSON.stringify({model,prompt,consent:true});if(new TextEncoder().encode(body).length>128*1024||prompt.length>100000)throw Error("Trainingscontext is te groot. Stel een kortere vraag of probeer later opnieuw.");const x=await call("/api/coach",{method:"POST",headers:{"Content-Type":"application/json","X-FM-Request":"coach-v1"},body});if(typeof x?.text!=="string"||!x.text.trim()||x.text.length>12000)throw Error("Ongeldig AI-antwoord.");return x.text}
 });
}
