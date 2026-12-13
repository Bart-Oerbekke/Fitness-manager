import {parseBackup} from "./storage.mjs";
export const MAX_IMPORT_BYTES=32*1024*1024;
export function backupSummary(state){
 const dates=state.history.map(h=>h.date).sort();
 return {workouts:state.workouts.length,programs:state.programs.length,events:state.events.length,history:state.history.length,recovery:state.recovery.length,custom:state.custom.length,chat:state.coachChat?.threads?.reduce((n,t)=>n+t.turns.length,0)??state.coachChat?.turns?.length??0,active:!!state.active,latest:dates.at(-1)||""};
}
// Each candidate uses the existing strict validator, never auto merged/restored.
export function readImportCandidates(raw){
 if(typeof raw!=="string"||new TextEncoder().encode(raw).length>MAX_IMPORT_BYTES)throw Error("Herstelbestand groter dan 32 MB");
 let x;try{x=JSON.parse(raw)}catch{throw Error("Geen geldig JSON-bestand")}
 if(x?.kind!=="fitness-manager-recovery")return {recovery:false,candidates:[{key:"backup",label:"Back-up",state:parseBackup(raw)}],rejected:[]};
 if(!x||typeof x!=="object"||Array.isArray(x)||Object.keys(x).sort().join(",")!=="current,kind,legacyRaw,reason,stored")throw Error("Onbekend herstelbestand");
 const candidates=[],rejected=[];
 for(const [key,label,value] of [["current","Huidige werkgegevens",x.current],["stored","Laatst aangetroffen databasekopie",x.stored],["legacy","Oude lokale opslag",x.legacyRaw]]){
  if(value==null)continue;
  try{const state=parseBackup(key==="legacy"?value:JSON.stringify(value));candidates.push({key,label,state})}catch{rejected.push(label)}
 }
 if(!candidates.length)throw Error("Geen geldige kopie in dit herstelbestand. Bewaar het originele bestand.");
 return {recovery:true,candidates,rejected};
}
export function createVisibleTicker(tick,{start=setInterval,stop=clearInterval}={}){
 let timer=null;
 return {
  sync(active){if(active){tick();if(timer===null)timer=start(tick,1000)}else if(timer!==null){stop(timer);timer=null}},
  get running(){return timer!==null}
 };
}
export function createUpdateGate({now=Date.now,interval=300000}={}){
 let last=null;
 return {allow(manual=false){const time=now();if(!manual&&last!==null&&time>=last&&time-last<interval)return false;last=time;return true}};
}
