export function createCoachService(client){
 let busy=false;
 const safeSession=s=>({status:s.status,sharing:s.sharing===true,identity:{email:s.identity?.email||"",name:s.identity?.name||""}});
 async function exclusive(fn){if(busy)throw Error("Er loopt al een ChatGPT-actie.");busy=true;try{return await fn()}finally{busy=false}}
 async function requireSharing(){const s=await client.getSession();if(s.status!=="connected"||s.sharing!==true)throw Error("Verbind je ChatGPT-abonnement eerst.");return s}
 return Object.freeze({
  async status(){return safeSession(await client.getSession())},
  connect(){return exclusive(async()=>safeSession(await client.signIn()))},
  reconsent(){return exclusive(async()=>safeSession(await client.signIn({reconsent:true})))},
  cancel(){client.cancelSignIn()},
  disconnect(){return exclusive(async()=>{await client.disconnect();return safeSession(await client.getSession())})},
  models(){return exclusive(async()=>{await requireSharing();return (await client.listModels()).map(m=>({slug:m.slug,displayName:m.displayName}))})},
  ask(model,prompt){return exclusive(async()=>{
   if(typeof model!=="string"||model.length>160||typeof prompt!=="string"||!prompt.trim()||prompt.length>100000)throw Error("Ongeldige of te grote coachvraag.");
   await requireSharing();
   const models=await client.listModels();
   if(!models.some(m=>m.slug===model))throw Error("Dit model is niet beschikbaar binnen je ChatGPT-account.");
   const result=await client.streamResponse({model,input:[{role:"user",content:prompt}],signal:AbortSignal.timeout(120000)});
   if(typeof result.text!=="string"||!result.text.trim()||result.text.length>12000)throw Error("Het AI-antwoord is leeg of te groot.");
   return result.text;
  })}
 });
}
