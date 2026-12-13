import {emptyCoachProfile, readThreads, validateCoachProfile, workspace} from "./coach-chat.mjs";

const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
export const coachScopes={profile:"Sportprofiel",threads:"Gesprekken"};
const invalid=()=>{throw Error("Ongeldige coachgegevens.")};

// Dedicated stores use separate receipt histories and independent opt-in.
// No local drafts, selected thread, model, sharing consent or credentials.
export function coachDomain(scope){
 if(!Object.hasOwn(coachScopes,scope))invalid();
 const profile=scope==="profile";
 const empty=()=>profile?{profile:emptyCoachProfile()}:{threads:[]};
 function validate(x){
  if(!x||Object.keys(x).length!==1||!Object.hasOwn(x,scope))invalid();
  const data=profile?{profile:validateCoachProfile(x.profile)}:{threads:readThreads(x.threads)};
  if(!profile&&data.threads.some(t=>!t.turns.length))invalid();
  if(new TextEncoder().encode(JSON.stringify(data)).length>4*1024*1024)invalid();
  return data;
 }
 function project(state){
  const space=workspace(state.coachChat);
  return validate(profile?{profile:space.profile}:{threads:space.threads.filter(t=>t.turns.length)});
 }
 function merge(base,left,right,choice){
  const conflicts=[];
  function choose(key,original,a,b){
   if(same(a,b)||same(b,original))return a;
   if(same(a,original))return b;
   const side=Array.isArray(choice)?choice[conflicts.length]:choice;
   conflicts.push({key,local:a,remote:b});
   return side==="server"?b:a;
  }
  if(profile){
   const value=choose("profile",base.profile,left.profile,right.profile);
   return {payload:validate({profile:value}),conflicts};
  }
  const [before,a,b]=[base,left,right].map(v=>new Map(v.threads.map(t=>[t.id,t])));
  // Start with the server order so two offline additions converge.
  const keys=new Set([...b.keys(),...a.keys()]);
  const threads=Array.from(keys,k=>choose("thread-"+k,before.get(k),a.get(k),b.get(k))).filter(Boolean);
  return {payload:validate({threads}),conflicts};
 }
 return {path:"/api/sync/"+scope,empty,project,validate,merge};
}

export function applyCoachUpdate(state,scope,data){
 const chat=workspace(state.coachChat);
 const payload=coachDomain(scope).validate(data);
 if(scope==="profile")return {...state,coachChat:{...chat,...payload}};
 const threads=payload.threads;
 const ids=new Set(threads.map(t=>t.id));
 for(const local of chat.threads){
  if(!local.turns.length&&!ids.has(local.id))threads.push(local);
  // A deletion on another device must never remove an unsent local draft.
  else if(!ids.has(local.id)&&chat.drafts.some(d=>d.id===local.id)){
   threads.push({id:local.id,title:"Bewaard concept",archived:false,turns:[]});
  }
 }
 const selected=threads.some(t=>t.id===chat.selected)?chat.selected:threads.find(t=>!t.archived)?.id??null;
 return {...state,coachChat:{...chat,threads,selected}};
}
