import {emptyState} from "./storage.mjs";
import {equal, reconcile, trainingOnly, validateTraining} from "./sync-data.mjs";

const paused = "Wacht op afronden of opslaan";
const unavailable = "Privéserver onbereikbaar · wijzigingen blijven lokaal";
const token = value => typeof value === "string" && /^[a-zA-Z0-9_-]{16,128}$/.test(value);
function stop(message) { throw Object.assign(Error(message), {display:true}); }

const training={path:"/api/sync",empty:emptyState,project:trainingOnly,merge:reconcile,validate:validateTraining};
export async function exchange(meta,write=false,previous=false,domain=training) {
  const headers = {"X-FM-Request":"sync-v1"};
  if(meta?.pending) headers["X-FM-Mutation"]=meta.pending.mutationId;
  else if(meta?.base) headers["X-FM-Head"]=meta.instance+"."+meta.base.mutationId;
  const options = {headers,credentials:"same-origin",redirect:"error",cache:"no-store",signal:AbortSignal.timeout(20000)};
  if(write){
    headers["Content-Type"]="application/json";
    options.method="POST";
    options.body=JSON.stringify({...meta.pending,instance:meta.instance});
  }
  const response=await fetch(domain.path+(previous?"/previous":""),options);
  if(response.status===409) stop("Andere wijziging ontvangen · opnieuw vergelijken");
  if(response.status===403) stop("Controleer je Tailscale-account");
  if([413,422].includes(response.status)) stop("Controleer de lokale gegevens en exporteer een back-up");
  if(!response.ok) stop(unavailable);
  const data=await response.json();
  if(!write && !previous && meta?.base && !meta.pending && data?.instance===meta.instance &&
     data.unchanged===meta.base.mutationId && data.revision===meta.base.revision){
    return {head:meta.base,instance:meta.instance};
  }
  if(!token(data.instance) || !Object.hasOwn(data,"head")) stop("Ongeldig antwoord van privéserver");
  if(data.head!==null){
    const head=data.head;
    if(!Number.isSafeInteger(head.revision)||head.revision<1||!token(head.mutationId)) stop("Ongeldige revisie");
    head.payload=domain.validate(head.payload);
  }
  return data;
}

// Only the last unsent cumulative state needs to be queued. Once sent, the exact
// envelope stays durable until its receipt is observed, even across a reload.
export function createSyncClient({read,commit,review,status,domain=training,request=(meta,write)=>exchange(meta,write,false,domain)}) {
  let running=false;
  async function run(manual=false){
    const start=read();
    if(running || (!start.meta && !manual)) return;
    if(!start.ready) return status(paused);
    running=true;
    const valid=()=>read().ready && read().revision===start.revision;
    try {
      const current=start.meta;
      let local;
      try{ local=domain.project(start.state); }
      catch{ stop("Lokale gegevens vereisen controle · exporteer een back-up"); }
      if(manual)status("Gegevens vergelijken…");
      const {head,instance,accepted}=await request(current);
      if(!valid())return status(paused);
      let base=current?.base??null;
      if(current && (instance!==current.instance || (head?.revision??0)<(base?.revision??0) ||
          (base && head?.revision===base.revision && head.mutationId!==base.mutationId))){
        stop("Serverkopie gewijzigd · controleer vóór opnieuw koppelen");
      }
      const pending=current?.pending;
      if(pending && accepted!=null){
        if(accepted!==pending.expectedRevision+1 || !head || accepted>head.revision)stop("Onverwachte ontvangstbevestiging");
        base={revision:accepted,mutationId:pending.mutationId,payload:pending.payload};
      }
      const remote=head?.payload??domain.empty();
      const compare=choice=>domain.merge(base?.payload??domain.empty(),local,remote,choice);
      if(current && !pending && current.base && head && current.base.mutationId===head.mutationId && equal(local,remote)){
        status("Gesynchroniseerd · revisie "+head.revision);
        return;
      }
      const result=compare();
      if(!current || result.conflicts.length){
        if(!manual)return status("Conflict · bekijk beide versies in Instellingen",true);
        const choice=await review({local,remote,head,result,initial:!current});
        if(!choice || !valid())return status(current?"Synchronisatie wacht op vergelijking":"Alleen op dit apparaat",!!current);
        const entire=result.conflicts[0]?.key==="all";
        const selected=Array.isArray(choice)?choice[0]:choice;
        const reviewed=entire
          ? {payload:selected==="server"?remote:local,conflicts:result.conflicts}
          : compare(choice);
        if(Array.isArray(choice) && (reviewed.conflicts.length!==choice.length ||
           reviewed.conflicts.some((row,i)=>row.key!==result.conflicts[i]?.key))) {
          stop("Deze combinatie verbreekt koppelingen · kies een andere combinatie");
        }
        const payload=reviewed.payload;
        await commit(start.revision,{instance,base:head,pending:null},payload,current?"conflict":"initial");
        status("Koppeling gecontroleerd · synchroniseren…");
        return true;
      }
      if(!equal(result.payload,local)){
        await commit(start.revision,{instance,base:head,pending:null},result.payload);
        status("Wijzigingen ontvangen");
        return true;
      }
      // Even if the user reverted an edit, its POST may still be in flight.
      // Settle that exact envelope before publishing the revert.
      const retry=pending && !accepted && pending.expectedRevision===(head?.revision??0);
      if(!retry && head && equal(remote,local)){
        if(current.pending || current.base?.mutationId!==head.mutationId){
          await commit(start.revision,{instance,base:head,pending:null},local);
        }
        status("Gesynchroniseerd · revisie "+head.revision);
        return;
      }
      // A delayed response must not acknowledge edits made while awaiting the server.
      const expectedRevision=head?.revision??0;
      const envelope=retry?pending:{expectedRevision,mutationId:crypto.randomUUID(),payload:local};
      const meta={instance,base:head,pending:envelope};
      const revision=retry?start.revision:await commit(start.revision,meta,local);
      if(!read().ready || read().revision!==revision)return status(paused);
      const response=await request(meta,true);
      if(!read().ready || read().revision!==revision)return status(paused);
      const saved=response.head;
      if(response.instance!==instance || saved?.mutationId!==envelope.mutationId ||
         saved.revision!==expectedRevision+1 || !equal(saved.payload,envelope.payload))stop("Opslagcontrole mislukt · lokale kopie bewaard");
      await commit(revision,{instance,base:saved,pending:null},local);
      if(!equal(local,saved.payload))return true;
      status("Gesynchroniseerd · revisie "+saved.revision);
    } catch(error) {
      status(error.display?error.message:error.code==="CONFLICT"?"Ander venster gewijzigd · herlaad na opslaan":unavailable);
    } finally { running=false; }
  }
  return {run,get busy(){return running}};
}
