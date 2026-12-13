import {coachViews} from "./coach-view.mjs";
import {coachDomain,coachScopes,applyCoachUpdate} from "./coach-sync.mjs";
import {weekSeries,programResults} from "./analysis.mjs";
import {createSyncClient,exchange} from "./sync-client.mjs";
import {equal,trainingOnly} from "./sync-data.mjs";
let draggedEvent=null;
import {duplicateRound,insertSessionSet,nextTrainingSet,footballCoachPrompt,parseFootballCoachReply,footballCoachWeek,footballCoachExercises,validDate,visibleEvents,programStatus,programStats,reconcileProgram,removeProgram,workoutDeletion,removeWorkout,deleteHistory,validateHistoryDraft,historyBlock,setTarget,validSetTargets,circuitMembers,duplicateBlock,muscleStats,liveRecords,todaySummary,unlinkPair,validSupersets,sessionExercise,canChangeExercise,changeSessionExercise,skipSessionExercise,moveSessionExercise,pairedPartner,restAfterSet,setLabel,validRpe,validRecovery,sportLoad,exerciseMetrics,calendarDisplayItems,removeSessionSet,weekSummary,moveItem,addExtraSet,extendRest,nextInput,copyWeekValues,orderedLibrary,monthShift,monthCells,calendarItems,dateAdd,weekday,repRange,validReps,validKg,copyField,confirmSet,occurrences,snapshot,priorSessions,weeklyMinutes,filterLibrary} from './core.mjs';
import {library} from './library.mjs';
import {createPrivateCoach} from './private-coach.mjs';
import {isKeyboardOpen,motionDuration,feedback,activeSetSummary,revealFocusedField} from './iphone-ux.mjs';
import {prepareCoachPlan,workspace,activeThread,activeDraft,referencedAdvice,newThread,appendReply,validateCoachProfile,coachChatPrompt,parseCoachChatReply,buildCoachWorkout,coachExerciseLabel} from './coach-chat.mjs';
import {getExerciseDetail,exerciseDetails} from './exercise-details.mjs';
import {LEGACY_KEY,emptyState,openLocalStore,createSaveQueue} from './storage.mjs';
import {readImportCandidates,backupSummary,MAX_IMPORT_BYTES,createVisibleTicker,createUpdateGate} from './foundation.mjs';
const $=id=>document.getElementById(id), h=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c])), id=()=>crypto.randomUUID(), dateToday=()=>{let d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-")}, fmt=d=>new Date(d+"T12:00:00").toLocaleDateString("nl-NL",{day:"numeric",month:"short",year:"numeric"}), monday=d=>dateAdd(d,-((weekday(d)+6)%7)), copy=x=>structuredClone(x);
const types={fitness:"Fitness",football:"Voetbaltraining",match:"Voetbalwedstrijd",other:"Overige sport"};
let db=emptyState(),loadError=false,storageError=null,legacyRaw=null,store=null,queue=null,booted=false;
const foregroundTicker=createVisibleTicker(tick),updateGate=createUpdateGate();
function syncTicker(){foregroundTicker.sync(page==="training"&&!!db.active&&!storageError&&!queue?.status.failure&&document.visibilityState==="visible")}
function storageStatus(){
  const el=$("storage-status");if(!el)return;
  const pending=queue?.status.pending||0,offline=navigator.onLine===false,failed=storageError||queue?.status.failure;
  el.hidden=!failed&&!pending&&!offline&&booted;
  el.classList.toggle("storage-blocked",!!failed);
  if(failed){
    foregroundTicker.sync(false);
    if(el.dataset.error!==String(failed.message||"")){el.dataset.error=String(failed.message||"");el.innerHTML='<div class="storage-failure" role="alert"><strong>Opslag gepauzeerd</strong><p>'+h(failed.message||"Opslag niet beschikbaar")+'</p><p>Exporteer je gegevens voordat je herlaadt. Er wordt niets automatisch overschreven.</p>'+b("Herstelbestand exporteren","storage-export","outline full")+b("Herlaad app","storage-reload","quiet full")+'</div>';}
    for(const name of ["app","nav","dialog","accessory"])$(name).inert=true;
    if($("dialog").open)$("dialog").close();
  }else{
    delete el.dataset.error;
    const message=!booted?"Lokale gegevens laden…":pending?"Lokaal opslaan…":"Offline · opslag op dit apparaat";
    if(el.textContent!==message)el.textContent=message;
  }
  const info=$("storage-detail"),status=failed?"Opslagfout":pending?"Bezig met opslaan":booted?"Opgeslagen op dit apparaat":"Laden…";if(info&&info.textContent!==status)info.textContent=status;
}
function downloadJSON(value,name){
  const blob=new Blob([JSON.stringify(value)],{type:"application/json"}),url=URL.createObjectURL(blob),a=document.createElement("a");
  a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function exportRecovery(){
  const failure=storageError||queue?.status.failure;
  downloadJSON({kind:"fitness-manager-recovery",current:booted?db:null,legacyRaw,stored:failure?.recovery?.payload??null,reason:failure?.message??""},"fitness-manager-herstel-"+dateToday()+".json");
}
async function initStorage(){
  storageStatus();
  try{
    legacyRaw=localStorage.getItem(LEGACY_KEY);
    store=await openLocalStore({legacyRaw});db=store.state;queue=createSaveQueue(store,storageStatus);booted=true;
    render();storageStatus();startSync();
  }catch(e){storageError=e;loadError=true;$("app").innerHTML='<p class="empty">Lokale gegevens kunnen niet veilig worden geopend.</p>';storageStatus()}
}

let prNotice="",prUntil=0,restoreBusy=false;
let favoriteOnly=false,sessionReplace=-1,progressMonths=3,progressMetric="weight",progressVariant="",progressStart=monday(dateToday());
let calendarMode="month";try{if(localStorage.getItem("fm-calendar-mode")==="week")calendarMode="week"}catch{}
let programWeek=1,programWeekId=null;
let detailExerciseId=null,libraryScroll=0,libraryFocusId=null,libraryFiltersOpen=false,settingsDetailsOpen=false,programBack="schemas";
const viewPositions=new Map();
function viewKey(p){
 const key=p==="progressDetail"?progressTopic:p==="schemas"?schemaTab:p==="programView"?opened:p==="preview"?(opened?.eventId||opened?.workoutId):p==="training"?db.active?.id:p==="builder"?draft?.id:p==="exerciseDetail"?detailExerciseId:p==="exerciseProgress"?selectedExercise:p==="historyDetail"?detailId:p==="libraryView"?(libraryReturn||"browse"):"";
 return p+":"+String(key??"");
}
function rememberView(){
 const root=$("app"),key=root.dataset.viewKey;if(!key)return;
 const visible=root.querySelector(".workout-page:not([hidden])");
 viewPositions.set(key,{y:window.scrollY,workoutPage:visible?Number(visible.dataset.workoutPage):null});
 if(viewPositions.size>100)viewPositions.delete(viewPositions.keys().next().value);
}
let schemaTab="programs",workoutSearch="",historyDraft=null,historyReplace=-1,historyOrigin="history";
let previewBack="schemas",previewProgram=null,trainingBack="today",historyBack="history",progressBack="progress";
let page="today",selected=dateToday(),week=monday(selected),draft=null,programDraft=null,opened=null,activeCell=null,expanded=new Set(),libraryReturn=false,filters={q:"",m:"",e:""},editSession=null,detailId=null,selectedExercise=null;
function save(){if(!queue||storageError||queue.status.failure)return false;queue.enqueue(db);if(store.sync){syncStatus("Lokaal opslaan · synchronisatie volgt")}scheduleSync();return true}
let navigationAnimation=null;
function go(p,restore=false,direction=restore?"back":"forward"){
 const root=$("app"),previous=root.dataset.viewKey;rememberView();page=p;activeCell=null;
 const position=restore?viewPositions.get(viewKey(p)):null;
 if(position?.workoutPage!=null&&["preview","training","builder"].includes(p))workoutPage=position.workoutPage;
 navigationAnimation?.cancel();navigationAnimation=null;render();window.scrollTo(0,position?.y||0);
 root.dataset.navDirection="none";
 if(previous&&previous!==root.dataset.viewKey&&document.activeElement===document.body)root.querySelector("h1")?.focus({preventScroll:true});
 if(previous&&previous!==root.dataset.viewKey&&!matchMedia("(prefers-reduced-motion: reduce)").matches&&typeof root.animate==="function"){
   // Opacity only: no transform on the app root, which would move fixed docks.
   root.dataset.navDirection=direction;
   navigationAnimation=root.animate([{opacity:direction==="back"?.94:.87},{opacity:1}],{duration:motionDuration(direction),easing:"cubic-bezier(.22,.75,.22,1)"});
 }
}
function b(label,action,classes="",data=""){return '<button type="button" class="'+classes+'" data-action="'+action+'" '+data+'>'+label+'</button>'}
function header(title,back,actions=""){return '<header class="screen-header '+(back?"sub-header":"root-header")+'">'+(back?b(uiIcon("back"),"back","icon-btn",'aria-label="Terug" data-page="'+back+'"'):"")+'<h1 tabindex="-1">'+h(title)+'</h1>'+actions+'</header>'}
function weekNumber(d){const th=new Date(dateAdd(d,3)+"T12:00:00Z"),first=new Date(Date.UTC(th.getUTCFullYear(),0,1,12));return Math.ceil(((th-first)/86400000+1)/7)}
function weekRange(d){return dateLabel(d,{day:"numeric",month:"short"})+" – "+dateLabel(dateAdd(d,6),{day:"numeric",month:"short",year:"numeric"})}
function periodBar(action,title,subtitle="",prev=true,next=true){return '<div class="cal-period period-bar" role="group" aria-label="Periode kiezen">'+b(uiIcon("back"),action,"icon-btn cal-arrow",'data-n="-1" aria-label="Vorige periode" '+(prev?"":"disabled"))+'<div class="period-label" aria-live="polite" aria-atomic="true"><strong>'+h(title)+'</strong>'+(subtitle?'<small>'+h(subtitle)+'</small>':"")+'</div>'+b(uiIcon("chevron"),action,"icon-btn cal-arrow",'data-n="1" aria-label="Volgende periode" '+(next?"":"disabled"))+'</div>'}
function menuAction(icon,label,action,attr="",danger=false){return b(uiIcon(icon)+'<span>'+h(label)+'</span>',action,"menu-action"+(danger?" danger":""),attr)}
function restorePeriodFocus(action,n){const target=document.querySelector('[data-action="'+action+'"][data-n="'+n+'"]');if(target&&!target.disabled)target.focus({preventScroll:true});else target?.parentElement?.querySelector("button:not(:disabled)")?.focus({preventScroll:true})}
function card(title,body){return '<section class="card"><div class="head">'+h(title)+'</div><div class="inside">'+body+'</div></section>'}
function field(label,name,value,type="text",extra=""){const unit=name==="minutes"?"min":name==="weeks"?"weken":/^rest\d+$/.test(name)?"sec":/^kg\d+$|^warmkg\d+$|^stkg\d+_\d+$|^k\d+_\d+$/.test(name)?"kg":/^sets\d+$/.test(name)?"sets":"";const clean=label.replace(/ \(minuten\)| \(seconden\)| in weken/g,"");const mode=type==="number"?(extra.includes("step=any")?"decimal":"numeric"):"";return '<div class="form-field"><label for="'+h(name)+'">'+h(clean)+'</label><div class="form-control"><input id="'+h(name)+'" name="'+h(name)+'" type="'+h(type)+'" value="'+h(value)+'" '+(mode?'inputmode="'+mode+'" ':'')+(unit?'aria-describedby="'+h(name)+'-unit" ':'')+extra+'>'+(unit?'<span class="form-unit" id="'+h(name)+'-unit">'+unit+'</span>':'')+'</div></div>'}
function selectField(label,name,opts){return '<div class="form-field"><label for="'+h(name)+'">'+h(label)+'</label><div class="form-control"><select id="'+h(name)+'" name="'+h(name)+'">'+opts+'</select></div></div>'}
function fieldPair(a,b){return '<div class="form-pair">'+a+b+'</div>'}
function weekdayPicker(){return '<fieldset class="weekday-picker"><legend>Herhalen op</legend><div class="weekday-options">'+[[1,"Ma","Maandag"],[2,"Di","Dinsdag"],[3,"Wo","Woensdag"],[4,"Do","Donderdag"],[5,"Vr","Vrijdag"],[6,"Za","Zaterdag"],[0,"Zo","Zondag"]].map(([i,short,long])=>'<label class="weekday-option"><input type="checkbox" name="days" value="'+i+'" aria-label="'+long+'"><span>'+short+'</span></label>').join("")+'</div></fieldset>'}
function options(values,current,all=""){return (all?'<option value="">'+h(all)+'</option>':"")+values.map(v=>'<option value="'+h(v)+'" '+(v===current?"selected":"")+'>'+h(v)+'</option>').join("")}
function allLibrary(){return [...library,...db.custom]}
function workout(wid){return db.workouts.find(w=>w.id===wid)}
function event(eid){return db.events.find(e=>e.id===eid)}
function program(pid){return db.programs.find(p=>p.id===pid)}
function eventTemplate(e){const w=workout(e.workoutId),p=program(e.programId);if(!w)return null;const overrides=p?.overrides?.[w.id]?.[e.week]||{};return {...w,exercises:w.exercises.map(x=>({...x,...overrides[x.id],...e.overrides?.[x.id]}))}}
// Local inline line icons: no requests, fonts or dependencies.
function uiIcon(name){const paths={clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l-3 3"/>',sparkles:'<path d="m10 3 2.5 6.5L19 12l-6.5 2.5L10 21l-2.5-6.5L1 12l6.5-2.5L10 3zM19 3v4m-2-2h4"/>',coach:'<path d="M20 11.5a8 8 0 0 1-8 8c-1.5 0-3-.4-4.2-1.1L3 20l1.5-4.5A8 8 0 1 1 20 11.5z"/>',dumbbell:'<path d="M8 12h8M3 9v6m18-6v6"/><rect x="5" y="6" width="3" height="12" rx="1"/><rect x="16" y="6" width="3" height="12" rx="1"/>',filter:'<path d="M4 7h16M7 12h10m-7 5h4"/><circle cx="8" cy="7" r="1.5" fill="currentColor"/><circle cx="15" cy="12" r="1.5" fill="currentColor"/>',today:'<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z"/>',agenda:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18M8 14h2m4 0h2m-8 4h2m4 0h2"/>',schemas:'<rect x="5" y="4" width="14" height="17" rx="2"/><rect x="9" y="2" width="6" height="4" rx="1"/><path d="M9 11h6m-6 4h6m-6 3h4"/>',progress:'<path d="m3 17 6-6 4 4 8-9m-6 0h6v6"/>',settings:'<path d="M10 3h4l.6 2.6 1.6.9 2.6-.8 2 3.5-2 1.8v2l2 1.8-2 3.5-2.6-.8-1.6.9L14 21h-4l-.6-2.6-1.6-.9-2.6.8-2-3.5 2-1.8v-2l-2-1.8 2-3.5 2.6.8 1.6-.9z"/><circle cx="12" cy="12" r="3"/>',library:'<path d="M4 4h4v16H4zM11 4h4v16h-4zM18 5l3-1 4 15-3 1z" transform="translate(0 0) scale(.9)"/>',chevron:'<path d="m9 18 6-6-6-6"/>',play:'<circle cx="12" cy="12" r="9"/><path d="m10 8 6 4-6 4z"/>',back:'<path d="m15 18-6-6 6-6"/>',more:'<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>',close:'<path d="m6 6 12 12M18 6 6 18"/>',minus:'<path d="M5 12h14"/>',edit:'<path d="m15 5 4 4M4 20l4-1 12-12-4-4L4 15z"/>',copy:'<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V4H4v12h4"/>',archive:'<rect x="3" y="3" width="18" height="5" rx="1"/><path d="M5 8v12h14V8m-10 4h6"/>',trash:'<path d="M3 6h18M8 6V3h8v3M5 6l1 15h12l1-15M10 10v7m4-7v7"/>',history:'<path d="M3 12a9 9 0 1 0 3-7M3 4v8h8m1-5v5l4 2"/>',check:'<path d="m5 12 4 4L19 6"/>',info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v6m0-10v.2"/>',up:'<path d="m6 14 6-6 6 6"/>',down:'<path d="m6 10 6 6 6-6"/>',restore:'<path d="M4 4v6h6M4 10a8 8 0 1 1 2 8"/>',download:'<path d="M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5"/>',upload:'<path d="M12 16V4m-5 5 5-5 5 5M4 16v5h16v-5"/>',plus:'<path d="M12 5v14M5 12h14"/>',fitness:'<path d="m6 6 12 12M4 9l5-5M2 7l5-5m8 18 5-5m-3 7 5-5"/>',football:'<circle cx="12" cy="12" r="9"/><path d="m12 7 5 4-2 5H9l-2-5zM12 3v4m9 5-4-1m0 8-2-3m-8 3 2-3m-6-4 4-1"/>',match:'<path d="M8 21h8m-4-5v5M7 4h10v5a5 5 0 0 1-10 0zm0 1H3v3a4 4 0 0 0 4 4m10-7h4v3a4 4 0 0 1-4 4"/>',other:'<path d="M3 12h4l3-7 4 14 3-7h4"/>'};return '<svg class="ui-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">'+(paths[name]||paths.other)+'</svg>'}
function render(){rememberChatPosition();const root=$("app"),sameView=root.dataset.view===page,previousScroll=window.scrollY,accessory=$("accessory"),moreOpen=sameView&&root.querySelector(".reference-more")?.open;if(root.contains(accessory)){accessory.hidden=true;document.body.append(accessory)}activeCell=null;const views={coach:coachView,exerciseDetail,historyEditor,today,agenda,schemas,programView,builder,libraryView,preview,training,history,historyDetail,progress,progressDetail,exerciseProgress,settings};$("app").dataset.view=page;$("app").innerHTML=(loadError?'<p class="notice">Opslagfout: alleen bekijken; exporteer bestaande gegevens voordat je opslag wist.</p>':'')+views[page]();if(moreOpen&&root.querySelector(".reference-more"))root.querySelector(".reference-more").open=true;const nav=[["today","Vandaag"],["agenda","Planning"],["schemas","Training"],["progress","Progressie"],["coach","Coach"]],activeTab=page==="settings"?settingsBack:page==="coach"?"coach":page==="programView"||page==="libraryView"||page==="exerciseDetail"?"schemas":page==="history"||page==="progressDetail"?"progress":page==="historyDetail"?(historyBack==="today"||historyBack==="agenda"?historyBack:historyBack==="programView"?"schemas":historyBack==="exerciseProgress"&&["libraryView","exerciseDetail"].includes(progressBack)?"schemas":"progress"):page==="exerciseProgress"?(["libraryView","exerciseDetail"].includes(progressBack)?"schemas":"progress"):page;$("nav").className=["coach","today","agenda","schemas","programView","libraryView","exerciseDetail","history","historyDetail","progress","progressDetail","exerciseProgress","settings"].includes(page)&&!libraryReturn?"navvisible":"workspace-nav";if($("nav").dataset.tab!==activeTab){$("nav").dataset.tab=activeTab;$("nav").innerHTML=nav.map(([p,n])=>b(uiIcon(p==="schemas"?"dumbbell":p)+'<span>'+n+'</span>',p==="coach"?"coach-open":"nav",activeTab===p?"active":"",'data-page="'+p+'" '+(activeTab===p?'aria-current="page"':""))).join("")}root.dataset.viewKey=viewKey(page);if(page==="coach")mountChat();updateAccessory();syncTicker();if(sameView&&Math.abs(window.scrollY-previousScroll)>1)window.scrollTo(0,previousScroll)}
function calendarStats(){const s=weekSummary(visibleEvents(db,dateToday()),db.history,db.workouts,week),n=Object.values(s).reduce((a,x)=>a+x.actualMinutes,0),p=Object.values(s).reduce((a,x)=>a+x.plannedMinutes,0),u=Object.values(s).reduce((a,x)=>a+x.unknownDuration,0);return '<section class="week-stats"><div class="row between"><strong>Weekoverzicht</strong><small>'+h(dateLabel(week,{day:"numeric",month:"short"}))+" – "+h(dateLabel(dateAdd(week,6),{day:"numeric",month:"short"}))+'</small></div><div class="week-stats-grid">'+Object.entries(types).map(([k,label])=>{const t=s[k]||{planned:0,completed:0};return '<div class="'+k+'"><i></i><small>'+h(k==="football"?"Training":k==="match"?"Wedstrijd":k==="other"?"Overig":label)+'</small><strong>'+(t.planned+t.completed)+'</strong></div>'}).join("")+'</div><div class="row between"><small>Gedaan · '+n+' min</small><small>Nog gepland · '+p+' min'+(u?" + "+u+" zonder duur":"")+'</small></div></section>'}
function calendarList(d){return calendarDisplayItems(visibleEvents(db,dateToday()),db.history,db.workouts,d,db.active)}
function dateLabel(d,options){return new Date(d+"T12:00:00").toLocaleDateString("nl-NL",options)}
const desktopWidth=matchMedia("(min-width: 1000px)");
function movable(e){
 return e && db.active?.eventId!==e.id && !db.history.some(h=>h.eventId===e.id);
}
function dragAttributes(item){
 if(item.done||item.active||page!=="agenda")return "";
 return ' data-plan="'+h(item.id)+'" draggable="'+desktopWidth.matches+'"';
}
function noteCalendarChange(e,to){
 const date=dateToday();
 db.changes=[...(db.changes||[]).filter(x=>x.date>=dateAdd(date,-28)),{id:id(),date,from:e.date,to,type:e.type}];
}
function movePlan(e,date){
 if(!movable(e)||!validDate(date))return;
 if(date!==e.date && e.type==="fitness"&&!confirm("Training verplaatsen van "+fmt(e.date)+" naar "+fmt(date)+"?"))return;
 if(e.date!==date)noteCalendarChange(e,date);
 e.date=date;
 if(page==="agenda"){selected=date;week=monday(date)}
 return true;
}
function clearDrop(){
 document.querySelector(".drop-day")?.classList.remove("drop-day");
}
function dropTarget(ev){
 if(page!=="agenda"||!draggedEvent||syncSaving||storageError||queue.status.failure)return;
 const day=ev.target.closest("[data-drop-date]");
 if(day && day.dataset.dropDate!==draggedEvent.date){
  ev.preventDefault();
  return day;
 }
}
document.addEventListener("dragstart",ev=>{
 const plan=ev.target.closest("[data-plan]");
 if(!desktopWidth.matches||!plan||page!=="agenda")return;
 const e=event(plan.dataset.plan);
 if(!movable(e)){ev.preventDefault();return}
 draggedEvent=e;
 ev.dataTransfer.setData("text/plain",e.id);
 ev.dataTransfer.effectAllowed="move";
});
document.addEventListener("dragover",ev=>{
 const day=dropTarget(ev);
 if(!day?.classList.contains("drop-day"))clearDrop();
 day?.classList.add("drop-day");
});
document.addEventListener("dragend",()=>{draggedEvent=null;clearDrop()});
document.addEventListener("drop",ev=>{
 const day=dropTarget(ev),e=draggedEvent;
 clearDrop();
 draggedEvent=null;
 if(day&&event(e.id)===e&&movePlan(e,day.dataset.dropDate)){
  save();render();
  document.querySelector('[data-action="cal-select"][data-date="'+e.date+'"]')?.focus();
 }
});
function duplicatePlan(e){
 if(!movable(e))return;
 showDialog("Activiteit dupliceren",fieldPair(field("Datum","date",dateAdd(e.date,7),"date","required"),field("Tijd","time",e.time||"","time"))+
  '<p class="form-hint">De kopie is een losse activiteit.</p>',form=>{
   const date=form.get("date");
   if(!validDate(date))return;
   const clone=copy(e);
   if(e.programId)clone.overrides={...program(e.programId)?.overrides?.[e.workoutId]?.[e.week],...clone.overrides};
   delete clone.programId;delete clone.week;delete clone.series;
   db.events.push({...clone,id:id(),date,time:form.get("time")});
   selected=date;week=monday(date);save();render();
  });
}
function programOverview(p,events){
 if(!desktopWidth.matches)return "";
 const buttons=Array.from({length:programMaxWeek(p,events)},(_,i)=>{
  const rows=events.filter(e=>e.week===i+1);
  const completed=rows.filter(e=>db.history.some(x=>x.eventId===e.id)).length;
  return b('<strong>Week '+(i+1)+'</strong><small>'+h(fmt(dateAdd(p.start,7*i)))+'</small><span>'+completed+' / '+rows.length+' gedaan</span>',
   "program-week-select","plan-week",'data-n="'+(i+1)+'" aria-pressed="'+(programWeek===i+1)+'"');
 });
 return '<div class="desktop-only plan-weeks" role="group" aria-label="Alle programmaweken">'+buttons.join("")+'</div>';
}
function upcomingActivities(date,events){
 const upcoming=events.filter(e=>e.date>date&&movable(e))
  .sort((a,b)=>a.date.localeCompare(b.date)||(a.time||"99:99").localeCompare(b.time||"99:99"))
  .slice(0,desktopWidth.matches?3:1);
 if(!upcoming.length)return "";
 const list=upcoming.map(e=>{
  const day=e.date===dateAdd(date,1)?"Morgen":dateLabel(e.date,{weekday:"short",day:"numeric",month:"short"});
  const name=workout(e.workoutId)?.name||e.name||types[e.type];
  return b('<span>'+h(name)+'</span><small>'+h(day+(e.time?" · "+e.time:""))+'</small>',
   "event-open","upcoming-entry",'data-id="'+h(e.id)+'"');
 }).join("");
 return '<section class="today-tile"><h3>Binnenkort</h3>'+list+
  b("Planning openen","nav","quiet today-link",'data-page="agenda"')+'</section>';
}
let trendMetric="minutes";
function weekChart(){
 const today=dateToday();
 const rows=weekSeries(db,allLibrary(),monday(today),today);
 const metrics={
  minutes:["Sporttijd","min"],load:["Trainingsbelasting","RPE·min"],intensity:["Gemiddelde intensiteit","/10"],
  sets:["Werksets","sets"],volume:["Gewichtsvolume","kg"],sleep:["Slaap","/5"],energy:["Energie","/5"],soreness:["Spierpijn","/5"]
 };
 for(const name of new Set(rows.flatMap(row=>Object.keys(row.muscles)))){
  metrics["muscle-"+name]=[name+" · werksets","sets"];
  for(const row of rows){
   const group=row.muscles[name];
   row["muscle-"+name]=group?group.sets+group.timedSets:0;
  }
 }
 if(!Object.hasOwn(metrics,trendMetric))trendMetric="minutes";
 const measured=["sleep","energy","soreness"].includes(trendMetric);
 const max=measured?5:trendMetric==="intensity"?10:Math.max(1,...rows.map(row=>row[trendMetric]??0));
 const title=row=>dateLabel(row.from,{day:"numeric",month:"short"});
 const options=Object.entries(metrics).map(([key,[label]])=>'<option value="'+h(key)+'" '+(key===trendMetric?"selected":"")+'>'+h(label)+'</option>').join("");
 const sports={fitness:"Fitness",football:"Voetbal",running:"Hardlopen",other:"Overig"};
 const bars=rows.map(row=>{
  const value=row[trendMetric];
  const parts=trendMetric==="minutes"?Object.keys(sports).map(key=>'<span class="bar-'+key+'" style="flex:'+row.sports[key]+'"></span>').join(""):"";
  return '<div><strong>'+amount(value)+'</strong><i aria-hidden="true" style="height:'+(value?Math.max(2,Math.round(value/max*120)):0)+'px">'+parts+'</i><small>'+h(title(row))+'</small></div>';
 }).join("");
 const legend=Object.entries(sports).map(([key,label])=>'<span><i class="bar-'+key+'"></i>'+label+'</span>').join("");
 const help=measured?"Gemiddelde van ingevulde dagen. Meer spierpijn geeft een hogere score.":
  trendMetric==="intensity"||trendMetric==="load"?"Alleen minuten met inspanningsscore. Belasting is duur × RPE. Intensiteit is het tijdgewogen gemiddelde.":
  trendMetric==="volume"?"Werksets met extern gewicht, in kg × herhalingen. Per zijde en dumbbells tellen dubbel.":
  trendMetric==="minutes"?"Voetbal omvat wedstrijden. Hardlopen wordt herkend aan de naam van overige sporten.":"Uitgevoerde werksets inclusief tijdsets, exclusief warming-up.";
 const table=rows.slice().reverse().map(row=>'<tr><th scope="row">'+h(title(row))+'</th>'+
  [row.sports.fitness,row.sports.football,row.sports.running,row.sports.other,row.rated,row.logged,row.sessions,row.completed+" / "+row.planned].map(n=>'<td>'+n+'</td>').join("")+'</tr>').join("");
 return '<section class="volume-panel"><div class="trend-heading"><h2>Acht weken</h2><select aria-label="Meetwaarde per week" id="trend-metric">'+options+'</select></div>'+
  '<p class="form-hint">'+h(metrics[trendMetric][1])+' · tot en met vandaag</p><div class="volume-chart">'+bars+'</div>'+
  (trendMetric==="minutes"?'<div class="sport-key">'+legend+'</div>':"")+
  '<details><summary>Uitleg</summary><p class="form-hint">'+help+' Een streepje betekent dat gegevens ontbreken.</p></details>'+
  '<details><summary>Planning en uitvoering</summary><div tabindex="0" role="region" aria-label="Weekgegevens" class="week-table"><table><thead><tr><th>Vanaf</th><th>Fitness</th><th>Voetbal</th><th>Hardlopen</th><th>Overig</th><th>Met RPE</th><th>Hersteldagen</th><th>Sessies</th><th>Gedaan / gepland</th></tr></thead><tbody>'+table+'</tbody></table></div><p class="form-hint">Sporttijd en RPE-dekking in minuten. Sessies tellen op de uitvoerdatum, geplande afspraken op de plandatum. Hersteldagen zijn dagen met een registratie.</p></details></section>';
}
function outcomes(){
 const results=programResults(db,dateToday());
 if(!results.length)return "";
 return '<section class="volume-panel" aria-label="Programmaresultaten"><p class="form-hint">Geplande sessies tot vandaag. Vergelijk je eerste en laatste trainingsdag per variant.</p>'+
 results.map(row=>'<details><summary>'+h(row.name)+' · '+row.completed+' van '+row.planned+' uitgevoerd</summary>'+
 (row.comparisons.map(item=>b('<span>'+h(item.name)+' · '+h(item.equipment)+(item.each?" per zijde":"")+'</span><strong>'+amount(item.first)+' → '+amount(item.last)+' '+item.unit+'</strong>',"progress-open","outcome-row",'data-id="'+h(item.id)+'"')).join("")||'<p class="form-hint">Nog geen oefening op twee verschillende dagen geregistreerd.</p>')+'</details>').join("")+'</section>';
}

function calendarEntry(item){const name=h(item.name),type=h(types[item.type]||"Sport"),meta=[item.time,!item.reference&&item.minutes?item.minutes+" min":"",item.reference?"Uitgevoerd op "+fmt(item.actualDate):item.done?"Voltooid":item.active?"Bezig":""].filter(Boolean).join(" · ");return '<div class="cal-entry '+h(item.type)+'"'+dragAttributes(item)+'><button type="button" class="cal-entry-main" data-action="'+(item.done?"history-open":item.active?"resume":"event-open")+'" data-id="'+h(item.id)+'"><span class="cal-entry-name">'+name+'</span><span class="cal-entry-meta">'+type+(meta?' · '+h(meta):'')+'</span></button>'+(item.done?'<span class="cal-done" aria-label="Voltooid">'+uiIcon("check")+'</span>':item.active?'<span class="cal-done" aria-label="Bezig">'+uiIcon("chevron")+'</span>':b(item.type==="fitness"?"Verplaats":uiIcon("more"),"event-move","cal-more",'data-id="'+h(item.id)+'" aria-label="'+(item.type==="fitness"?"Verplaats ":"Bewerk ")+name+'"')+(page==="agenda"?b("Dupliceren","event-copy","desktop-only quiet plan-copy",'data-id="'+h(item.id)+'" aria-label="Dupliceer '+name+'"'):""))+'</div>'}
function calendarDay(d,items){const current=d===dateToday(),active=d===selected,weekdayLabel=dateLabel(d,{weekday:"short"});return '<section data-drop-date="'+d+'" class="cal-week-day '+(active?"is-selected":"")+'"><button class="cal-day-number" data-action="cal-select" data-date="'+d+'" aria-label="'+h(dateLabel(d,{weekday:"long",day:"numeric",month:"long"}))+'" aria-pressed="'+active+'" '+(current?'aria-current="date"':'')+'><small>'+h(weekdayLabel)+'</small><span>'+Number(d.slice(-2))+'</span></button><div class="cal-week-items">'+(items.length?items.map(calendarEntry).join(""):'<span class="cal-empty">Geen activiteiten</span>')+'</div>'+b(uiIcon("plus"),"cal-add-day","cal-day-add",'data-date="'+d+'" aria-label="Activiteit toevoegen op '+h(fmt(d))+'"')+'</section>'}
function monthGrid(){const days=monthCells(selected),month=selected.slice(0,7);return '<div class="cal-grid" aria-label="Maandkalender">'+["Ma","Di","Wo","Do","Vr","Za","Zo"].map(d=>'<div class="cal-weekday">'+d+'</div>').join("")+days.map(d=>{const items=calendarList(d),active=d===selected,current=d===dateToday();return '<button data-drop-date="'+d+'" class="cal-cell '+(d.slice(0,7)!==month?"outside ":"")+(active?"is-selected ":"")+(current?"is-today":"")+'" data-action="cal-select" data-date="'+d+'" aria-pressed="'+active+'" '+(current?'aria-current="date"':'')+' aria-label="'+h(dateLabel(d,{weekday:"long",day:"numeric",month:"long"})+", "+items.length+" activiteiten")+'"><span class="cal-date">'+Number(d.slice(-2))+'</span>'+items.slice(0,2).map(x=>'<span class="cal-pill '+h(x.type)+'"'+dragAttributes(x)+' title="'+h(x.name)+'">'+(x.done?"✓ ":x.active?"› ":"")+h(x.type==="football"?"Training":x.type==="match"?"Wedstrijd":x.name)+'</span>').join("")+(items.length>2?'<span class="cal-overflow">+'+(items.length-2)+'</span>':'')+'</button>'}).join("")+'</div>'}
function quickStartCard(planned){
  if(db.active||planned?.type==="fitness"&&eventTemplate(planned)?.exercises.length)return "";
  const available=db.workouts.filter(w=>!w.archived&&w.exercises.length&&!w.samplePages);
  if(!available.length)return "";
  const byId=new Map(available.map(w=>[w.id,w]));
  const history=db.history.filter(s=>s.type==="fitness").sort((a,b)=>b.date.localeCompare(a.date)||(b.finished||0)-(a.finished||0));
  const recent=[...new Set(history.map(s=>s.workoutId))].filter(id=>byId.has(id)).slice(0,3);
  return '<section class="today-tile"><h3>'+(recent.length?"Recente workouts":"Kies een workout")+'</h3>'+
    (recent.length?recent.map(id=>b("Start "+h(byId.get(id).name),"today-start-workout","outline full",'data-id="'+h(id)+'"')).join(""):"")+
    b(recent.length?"Alle workouts":"Kies workout","today-workouts",recent.length?"quiet full":"primary full")+'</section>';
}


const coachLabels={fixed:"Voetbal eerst",rest:"Herstel / beperken",review:"Bestaande fitness beoordelen",unknown:"Agenda controleren",ready:"Krachttraining mogelijk",candidate:"Optionele krachttraining"};
let coachResponse="",coachStatus="";

let desktopCoachSession=null,desktopCoachModels=[],desktopCoachModel="",desktopCoachBusy=false,desktopCoachError="",coachCheckedAt=0;
const privateCoach=createPrivateCoach(window.location);
const desktopCoach=()=>window.fmCoach||privateCoach||null;
const COACH_CONSENT_KEY="fm-coach-context-consent-v2";
let coachPendingQuestion="",coachConsentOverride=null,coachConsentEpoch=0;

function coachConsent(){if(coachConsentOverride!==null)return coachConsentOverride;try{return localStorage.getItem(COACH_CONSENT_KEY)==="yes"}catch{return false}}
function setCoachConsent(value){coachConsentEpoch++;coachConsentOverride=value;try{if(value)localStorage.setItem(COACH_CONSENT_KEY,"yes");else localStorage.removeItem(COACH_CONSENT_KEY);coachConsentOverride=null}catch{}}
const coachUI=coachViews({h,b,icon:uiIcon});
let threadQuery="",threadArchive=false;
const positions=new Map();
function space(){
 if(!db.coachChat?.threads)db.coachChat=workspace(db.coachChat);
 return db.coachChat;
}
function currentChat(){return activeThread(space())}
function coachChat(){return {profile:space().profile,turns:currentChat()?.turns||[]}}
function coachInput(){return activeDraft(space())?.text||""}
function writeDraft(text,unlink=false){
 if(coachPendingQuestion||currentChat()?.archived)return;
 const state=space();
 if(!currentChat()){
  newThread(state,id());
  const list=document.querySelector(".coach-messages");
  if(list)list.dataset.thread=state.selected;
 }
 const hadDraft=!!activeDraft(state);
 let draft=activeDraft(state);
 if(!draft){draft={id:state.selected,text:"",source:null};state.drafts.push(draft)}
 draft.text=text;
 if(unlink)draft.source=null;
 if(!text&&!draft.source)state.drafts=state.drafts.filter(d=>d!==draft);
 if(hadDraft!==!!activeDraft(state))updateThreads();
 save();
}
function coachSheet(title,body){
 showDialog(title,body,()=>{});
 $("dialog-form").querySelector('[type=submit]').hidden=true;
 $("dialog-form").querySelector(".dialog-cancel").textContent="Sluiten";
}
function threadPicker(){
 coachSheet("Gesprekken",coachUI.library(space(),threadQuery,threadArchive,coachPendingQuestion?"disabled":"",true));
}
function updateThreads(){
 const list=document.querySelector(".thread-items");
 if(list)list.innerHTML=coachUI.list(space(),threadQuery,threadArchive,coachPendingQuestion?"disabled":"");
}
function threadOptions(){
 const t=currentChat(),locked=coachPendingQuestion?"disabled":"";
 coachSheet("Gespreksopties",'<div class="action-menu">'+menuAction("plus","Nieuw gesprek","chat-new",locked)+
   (t?menuAction("edit","Naam wijzigen","chat-rename",locked)+
    menuAction(t.archived?"restore":"archive",t.archived?"Gesprek herstellen":"Archiveren","chat-archive",locked):"")+
   menuAction("info","Mijn context","chat-context")+
   (!desktopCoach()&&!t?.archived?menuAction("copy","Handmatig delen","coach-export"):"")+
   (t?menuAction("trash","Gesprek verwijderen","coach-clear",locked,true):"")+'</div>');
}
function selectChat(key,reference=null){
 if(coachPendingQuestion)return;
 const state=space();
 if(key&&!state.threads.some(t=>t.id===key))return;
 rememberChatPosition();
 if($("dialog").open)$("dialog").close();
 if(key)state.selected=key;
 else newThread(state,id(),reference);
 threadQuery="";threadArchive=currentChat().archived;
 desktopCoachError="";coachResponse="";coachStatus="";
 save();render();
 if(!key)$("coach-question")?.focus({preventScroll:true});
}
function renameThread(){
 const t=currentChat();if(!t||coachPendingQuestion)return;
 showDialog("Naam wijzigen",field("Gespreksnaam","title",t.title,"text",'required maxlength="100" pattern=".*\\S.*"'),f=>{
  const title=f.get("title").trim();if(!title||currentChat()!==t)return;
  t.title=title;save();render();
 });
 $("dialog-form").querySelector('[type=submit]').textContent="Opslaan";
}
function archiveThread(){
 const t=currentChat();if(!t||coachPendingQuestion)return;
 $("dialog").close();
 t.archived=!t.archived;
 threadArchive=false;threadQuery="";
 if(t.archived)space().selected=space().threads.find(item=>!item.archived)?.id??null;
 save();render();
}
function coachClear(){
 const t=currentChat();
 if(!t||desktopCoachBusy)return;
 showDialog("Gesprek verwijderen",'<p>“'+h(t.title)+'” en het concept verwijderen? Je workouts en profiel blijven bewaard.'+
  (store.coachSync.threads?" De verwijdering wordt ook gesynchroniseerd.":"")+'</p>',()=>{
  if(currentChat()!==t||desktopCoachBusy)return;
  const state=space();
  state.threads=state.threads.filter(item=>item!==t);
  state.drafts=state.drafts.filter(d=>d.id!==t.id);
  state.selected=state.threads.find(item=>!item.archived)?.id??null;
  positions.delete(t.id);threadQuery="";threadArchive=false;coachResponse="";
  save();render();
 });
 $("dialog-form").querySelector("[type=submit]").textContent="Verwijderen";
}
function rememberChatPosition(){
 const list=document.querySelector(".coach-messages");
 if(!list)return;
 const nearEnd=list.scrollHeight-list.clientHeight-list.scrollTop<36;
 positions.set(list.dataset.thread,nearEnd?null:list.scrollTop);
 const jump=document.querySelector(".jump-end");
 if(jump)jump.hidden=nearEnd;
}
function scrollCoachEnd(){
 const list=document.querySelector(".coach-messages");
 if(list){list.scrollTop=list.scrollHeight;rememberChatPosition()}
}
function pinnedHistory(){
 const list=document.querySelector(".coach-messages");
 return list&&list.scrollHeight-list.clientHeight-list.scrollTop<36?list:null;
}
function sizeComposer(){
 const input=$("coach-question");
 if(!input)return;
 const pinned=pinnedHistory();
 input.style.height="auto";
 input.style.height=Math.min(128,input.scrollHeight+2)+"px";
 if(pinned)pinned.scrollTop=pinned.scrollHeight;
}
function mountChat(){
 const list=document.querySelector(".coach-messages");
 if(!list)return;
 list.dataset.thread=space().selected||"";
 const input=$("coach-question");
 if(input&&!input.readOnly){
  input.value=coachInput();
  input.setSelectionRange(input.value.length,input.value.length);
 }
 sizeComposer();
 list.scrollTop=positions.get(list.dataset.thread)??list.scrollHeight;
 list.addEventListener("scroll",rememberChatPosition);
 rememberChatPosition();
}
function coachContextNotice(){
 return "Bij verzenden deel je met ChatGPT je vraag, sportprofiel, herstel, planning en wijzigingen, vier weken belasting, maximaal 14 recente trainingen en de laatste zes vragen en antwoorden van dit gesprek. Een gekozen eerder advies gaat alleen mee als je het zelf toevoegt.";
}
function coachSharingPanel(){
 return '<p class="form-hint">'+h(coachConsent()?"Trainingscontext delen toegestaan op dit apparaat.":"Nog geen toestemming op dit apparaat.")+'</p>'+
 b(coachConsent()?"Toestemming intrekken":"Toestemming instellen",coachConsent()?"coach-revoke":"coach-consent","outline full")+
 '<small>'+h(coachContextNotice())+'</small>';
}
const MODEL_KEY="fm-coach-model";
try{desktopCoachModel=localStorage.getItem(MODEL_KEY)||""}catch{}
function coachSettings(){
 const s=desktopCoachSession,sharing=s?.status==="connected"&&s.sharing===true,disabled=desktopCoachBusy?"disabled":"";
 const connection=privateCoach?b("Verbinding controleren","coach-native-refresh","quiet",disabled):sharing?
 b("Verbinding verbreken","coach-native-disconnect","quiet",disabled):b(s?.status==="connected"?"Gebruik abonnement toestaan":"Verder met ChatGPT",s?.status==="connected"?"coach-native-reconsent":"coach-native-connect","outline full",disabled);
 const model=sharing&&desktopCoachModels.length?'<label for="coach-model">Model</label><select id="coach-model" '+disabled+'>'+
 desktopCoachModels.map(m=>'<option value="'+h(m.slug)+'" '+(m.slug===desktopCoachModel?"selected":"")+'>'+h(m.displayName)+'</option>').join("")+'</select>':"";
 const connectionInfo=desktopCoach()?'<div class="row between wrap"><span role="status" class="coach-connection" data-connected="'+sharing+'">'+
 h(!navigator.onLine?"Offline":desktopCoachBusy?"Bezig…":sharing?"ChatGPT verbonden":coachCheckedAt?"Niet verbonden":"Nog niet gecontroleerd")+'</span>'+connection+'</div>'+
 (desktopCoachError?'<p role="alert">'+h(desktopCoachError)+'</p>':"")+model+
 '<a class="coach-external" href="https://chatgpt.com/settings/usage" target="_blank" rel="noopener noreferrer">ChatGPT-gebruik beheren</a>':"";
 return card("Coach",'<div class="coach-settings">'+connectionInfo+b("Sportprofiel","coach-profile","outline full",disabled)+
 (desktopCoach()?coachSharingPanel()+b("Bekijk gedeelde gegevens","coach-privacy","quiet full"):"")+
 (store.hasCoachBackup?b("Back-up van vóór dev.12 exporteren","chat-backup","quiet full"):"")+'</div>');
}
function coachContext(){
 const date=dateToday(),plan=footballCoachWeek(db,date),current=plan.days[0],r=db.recovery.find(x=>x.date===date);
 const profile=space().profile;
 const days=plan.days.map(d=>'<div class="coach-day"><small>'+h(dateLabel(d.date,{weekday:"short",day:"numeric",month:"short"}))+'</small><div><strong>'+
  h(coachLabels[d.level])+'</strong>'+d.fixed.map(e=>'<small>'+h(e.name||types[e.type])+'</small>').join("")+'<small>'+h(d.reason)+'</small></div></div>').join("");
 const recovery=r?[["Slaap",r.sleep],["Energie",r.energy],["Spierpijn",r.soreness]].map(([k,v])=>'<div class="metric-line"><span>'+k+'</span><strong>'+v+'/5</strong></div>').join(""):"";
 return '<h2>Mijn context</h2><section class="context-section"><h3>Sportprofiel</h3>'+
  (profile.goal?'<p>'+h(profile.goal)+'</p>':"")+'<small>'+h([profile.level,profile.equipment,profile.minutes+" min"].filter(Boolean).join(" · "))+'</small>'+
  b("Profiel bewerken","coach-profile","context-action",desktopCoachBusy?"disabled":"")+'</section>'+
  '<section class="context-section"><h3>Herstel vandaag</h3>'+recovery+
  b(r?"Herstel bijwerken":"Herstel invullen","recovery","context-action")+'</section>'+
  '<section class="context-section"><h3>Afgelopen 7 dagen</h3><div class="metric-line">Sporttijd<strong>'+plan.actualMinutes+' min</strong></div>'+
  '<div class="metric-line">Werksets<strong>'+plan.workSets+'</strong></div></section>'+
  '<section class="context-section"><h3>'+h(coachLabels[current.level])+'</h3><p>'+h(current.reason)+'</p>'+
  '<details><summary>Komende 7 dagen</summary>'+days+'</details>'+
  (current.level==="ready"?b("Lokaal krachtvoorstel","coach-draft","outline full"):"")+
  b("Planning openen","nav","context-action",'data-page="agenda"')+'</section>';
}
function coachView(){
 const desktop=desktopWidth.matches;
 return coachUI.screen({space:space(),archived:threadArchive,query:threadQuery,desktop,context:desktop?coachContext():"",
  busy:desktopCoachBusy,pending:coachPendingQuestion,error:desktopCoachError,online:navigator.onLine!==false,
  sharing:desktopCoachSession?.sharing===true,ready:!!desktopCoachModel,direct:!!desktopCoach()});
}

function coachWeeks(workout){
 if(!workout.weeks)return "";
 return '<div class="coach-weeks">'+workout.weeks.map((week,index)=>
  '<details><summary>Week '+(index+1)+' · '+h(week.focus)+'</summary>'+
  workout.exercises.map((e,j)=>'<p>'+h(coachExerciseLabel(e.exerciseId).name)+' · '+e.sets+' × '+week.reps[j]+(coachExerciseLabel(e.exerciseId).each?" per zijde":"")+'</p>').join("")+'</details>').join("")+'</div>';
}
function planCoachWorkout(turnId){
 const turn=coachChat().turns.find(t=>t.id===turnId);
 if(!turn?.workout||turn.savedWorkoutId||desktopCoachBusy||db.active)return;
 const w=turn.workout;
 const planned=w.weeks?"Programma":"Workout";
 showDialog(planned+" plannen",'<p>'+h(w.name)+' · '+w.minutes+' min per training</p>'+coachWeeks(w)+
  field("Eerste training","start",dateAdd(dateToday(),1),"date",'required min="'+dateAdd(dateToday(),1)+'"')+
  '<p class="form-hint">Controleer de data en je herstel. Teamtrainingen en wedstrijden hebben voorrang.</p>',form=>{
   let plan;
   try{plan=prepareCoachPlan(db,w,form.get("start"),dateToday(),id)}
   catch(error){alert(error.message);return}
   const dates=plan.events.map((e,i)=>'<p>'+h(dateLabel(e.date,{weekday:"long",day:"numeric",month:"long",year:"numeric"}))+' · '+h(w.weeks?.[i].focus||w.name)+'</p>').join("");
   showDialog("Planning controleren",dates+coachWeeks(w)+'<label class="checklabel"><input type="checkbox" required> Ik wil de workout en deze planning opslaan.</label>',()=>{
    if(db.active||desktopCoachBusy||storageError||queue.status.failure||!coachChat().turns.some(t=>t.id===turnId&&!t.savedWorkoutId))return;
    if(plan.events[0].date<=dateToday())return alert("Kies een nieuwe startdatum.");
    db.workouts.push(plan.workout);
    if(plan.program)db.programs.push(plan.program);
    db.events.push(...plan.events);
    turn.savedWorkoutId=plan.workout.id;
    selected=plan.events[0].date;week=monday(selected);
    save();go("agenda");
   });
   $("dialog-form").querySelector('[type=submit]').textContent="Opslaan en plannen";
  });
 $("dialog-form").querySelector('[type=submit]').textContent="Data controleren";
}

function coachWorkoutCard(t){
 if(!t.workout)return "";
 const w=t.workout;
 return '<section class="coach-workout"><strong>'+h(w.name)+'</strong><small>Circa '+w.minutes+' min · los voorstel</small>'+w.exercises.map(e=>{const c=coachExerciseLabel(e.exerciseId);return '<div class="coach-exercise"><strong>'+h(c.name)+'</strong><small>'+e.sets+' × '+e.reps+(c.each?" per zijde":"")+' · '+e.rest+' sec rust</small></div>'}).join("")+'<small>Plan zelf je warming-up en cooling-down. Controleer op de trainingsdag je herstel en voetbalagenda.</small>' +coachWeeks(w)+(t.savedWorkoutId?"":b(w.weeks?"Programma beoordelen en plannen":"Workout beoordelen en plannen","coach-plan","primary full",'data-id="'+h(t.id)+'" '+(desktopCoachBusy||db.active?"disabled":"")))+b(t.savedWorkoutId?"Toegevoegd aan workouts":"Toevoegen aan workouts","coach-save-workout","outline full",'data-id="'+h(t.id)+'" '+(t.savedWorkoutId||desktopCoachBusy?"disabled":""))+'</section>';
}
async function desktopCoachAction(fn){
 if(desktopCoachBusy||!desktopCoach())return;
 desktopCoachBusy=true;desktopCoachError="";
 if(page==="coach"&&coachPendingQuestion){render();scrollCoachEnd()}
 try{await fn(desktopCoach())}
 catch(e){desktopCoachError=e.message||"ChatGPT-actie mislukt."}
 finally{
  const sending=!!coachPendingQuestion;
  desktopCoachBusy=false;coachPendingQuestion="";
  if(["coach","settings"].includes(page)){
   const input=document.activeElement,focusId=input?.id;
   const selection=focusId==="coach-question"||focusId==="thread-search"?[input.selectionStart,input.selectionEnd]:null;
   render();
   if(selection&&$(focusId)){$(focusId).focus({preventScroll:true});$(focusId).setSelectionRange(...selection)}
   if(sending&&page==="coach"&&desktopWidth.matches&&!$("dialog").open)$("coach-question")?.focus({preventScroll:true});
  }
  refreshUpdatePanel();
 }
}
async function desktopCoachRefresh(bridge){
 coachCheckedAt=0;desktopCoachSession=null;desktopCoachModels=[];
 if(navigator.onLine===false)throw Error("Offline. Je workouts blijven beschikbaar; verbind opnieuw voor de AI-coach.");
 desktopCoachSession=await bridge.status();
 desktopCoachModels=desktopCoachSession.sharing?await bridge.models():[];
 if(!desktopCoachModels.some(m=>m.slug===desktopCoachModel))desktopCoachModel=desktopCoachModels[0]?.slug||"";
 coachCheckedAt=Date.now();
}
function privacyPrompt(){
 try{return coachChatPrompt(db,dateToday(),coachInput().trim()||"Voorbeeldvraag")}
 catch(error){return error.message}
}
function coachPrivacy(){
 showDialog("Gegevens en privacy",coachSharingPanel()+'<details><summary>Technische details bekijken</summary><label for="coach-native-prompt">Voorbeeld van de te delen gegevens</label><textarea id="coach-native-prompt" rows="8" readonly>'+h(privacyPrompt())+'</textarea></details>',()=>{});
 $("dialog-form").querySelector('button[type="submit"]').hidden=true;
}
function coachConsentDialog(after){
 showDialog("Trainingscontext delen",'<p>'+h(coachContextNotice())+'</p><p>Je toestemming geldt voor volgende berichten vanaf dit apparaat. Je kunt die altijd intrekken. Er wordt nooit automatisch een vraag verstuurd.</p><details><summary>Technische details bekijken</summary><textarea aria-label="Voorbeeld van de te delen gegevens" rows="6" readonly>'+h(privacyPrompt())+'</textarea></details>',()=>{setCoachConsent(true);if(after)after();else render()});
 $("dialog-form").querySelector('button[type="submit"]').textContent=after?"Toestaan en versturen":"Toestaan";
}
function coachProfileDialog(){
 const p=coachChat().profile;
 showDialog("Sportprofiel",'<p class="form-hint">Vul alleen in wat de coach moet weten. Lege velden zijn onbekend, geen aanname.</p>'+field("Doelen","goal",p.goal,"text","maxlength=200 placeholder=\"Explosiviteit, kracht\"")+field("Niveau en ervaring","level",p.level,"text","maxlength=200 placeholder=\"Amateurvoetbal, gymervaring\"")+field("Beschikbare gymdagen","gymDays",p.gymDays,"text","maxlength=200 placeholder=\"Maandag of woensdag\"")+field("Vaste voetbaltrainingen","teamDays",p.teamDays,"text","maxlength=200 placeholder=\"Dinsdag en donderdag\"")+field("Beschikbaar materiaal","equipment",p.equipment,"text","maxlength=200 placeholder=\"Volledige gym\"")+field("Gewenste trainingsduur (minuten)","minutes",p.minutes,"number","required min=15 max=90"),form=>{
  const next=validateCoachProfile({goal:String(form.get("goal")||""),level:String(form.get("level")||""),gymDays:String(form.get("gymDays")||""),teamDays:String(form.get("teamDays")||""),equipment:String(form.get("equipment")||""),minutes:Number(form.get("minutes"))});
  space().profile=next;save();render();
 });
}
function desktopCoachAsk(){
 if(desktopCoachBusy||!desktopCoachModel||!desktopCoachSession?.sharing)return;
 if(navigator.onLine===false){desktopCoachError="Offline. Je gesprek blijft lokaal beschikbaar.";render();return}
 const question=coachInput().trim();if(!question){desktopCoachError="Typ eerst een bericht.";render();return}
 if(!coachConsent()){coachConsentDialog(desktopCoachAsk);return}
 const source=db,thread=currentChat(),model=desktopCoachModel,consentEpoch=coachConsentEpoch;
 let prompt;try{prompt=coachChatPrompt(db,dateToday(),question)}catch(e){desktopCoachError=e.message;render();return}
 coachPendingQuestion=question;
 void desktopCoachAction(async bridge=>{
  if(!coachConsent())throw Error("Toestemming ingetrokken.");
  const raw=await bridge.ask(model,prompt);
  if(db!==source||thread!==currentChat()||coachConsentEpoch!==consentEpoch||!coachConsent()||storageError||queue?.status.failure)throw Error("Gesprek gewijzigd of toestemming ingetrokken. Antwoord niet opgeslagen.");
  const reply=parseCoachChatReply(raw);
  if(coachChatPrompt(db,dateToday(),question)!==prompt)throw Error("Je trainingscontext is gewijzigd. Vraag opnieuw advies.");
  const turn={id:id(),question,...reply,savedWorkoutId:null};
  appendReply(space(),turn);
  save();
 });
}
function coachSaveWorkout(turnId){
 if(desktopCoachBusy||db.active)return alert("Rond eerst de actieve training af.");
 const t=coachChat().turns.find(x=>x.id===turnId);if(!t?.workout||t.savedWorkoutId)return;
 showDialog("Workout toevoegen",'<p>'+h(t.workout.name)+' wordt als losse workout opgeslagen, niet ingepland. Dit is geen toestemming om vandaag te trainen. Controleer je actuele belastbaarheid en gebruik alleen vertrouwde oefeningen.</p><div class="coach-workout">'+t.workout.exercises.map(e=>'<p>'+h(coachExerciseLabel(e.exerciseId).name)+' · '+e.sets+' × '+e.reps+' · '+e.rest+' sec rust</p>').join("")+'</div>',()=>{
  const latest=coachChat().turns.find(x=>x.id===turnId);if(!latest?.workout||latest.savedWorkoutId||db.active||storageError||queue?.status.failure)return;
  const w=buildCoachWorkout(latest.workout,id);db.workouts.push(w);
  latest.savedWorkoutId=w.id;
  save();render();
 });
 $("dialog-form").querySelector('button[type="submit"]').textContent="Workout toevoegen";
}


function openCoach(){
 if(page!=="coach"){threadArchive=!!currentChat()?.archived;go("coach")}
 if(desktopCoach()&&navigator.onLine&&(!coachCheckedAt||Date.now()-coachCheckedAt>=60000))void desktopCoachAction(desktopCoachRefresh);
}
function coachExport(){
 if(currentChat()?.archived)return;
 const advice=referencedAdvice(space());
 if(activeDraft(space())?.source&&!advice)return alert("Verwijder eerst de ontbrekende verwijzing.");
 const prompt=footballCoachPrompt(db,dateToday(),coachInput())+
  (advice?"\nGekozen eerder advies (alleen als context)\n"+JSON.stringify({question:advice.question,advice:advice.advice,workout:advice.workout}):"");
 showDialog("Controleer AI-vraag",'<p class="form-hint">Deze tekst bevat je vraag, eventueel gekozen advies, sportplanning, herstel en maximaal 14 recente trainingslogs. Geen accountgegevens of trainingsnotities. Er wordt niets verzonden: kopieer alleen als je dit met ChatGPT wilt delen.</p><label for="coach-prompt">Te delen tekst</label><textarea id="coach-prompt" rows="8" readonly>'+h(prompt)+'</textarea>'+b("Kopieer tekst","coach-copy","primary full")+'<p id="coach-copy-status" role="status" class="form-hint"></p>'+
 '<a class="coach-external" href="https://chatgpt.com/" target="_blank" rel="noopener noreferrer">Open ChatGPT</a>'+
 '<label for="coach-response">Plak het JSON-antwoord van ChatGPT</label><textarea id="coach-response" rows="4" maxlength="12000">'+h(coachResponse)+'</textarea>'+
 b("Beoordeel AI-advies","coach-import","outline full")+'<p id="coach-status" role="status">'+h(coachStatus)+'</p>',()=>{});
 $("dialog-form").querySelector('button[type="submit"]').hidden=true;
}
async function coachCopy(){
 const input=$("coach-prompt"),status=$("coach-copy-status");if(!input||!status)return;
 try{await navigator.clipboard.writeText(input.value);status.textContent="Gekopieerd. Open ChatGPT en plak de vraag."}
 catch{input.focus();input.select();status.textContent="Automatisch kopiëren lukt niet. Selecteer en kopieer de tekst zelf."}
}
function coachMakeDraft(items,name){
 const resolved=items.map(x=>({x,e:library.find(e=>e.name===x.name)}));
 if(resolved.some(({e})=>!e)){alert("Een voorgestelde oefening ontbreekt in de bibliotheek.");return}
 previewBack="schemas";newDraft({id:id(),name,exercises:resolved.map(({x,e})=>({id:id(),exerciseId:e.id,name:e.name,equipment:e.equipment,muscle:e.muscle,sets:x.sets,reps:x.reps,kg:"",ea:!!x.ea,bodyweight:e.equipment==="Bodyweight",rest:x.rest}))});
}
function coachImport(){
 coachResponse=$("coach-response")?.value||"";
 let reply;try{reply=parseFootballCoachReply(coachResponse,db,dateToday())}catch(e){coachStatus=e.message;$("coach-status").textContent=coachStatus;return}
 coachStatus="";
 if(!currentChat())newThread(space(),id());
 appendReply(space(),{id:id(),question:coachInput().trim()||"Advies over mijn voetbalweek",advice:reply.advice,workout:null,savedWorkoutId:null});
 save();coachResponse="";render();coachReview(reply);
}
function coachReview(reply){
 showDialog("AI-advies beoordelen",'<p class="coach-advice">'+h(reply.advice)+'</p>'+(reply.exercises.length?'<div class="coach-week">'+reply.exercises.map(e=>'<div class="coach-day"><strong>'+h(e.name)+'</strong><small>'+e.sets+' × '+h(e.reps)+' · '+e.rest+' sec rust</small></div>').join("")+'</div><label class="checklabel"><input type="checkbox" name="ready" required> Mijn agenda is volledig en ik ben pijnvrij</label><p class="form-hint">Bevestigen opent een bewerkbaar concept. Er wordt nog niets opgeslagen of gepland.</p>':'<p class="form-hint">Geen extra workout voorgesteld.</p>'),f=>{
  if(!reply.exercises.length)return;
  if(!f.has("ready")||footballCoachWeek(db,dateToday()).days[0].level!=="ready"){alert("De actuele agenda of het herstel is gewijzigd. Vraag opnieuw advies.");return}
  coachMakeDraft(reply.exercises,"Voetbal · AI-krachtvoorstel");
 });
 if(!reply.exercises.length)$("dialog-form").querySelector('button[type="submit"]').hidden=true;
}
function coachDraft(){
 if(footballCoachWeek(db,dateToday()).days[0].level!=="ready")return;
 showDialog("Lokaal krachtvoorstel",'<p>Controleer je volledige voetbalagenda en herstel. Alleen bij pijnvrije, vertrouwde uitvoering: 2 lichte werksets per oefening, geen maximale gewichten, stop bij kwaliteitsverlies. Je bewerkt en bewaart de workout zelf; er wordt niets automatisch ingepland.</p><label class="checklabel"><input type="checkbox" name="ready" required> Mijn agenda is volledig en ik ben pijnvrij</label>',f=>{
  if(!f.has("ready")||footballCoachWeek(db,dateToday()).days[0].level!=="ready")return;
  coachMakeDraft(footballCoachExercises,"Voetbal · Explosieve kracht (voorstel)");
 });
}

function todayWeekStrip(date){
 const start=monday(date);
 return '<section class="reference-week"><h2>Deze week</h2><div class="reference-week-grid">'+Array.from({length:7},(_,i)=>{
  const day=dateAdd(start,i),items=calendarList(day),distinct=[...new Set(items.map(x=>x.type))];
  const type=distinct.includes("match")?"match":distinct.includes("football")?"football":distinct.includes("fitness")?"fitness":distinct[0];
  const label=dateLabel(day,{weekday:"long",day:"numeric",month:"long"})+": "+(items.length?items.map(x=>x.name+(x.done?" (voltooid)":"")).join(", "):"geen activiteit gepland");
  return b('<span class="reference-week-letter">'+["M","D","W","D","V","Z","Z"][i]+'</span><span class="reference-week-dot">'+uiIcon(type||"minus")+'</span>',"today-week-day","reference-week-day"+(day===date?" is-today":""),'data-date="'+h(day)+'" aria-label="'+h(label)+'" '+(day===date?'aria-current="date"':""));
 }).join("")+'</div></section>';
}
function todayMain(planned,completed){
 if(db.active){
  const count=activeSetSummary(db.active);
  return '<small class="reference-eyebrow">Bezig</small><h2>'+h(db.active.name)+'</h2>'+
   '<p class="reference-meta">'+count.done+' van '+count.total+' sets voltooid</p>'+
   b("Training hervatten","resume","primary full");
 }
 if(completed)return '<small class="reference-eyebrow">Vandaag voltooid</small><h2>'+h(completed.name)+'</h2>'+
  (completed.minutes?'<div class="reference-meta">'+h(completed.minutes)+' min</div>':"")+
  b("Resultaat bekijken","history-open","primary full",'data-id="'+h(completed.id)+'"');
 if(!planned)return '<h2>Vandaag niets gepland</h2>'+
  b(uiIcon("plus")+"Activiteit plannen","agenda-add","day-plan");
 const template=planned.type==="fitness"?eventTemplate(planned):null;
 const meta=[];
 if(planned.minutes)meta.push(planned.minutes+" min");
 if(template)meta.push(template.exercises.length+(template.exercises.length===1?" oefening":" oefeningen"));
 const start=template?.exercises.length;
 const action=start?"Start training":template?"Training bekijken":"Activiteit bekijken";
 return '<small class="reference-eyebrow">'+h("Vandaag"+(planned.time?" · "+planned.time:""))+'</small>'+
  '<h2>'+h(template?.name||planned.name||types[planned.type])+'</h2>'+
  (meta.length?'<div class="reference-meta">'+h(meta.join(" · "))+'</div>':"")+
  b(action,start?"today-start-event":"event-open","primary full",'data-id="'+h(planned.id)+'"');
}
function todayHero(planned,completed){
 const prompt=db.active?"Hulp bij je training?":completed?"Hoe ging het?":
  planned?.type==="fitness"?"Klaar voor je training?":planned?"Klaar voor vandaag?":"Wat past er vandaag bij je?";
 const coach=b(uiIcon("sparkles")+'<strong>Coach</strong><span>'+prompt+'</span>'+uiIcon("chevron"),
  "coach-open","today-coach");
 return '<section class="reference-training"><div class="today-main">'+todayMain(planned,completed)+'</div>'+coach+'</section>';
}
function todayExtras(date,events,summary,otherItems,planned){
 const activities=otherItems.length?'<section class="today-list"><h3>Ook vandaag</h3>'+
  otherItems.map(x=>'<div class="today-activity '+h(x.type)+'">'+uiIcon(x.type)+calendarEntry(x)+'</div>').join("")+'</section>':"";
 const programs=summary.active.map(p=>'<div class="dashboard-program">'+
  b('<div class="row between"><strong>'+h(p.name)+'</strong><small>Week '+p.week+'/'+p.weeks+'</small></div>'+
   '<div class="progress"><i style="width:'+(p.week/p.weeks*100)+'%"></i></div>',"program-open","link",'data-id="'+h(p.id)+'"')+'</div>').join("");
 return activities+upcomingActivities(date,events)+quickStartCard(planned)+
  (programs?'<section class="today-tile"><h3>Actieve programma’s</h3>'+programs+'</section>':"");
}
// Refresh the local day after midnight or when a suspended app returns.
let dayTimer;
function refreshToday(){
 clearTimeout(dayTimer);
 if(!booted||page!=="today"||document.hidden||$("dialog").open)return;
 if(document.querySelector(".today-shell")?.dataset.date!==dateToday())render();
 else scheduleTomorrow();
}
function scheduleTomorrow(){
 clearTimeout(dayTimer);
 const midnight=new Date();
 midnight.setHours(24,0,0,0);
 dayTimer=setTimeout(refreshToday,Math.max(1,midnight.getTime()-Date.now()));
}
function today(){
 scheduleTomorrow();
 const date=dateToday(),events=visibleEvents(db,date),summary=todaySummary(events,db.history,db.programs,date);
 const items=calendarList(date);
 const planned=db.active?null:event(items.find(x=>!x.done&&!x.active)?.id);
 const completed=!db.active&&!planned?items.findLast(x=>x.done&&!x.reference):null;
 const otherItems=items.filter(x=>!x.active&&x.id!==planned?.id&&x.id!==completed?.id);
 const extras=todayExtras(date,events,summary,otherItems,planned);
 const remaining=otherItems.filter(x=>!x.done).length;
 const moreLabel=remaining?"Nog "+remaining+(remaining===1?" activiteit":" activiteiten")+" vandaag":"Meer vandaag";
 const recovered=db.recovery.some(x=>x.date===date);
 const recovery=b(uiIcon(recovered?"check":"other")+'<span>'+(recovered?"Herstel bewerken":"Herstel invullen")+'</span>'+uiIcon("chevron"),
  "recovery","overview-action");
 const more=extras?'<details class="reference-more"><summary class="overview-action">'+uiIcon("more")+
  '<span>'+moreLabel+'</span>'+uiIcon("chevron")+'</summary><div class="today-extras">'+extras+'</div></details>':"";
 return '<section class="today-shell reference-today" data-date="'+date+'"><header class="day-header reference-heading"><div><small>'+
  h(dateLabel(date,{weekday:"long",day:"numeric",month:"long"}))+'</small><h1 tabindex="-1">Jouw dag</h1></div>'+
  b(uiIcon("plus")+" Nieuw","schema-add","desktop-only quiet today-new",'aria-label="Nieuwe workout of nieuw programma"')+'</header>'+
  '<div class="dashboard">'+todayHero(planned,completed)+todayWeekStrip(date)+recovery+more+'</div></section>';
}
function agenda(){week=monday(selected);const month=calendarMode==="month",title=month?dateLabel(selected,{month:"long",year:"numeric"}):dateLabel(week,{day:"numeric",month:"short"})+" – "+dateLabel(dateAdd(week,6),{day:"numeric",month:"short",year:"numeric"}),items=calendarList(selected);
return '<div class="cal-shell"><header class="agenda-toolbar" aria-label="Agendaperiode">'+periodBar("cal-step",month?title:"Week "+weekNumber(week),month?"":title)+'<div class="agenda-view-row"><div class="cal-switch" role="group" aria-label="Kalenderweergave">'+["month","week"].map(m=>b('<span>'+(m==="month"?"Maand":"Week")+'</span>',"cal-mode",m===calendarMode?"on":"",'data-mode="'+m+'" aria-pressed="'+(m===calendarMode)+'"')).join("")+'</div>'+(selected!==dateToday()?b("Naar vandaag","cal-today","quiet agenda-reset"):"")+'</div></header><div class="cal-legend">'+Object.entries(types).map(([k,v])=>'<span><i class="'+k+'"></i>'+h(k==="football"?"Training":k==="match"?"Wedstrijd":k==="other"?"Overig":v)+'</span>').join("")+'</div>'+(db.active?'<div class="cal-resume">'+b(h(db.active.name)+" · Hervatten ›","resume","link")+'</div>':"")+(month?monthGrid()+'<div class="cal-agenda-head"><div><h2>'+h(dateLabel(selected,{weekday:"long",day:"numeric",month:"long"}))+'</h2></div>'+b(uiIcon("plus"),"cal-add","cal-day-add",'aria-label="Activiteit op geselecteerde dag toevoegen"')+'</div><div class="cal-day-agenda">'+(items.length?items.map(calendarEntry).join(""):'<p class="cal-empty">Geen activiteiten gepland.</p>')+'</div>':'<div class="cal-week-list">'+Array.from({length:7},(_,i)=>{const d=dateAdd(week,i);return calendarDay(d,calendarList(d))}).join("")+'</div>')+calendarStats()+'</div>'}
function calendarAdd(){showDialog("Activiteit toevoegen",'<div class="stack">'+b("Fitnessworkout","cal-plan-fitness","outline full")+b("Voetbal / andere sport","cal-plan-other","outline full")+b("Afgeronde training registreren","history-new","outline full")+'</div>',()=>{});$("dialog-form").querySelector('button[type="submit"]').hidden=true}
function programTimelineRow(e,visible){
 const done=db.history.find(x=>x.eventId===e.id),title=e.type==="fitness"?(workout(e.workoutId)?.name||"Workout"):e.name,attr='data-id="'+h(e.id)+'"';
 const date='<div class="timeline-date"><small>'+h(dateLabel(e.date,{weekday:"short"}))+'</small><strong>'+h(dateLabel(e.date,{day:"numeric"}))+'</strong><small>'+h(dateLabel(e.date,{month:"short"}))+'</small></div>';
 const content='<span class="timeline-copy"><strong>'+h(title)+'</strong><small>'+h(!visible?"Gepauzeerd":done?"Voltooid · "+done.minutes+" min":e.minutes?e.minutes+" min gepland":"Gepland")+(e.time?" · "+h(e.time):"")+'</small></span>';
 return '<div class="program-event timeline-row '+h(e.type)+' '+(!visible?"timeline-paused":done?"timeline-done":"")+'">'+date+(visible?b(content+uiIcon(done?"check":"chevron"),done?"history-open":"event-open","timeline-open",'data-id="'+h(done?done.id:e.id)+'" aria-label="'+h(title+" · "+fmt(e.date))+'"'):'<div class="timeline-open">'+content+'</div>')+(visible&&!done?b(uiIcon("more"),"program-event-menu","quiet timeline-menu",attr+' aria-label="Opties '+h(title)+'"'):'<span class="timeline-menu-spacer"></span>')+'</div>';
}
function programCard(p){
 const s=programStats(db,p,dateToday()),status=programStatus(p,dateToday()),label={active:"Actief",planned:"Gepland",ended:"Afgelopen",archived:"Gearchiveerd"}[status],percent=Math.round(s.done/Math.max(1,s.total)*100),attr='data-id="'+h(p.id)+'"';
 const body='<div class="row"><div class="manage-icon">'+uiIcon("schemas")+'</div><div class="grow"><h2>'+h(p.name)+'</h2><small>'+p.weeks+' weken · '+h(fmt(p.start))+'</small></div></div><div class="row between"><small>'+label+(status==="active"?' · Week '+s.week+'/'+p.weeks:"")+'</small><small>'+percent+'%</small></div><div class="progress"><i style="width:'+percent+'%"></i></div><div class="manage-stats"><div><small>Voltooid</small><strong>'+s.done+'/'+s.total+'</strong></div><div><small>Volgende workout</small><strong>'+h(status==="archived"?"Gepauzeerd":s.next?workout(s.next.workoutId)?.name||"Workout":"—")+'</strong></div></div>';
 return '<section class="manage-card schema-card">'+b(body,"program-open","schema-card-open",attr+' aria-label="Open programma '+h(p.name)+'"')+b(uiIcon("more"),"program-menu","quiet menu-icon schema-card-menu",attr+' aria-label="Opties '+h(p.name)+'"')+'</section>';
}
function workoutCard(w){
 const attr='data-id="'+h(w.id)+'"';
 return '<section class="manage-card schema-card">'+b('<div class="row"><div class="manage-icon">'+uiIcon("fitness")+'</div><div class="grow"><h2>'+h(w.name)+'</h2><small>'+w.exercises.length+' oefeningen · '+w.exercises.reduce((a,e)=>a+e.sets,0)+' sets</small></div></div>',"workout-open","schema-card-open",attr+' aria-label="Open workout '+h(w.name)+'"')+b(uiIcon("more"),"workout-menu","quiet menu-icon schema-card-menu",attr+' aria-label="Opties '+h(w.name)+'"')+'</section>';
}
function workoutResults(){const q=workoutSearch.toLocaleLowerCase("nl-NL").trim();return db.workouts.filter(w=>!w.archived&&w.name.toLocaleLowerCase("nl-NL").includes(q)).map(workoutCard).join("")||'<p class="empty">Geen workouts gevonden.</p>'}
function schemas(){const sections=[["programs","Programma’s"],["workouts","Workouts"],["archive","Archief"]];const groups=[["active","Actieve programma’s"],["planned","Geplande programma’s"]];let content="";if(schemaTab==="programs"){content=groups.map(([k,label])=>{const ps=db.programs.filter(p=>programStatus(p,dateToday())===k);return ps.length?'<h3 class="manage-heading">'+label+'</h3>'+ps.map(programCard).join(""):""}).join("")||'<p class="empty">Nog geen actieve of geplande programma’s.</p>'}else if(schemaTab==="workouts"){content='<input id="workout-search" aria-label="Zoek workout" placeholder="Zoek een workout..." value="'+h(workoutSearch)+'"><div id="workout-results">'+workoutResults()+'</div>'}else{const ps=db.programs.filter(p=>["ended","archived"].includes(programStatus(p,dateToday()))),ws=db.workouts.filter(w=>w.archived);content='<h3 class="manage-heading">Programma’s</h3>'+(ps.map(programCard).join("")||'<p class="empty">Geen afgelopen of gearchiveerde programma’s.</p>')+'<h3 class="manage-heading">Workouts</h3>'+(ws.map(workoutCard).join("")||'<p class="empty">Geen gearchiveerde workouts.</p>')}return '<header class="day-header"><h1>Mijn schema’s</h1><div class="row">'+b(uiIcon("settings"),"nav","icon-btn",'aria-label="Instellingen" data-page="settings"')+b(uiIcon("plus"),"schema-add","day-icon",'aria-label="Nieuw schema"')+'</div></header><div class="schema-tabs" role="group" aria-label="Schemabeheer">'+sections.map(([k,n])=>b(n,"schema-tab",k===schemaTab?"on":"",'data-id="'+k+'" aria-pressed="'+(k===schemaTab)+'"')).join("")+'</div>'+content+'<div class="library-shortcut">'+b(uiIcon("library")+'<span><strong>Oefeningenbibliotheek</strong><small>Zoeken, favorieten en eigen oefeningen</small></span>'+uiIcon("chevron"),"library-open","link")+'</div>'}
function managementMenu(kind,e){if(!e)return;const action=kind+"-",attr='data-id="'+h(e.id)+'"';showDialog(e.name,'<div class="action-menu">'+menuAction("edit","Bewerken",action+"edit",attr)+menuAction("copy","Dupliceren",action+"duplicate",attr)+menuAction(e.archived?"restore":"archive",e.archived?"Hervatten":"Archiveren",action+"archive",attr)+menuAction("trash","Verwijderen",action+"delete",attr,true)+'</div>',()=>{});$("dialog-form").querySelector('button[type="submit"]').hidden=true}
function programEdit(p){if(!p)return;showDialog("Programma bewerken",field("Naam","name",p.name,"text","required maxlength=100")+fieldPair(field("Startdatum","start",p.start,"date","required"),field("Duur","weeks",p.weeks,"number","required min=1 max=52"))+'<p class="form-hint">Wijzigt toekomstige, niet uitgevoerde afspraken. Historie en actieve training blijven behouden.</p>',f=>{const name=String(f.get("name")).trim(),start=f.get("start"),weeks=Number(f.get("weeks"));if(!name||!validDate(start)||!Number.isInteger(weeks)||weeks<1||weeks>52){alert("Controleer de programmagegevens.");return}p.name=name;const changed=p.start!==start||p.weeks!==weeks;p.start=start;p.weeks=weeks;if(changed)reconcileProgram(db,p,dateToday(),id);save();render()})}
function editProgramDays(p,wid){const en=p?.entries.find(e=>e.workoutId===wid);if(!en)return;showDialog("Weekdagen wijzigen",weekdayPicker()+'<p class="form-hint">Alleen toekomstige niet uitgevoerde afspraken worden aangepast.</p>',f=>{const days=f.getAll("days").map(Number);if(!days.length){alert("Kies minimaal één weekdag.");return}en.days=days;reconcileProgram(db,p,dateToday(),id,wid);save();render()});for(const input of $("dialog-form").querySelectorAll('[name=days]'))input.checked=en.days.includes(Number(input.value))}

function programMaxWeek(p,events=db.events.filter(e=>e.programId===p.id)){return Math.max(p.weeks,...events.map(e=>Number(e.week)||1))}
function programSchedule(p,events=db.events.filter(e=>e.programId===p.id)){
 const max=programMaxWeek(p,events),start=dateAdd(p.start,(programWeek-1)*7),visible=new Set(visibleEvents(db,dateToday()).map(e=>e.id));
 const weekEvents=events.filter(e=>(Number(e.week)||1)===programWeek).sort((a,b)=>a.date.localeCompare(b.date)||(a.time||"").localeCompare(b.time||""));
 const selector=max<=6?'<div class="program-week-tabs" role="group" aria-label="Week kiezen">'+Array.from({length:max},(_,i)=>b("Week "+(i+1),"program-week-select","program-week-chip "+(i+1===programWeek?"on":""),'data-n="'+(i+1)+'" aria-pressed="'+(i+1===programWeek)+'"')).join("")+'</div>':'<div class="program-long-weeks">'+b(uiIcon("back"),"program-week","quiet icon-btn",'data-n="-1" aria-label="Vorige week" '+(programWeek<=1?"disabled":""))+'<select id="program-week-picker" aria-label="Week kiezen">'+Array.from({length:max},(_,i)=>'<option value="'+(i+1)+'" '+(i+1===programWeek?"selected":"")+'>Week '+(i+1)+' van '+max+'</option>').join("")+'</select>'+b(uiIcon("chevron"),"program-week","quiet icon-btn",'data-n="1" aria-label="Volgende week" '+(programWeek>=max?"disabled":""))+'</div>';
 return '<section class="program-schedule" data-week="'+programWeek+'"><h2>Planning</h2>'+programOverview(p,events)+selector+'<p class="program-week-range" aria-live="polite">'+h(weekRange(start))+'</p><div class="program-timeline">'+(weekEvents.length?weekEvents.map(e=>programTimelineRow(e,visible.has(e.id))).join(""):'<p class="empty">Geen trainingen gepland in deze week.</p>')+'</div></section>';
}
function changeProgramWeek(index,focusAction=null,focusValue=null){
 const p=program(opened);if(page!=="programView"||!p||!Number.isInteger(index)||index<1||index>programMaxWeek(p)||index===programWeek)return false;
 const previous=programWeek;programWeek=index;const old=document.querySelector(".program-schedule"),y=window.scrollY;
 if(!old){render();return true}
 const template=document.createElement("template");template.innerHTML=programSchedule(p);const next=template.content.firstElementChild;old.replaceWith(next);
 if(focusAction==="select")next.querySelector("#program-week-picker")?.focus({preventScroll:true});
 else if(focusAction){const button=next.querySelector('[data-action="'+focusAction+'"][data-n="'+focusValue+'"]:not(:disabled)');(button||next.querySelector('[aria-pressed=true],#program-week-picker'))?.focus({preventScroll:true})}
 if(Math.abs(window.scrollY-y)>1)window.scrollTo(0,y);
 if(!matchMedia("(prefers-reduced-motion: reduce)").matches)next.querySelector(".program-timeline")?.animate?.([{opacity:.75,transform:"translateX("+(index>previous?10:-10)+"px)"},{opacity:1,transform:"translateX(0)"}],{duration:160,easing:"ease-out"});
 return true;
}
function programView(){
 const p=program(opened);if(!p)return schemas();const ev=db.events.filter(e=>e.programId===p.id),stats=programStats(db,p,dateToday()),status=programStatus(p,dateToday()),percent=Math.round(stats.done/Math.max(1,stats.total)*100),max=programMaxWeek(p,ev);
 if(programWeekId!==p.id){programWeekId=p.id;programWeek=Math.max(1,Math.min(max,stats.week||1))}
 programWeek=Math.max(1,Math.min(max,programWeek));
 const statusLabel=({active:"Actief",planned:"Gepland",ended:"Afgelopen",archived:"Gearchiveerd"})[status],end=dateAdd(p.start,p.weeks*7-1);
 const summary='<section class="program-summary program-overview"><div class="row between"><small>'+h(dateLabel(p.start,{day:"numeric",month:"short",year:p.start.slice(0,4)===end.slice(0,4)?undefined:"numeric"})+" – "+dateLabel(end,{day:"numeric",month:"short",year:"numeric"}))+'</small><small class="program-status '+h(status)+'">'+h(statusLabel)+'</small></div><div class="row between"><strong>'+ (status==="planned"?p.weeks+" weken":"Week "+Math.max(1,stats.week)+" van "+p.weeks)+'</strong><small>'+stats.done+'/'+stats.total+' trainingen</small></div><div class="progress" role="progressbar" aria-label="Voltooide trainingen" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+percent+'"><i style="width:'+percent+'%"></i></div></section>';
 const workouts=p.entries.map(en=>{const w=workout(en.workoutId),name=w?.name||"Workout",attr='data-id="'+h(en.workoutId)+'"',body='<div class="manage-icon">'+uiIcon("fitness")+'</div><span class="program-workout-copy"><strong>'+h(name)+'</strong><small>'+h(en.days.map(d=>["Zondag","Maandag","Dinsdag","Woensdag","Donderdag","Vrijdag","Zaterdag"][d]).join(" · "))+'</small></span>';return '<div class="program-workout manage-card">'+(w?b(body,"program-workout-open","program-workout-open",attr+' aria-label="Open workout '+h(name)+'"'):'<div class="program-workout-open">'+body+'</div>')+b(uiIcon("more"),"program-entry-menu","quiet menu-icon",attr+' aria-label="Opties '+h(name)+'"')+'</div>'}).join("");
 return header(p.name,programBack,b(uiIcon("more"),"program-menu","quiet icon-btn program-header-menu",'data-id="'+h(p.id)+'" aria-label="Programmaopties"'))+summary+'<div class="row between section-heading"><h2>Workouts</h2>'+b(uiIcon("plus"),"program-add","icon-btn",'aria-label="Workout toevoegen"')+'</div><div class="program-workouts">'+(workouts||'<p class="empty">Nog geen workouts in dit programma.</p>')+'</div>'+programSchedule(p,ev);
}
const builderClosed=new Set();
let originalDraft;
function newDraft(w){builderClosed.clear();workoutPage=0;draft=w?copy(w):{id:id(),name:"",exercises:[]};removeEmptyDefault(draft);go("builder");syncBuilder();originalDraft=copy(draft)}
function readSetTargets(form,e,i){if(!form.elements["individual"+i]?.checked){delete e.setTargets;return}e.setTargets=Array.from({length:Math.min(30,Math.max(0,e.sets||0))},(_,j)=>{const old=e.setTargets?.[j]||{},get=k=>form.elements["st"+k+i+"_"+j]?.value??old[k]??"";return {reps:get("reps"),kg:e.bodyweight?"":get("kg"),rir:e.mode==="time"?"":get("rir"),rpe:e.mode==="time"?"":get("rpe"),drop:e.mode!=="time"&&!!(form.elements["stdrop"+i+"_"+j]?.checked??old.drop)}})}
function syncBuilder(){if(page!=="builder"||!draft)return;const form=$("builder-form");if(!form)return;draft.name=form.elements.name.value;draft.exercises.forEach((e,i)=>{e.sets=Number(form.elements["sets"+i].value);e.reps=form.elements["reps"+i].value;e.kg=form.elements["kg"+i]?.value??e.kg;e.ea=form.elements["ea"+i].checked;e.rest=Number(form.elements["rest"+i].value);e.bodyweight=form.elements["bw"+i].checked;e.warmupCount=Number(form.elements["warmup"+i].value);e.warmupReps=form.elements["warmreps"+i].value;e.warmupKg=form.elements["warmkg"+i]?.value??"";e.supersetNext=!!form.elements["superset"+i]?.checked;e.mode=form.elements["mode"+i]?.value||"reps";if(e.mode==="time"){e.bodyweight=true;e.ea=false;e.kg="";e.warmupKg=""}e.instructions=form.elements["instructions"+i]?.value||"";readSetTargets(form,e,i)})}
function roundButton(index,set){
 const linked=draft.exercises[index].supersetNext||draft.exercises[index-1]?.supersetNext;
 return b(linked?"Ronde kopiëren":"Set kopiëren","copy-round","quiet",'data-i="'+index+'" data-n="'+set+'"');
}
function individualTargets(e,i){const enabled=Array.isArray(e.setTargets),timed=e.mode==="time";return '<label class="checklabel"><input name="individual'+i+'" type="checkbox" data-target-toggle '+(enabled?"checked":"")+'> Richtwaarden per werkset</label>'+(enabled?'<div class="individual-grid">'+Array.from({length:Math.min(30,Math.max(1,e.sets||1))},(_,j)=>{const s=e.setTargets?.[j]||{},suffix=i+"_"+j;return '<div class="individual-set"><div class="row between"><strong>Set '+(j+1)+'</strong>'+roundButton(i,j)+(j&&!timed?'<label class="checklabel"><input type="checkbox" name="stdrop'+suffix+'" '+(s.drop?"checked":"")+'> Drop</label>':"")+'</div>'+fieldPair(field(timed?"Tijd (sec)":"Reps","streps"+suffix,s.reps||"","text",'placeholder="'+h(e.reps)+'"'),!e.bodyweight?field("Gewicht","stkg"+suffix,s.kg||"","number","min=0 max=2000 step=any"):"")+(!timed?fieldPair(field("RIR","strir"+suffix,s.rir??"","number","min=0 max=10"),field("RPE","strpe"+suffix,s.rpe??"","number","min=0 max=10 step=any")):"")+'</div>'}).join("")+'<p class="form-hint">Leeg = standaard richtwaarde. Drop = vervolgset zonder rust vooraf. RIR/RPE zijn richtwaarden.</p></div>':"")}
function advancedBuilder(e,i){const timed=e.mode==="time";return '<details class="builder-advanced" '+(Array.isArray(e.setTargets)||e.mode&&e.mode!=="reps"?"open":"")+'><summary>Setdetails</summary>'+selectField("Uitvoering","mode"+i,[["reps","Reps"],["amrap","AMRAP (werkelijke reps)"],["time","Op tijd (seconden)"]].map(([v,n])=>'<option value="'+v+'" '+((e.mode||"reps")===v?"selected":"")+'>'+n+'</option>').join(""))+fieldPair(field("Warming-upsets","warmup"+i,e.warmupCount||0,"number","min=0 max=10 required"),field(timed?"Warming-up (sec)":"Warming-up (reps)","warmreps"+i,e.warmupReps||"10","text","required"))+(!e.bodyweight?field("Warming-upgewicht","warmkg"+i,e.warmupKg||"","number","min=0 max=2000 step=any"):"")+individualTargets(e,i)+'<label for="instructions'+i+'">Instructies</label><textarea id="instructions'+i+'" name="instructions'+i+'" rows="2" maxlength="500">'+h(e.instructions||"")+'</textarea></details>'}
const defaultWorkoutPage="Oefeningen";
function workoutPageNames(w){return Array.isArray(w.workoutPages)&&w.workoutPages.length?w.workoutPages:[defaultWorkoutPage]}
let workoutPage=0;
let sessionNewGroup;
function blockStart(list,index){
  while(index>0&&list[index-1].supersetNext)index--;
  return index;
}
function exerciseGroup(exercise,names){
  return names.includes(exercise.workoutGroup)?exercise.workoutGroup:names[0];
}
function removeEmptyDefault(w){
  const names=workoutPageNames(w);
  if(names.length>1&&names[0]===defaultWorkoutPage&&
     !w.exercises.some((_,i)=>exerciseGroup(w.exercises[blockStart(w.exercises,i)],names)===defaultWorkoutPage)){
    w.workoutPages=names.slice(1);
    workoutPage=Math.max(0,workoutPage-1);
  }
}
function workoutPages(list,names,card,editing=false,live=false){
  const groups=names.map(()=>[]);
  list.forEach((exercise,index)=>{
    const first=live?(exercise.pairId?list.find(item=>item.pairId===exercise.pairId):exercise):list[blockStart(list,index)];
    const group=exerciseGroup(first,names);
    groups[names.indexOf(group)].push(card(exercise,index,list));
  });
  const pages=names.map((name,index)=>({name,cards:groups[index]}))
    .filter(({cards})=>editing||!list.length||cards.length);
  if(!pages[workoutPage])workoutPage=0;
  const dots=pages.length>1?'<div class="workout-dots" role="group" aria-label="Workoutpagina’s">'+
    pages.map(({name},index)=>b('<span aria-hidden="true"></span>',"workout-page","workout-dot",
      'data-n="'+index+'" aria-label="'+h(name)+'" aria-pressed="'+(index===workoutPage)+'"')).join("")+'</div>':"";
  return '<div class="workout-pages">'+dots+pages.map(({name,cards},index)=>
    '<div class="workout-page stack" data-workout-page="'+index+'" data-workout-name="'+h(name)+'" '+(index===workoutPage?"":"hidden")+'>'+
    (editing?'<div class="builder-page-heading"><h2 class="workout-page-name">'+h(name)+'</h2>'+b(uiIcon("more"),"workout-page-menu","quiet builder-page-menu",'aria-label="Pagina-instellingen"')+'</div>':name===defaultWorkoutPage&&pages.length===1?"":'<h2 class="workout-page-name">'+h(name)+'</h2>')+
    (cards.join("")||'<p class="empty">Geen oefeningen in deze groep.</p>')+'</div>').join("")+'</div>';
}
function lightFeedback(ms=8){feedback(typeof navigator.vibrate==="function"?navigator.vibrate.bind(navigator):null,ms)}
function selectWorkoutPage(index,feedback=false){
  if(index===workoutPage)return;
  const panel=document.querySelector(".workout-pages");
  if(!panel?.querySelector('[data-workout-page="'+index+'"]'))return;
  const previous=workoutPage;
  workoutPage=index;
  panel.querySelectorAll("[data-workout-page]").forEach(node=>{
    const next=Number(node.dataset.workoutPage)===index,changed=node.hidden&&next;
    node.classList.remove("page-enter","page-forward","page-backward");node.hidden=!next;
    if(changed)node.classList.add(index>previous?"page-forward":"page-backward");
  });
  if(feedback&&previous!==index)lightFeedback();
  panel.querySelectorAll('[data-action="workout-page"]').forEach(node=>node.setAttribute("aria-pressed",Number(node.dataset.n)===index));
  if(previous!==index&&page==="training"){activeCell=null;updateAccessory()}
  if(panel.getBoundingClientRect().top<0)panel.scrollIntoView({block:"start"});
}
function workoutGroupControl(index){
  const list=draft.exercises,start=blockStart(list,index),names=workoutPageNames(draft),group=exerciseGroup(list[start],names);
  const options=names.map(name=>'<option '+(name===group?"selected":"")+'>'+h(name)+'</option>').join("");
  const linked=start!==index||list[index].supersetNext;
  const next=list[index+1];
  return selectField(linked?"Pagina voor dit blok":"Pagina","workoutGroup"+index,options)+
    (next?'<label class="checklabel"><input type="checkbox" name="superset'+index+'" '+(list[index].supersetNext?"checked":"")+
    '> Superset of circuit met '+h(next.name)+'</label>':"");
}
function canRemoveWorkoutPage(){
  const names=workoutPageNames(draft),name=names[workoutPage],list=draft.exercises;
  return names.length>1&&!list.some((_,index)=>exerciseGroup(list[blockStart(list,index)],names)===name);
}
function builder(){return header("Training bewerken","schemas")+'<form id="builder-form" data-form="builder" class="stack">'+field("Naam training","name",draft.name,"text","required maxlength=100")+workoutPages(draft.exercises,workoutPageNames(draft),(e,i)=>builderCard(e,i),true)+'<div class="builder-dock" role="group" aria-label="Workout bewerken">'+b(uiIcon("plus")+'<span>Oefening</span>',"library-pick","outline builder-add",'aria-label="Oefening toevoegen"')+'<button class="primary" type="submit">Opslaan</button></div></form>'}
function builderSummary(e){return [e.sets+" sets",e.reps+" "+(e.mode==="time"?"sec":"reps"),!e.bodyweight&&e.kg!==""&&e.kg!=null?e.kg+" kg":"",e.rest+" sec rust"].filter(Boolean).join(" · ")}
function builderCard(e,i){return '<section class="card builder-card" data-order="'+i+'"><div class="builder-card-tools">'+b("⠿","drag-handle","drag-handle",'data-i="'+i+'" aria-label="Versleep oefening"')+b(uiIcon("more"),"builder-exercise-menu","quiet builder-exercise-menu",'data-i="'+i+'" aria-label="Oefeningopties"')+'</div><details class="builder-fold" data-builder-index="'+i+'" '+(!builderClosed.has(e.id)?"open":"")+'><summary><span class="builder-summary-name">'+h(e.name)+'</span><small data-builder-summary>'+h(builderSummary(e))+'</small></summary><div class="inside stack"><div class="formrow"><div>'+field("Sets","sets"+i,e.sets,"number","required min=1 max=30")+'</div><div>'+field(e.mode==="time"?"Tijd (sec)":"Reps","reps"+i,e.reps,"text","required")+'</div><div>'+(!e.bodyweight?field("Gewicht","kg"+i,e.kg,"number","min=0 max=2000 step=any"):"")+'</div></div><label class="checklabel"><input name="ea'+i+'" type="checkbox" '+(e.ea?"checked":"")+'> Per zijde (ea)</label><label class="checklabel"><input name="bw'+i+'" data-bodyweight type="checkbox" '+(e.bodyweight?"checked":"")+'> Eigen lichaamsgewicht</label>'+field("Rusttijd","rest"+i,e.rest,"number","required min=0 max=900")+workoutGroupControl(i)+advancedBuilder(e,i)+(e.equipment==="Dumbbell"?'<small>Gewicht per dumbbell</small>':"")+'</div></details></section>'}
function libraryMatches(){const list=filterLibrary(allLibrary(),filters.q,filters.m,filters.e);return orderedLibrary(favoriteOnly?list.filter(x=>db.favorites.includes(x.id)):list,db.favorites,db.recent)}
function filterCount(){return Number(!!filters.m)+Number(!!filters.e)+Number(favoriteOnly)}
function libraryView(){
 const matches=libraryMatches(),count=filterCount();
 return header("Oefeningen",libraryReturn==="history"?"historyEditor":libraryReturn==="session"?"training":libraryReturn?"builder":"schemas")+'<div class="stack"><div class="library-search-row"><input id="search" aria-label="Zoek oefening" placeholder="Zoek een oefening..." value="'+h(filters.q)+'">'+b(uiIcon("filter")+(count?'<span class="filter-count">'+count+'</span>':""),"library-filters","quiet library-filter-button",'aria-label="Filters" aria-controls="library-filters" aria-expanded="'+libraryFiltersOpen+'"')+'</div><div id="library-filters" class="library-filter-panel stack" '+(libraryFiltersOpen?"":"hidden")+'><div class="row"><div class="grow"><label for="muscle">Spiergroep</label><select id="muscle">'+options([...new Set(allLibrary().map(e=>e.muscle))].sort(),filters.m,"Alle")+'</select></div><div class="grow"><label for="equipment">Apparatuur</label><select id="equipment">'+options([...new Set(allLibrary().map(e=>e.equipment))].sort(),filters.e,"Alle")+'</select></div></div><div class="row between">'+b(favoriteOnly?"★ Favorieten":"☆ Favorieten","favorites-filter",favoriteOnly?"quiet selected":"quiet",'aria-pressed="'+favoriteOnly+'"')+b("Filters wissen","filter-clear","quiet")+'</div></div><div class="row between"><small id="match-count">'+matches.length+' oefeningen</small>'+b(uiIcon("plus")+" Eigen oefening","library-custom","quiet library-custom-link")+'</div><div id="library-results">'+libraryRows(matches)+'</div></div>';
}
function libraryRows(matches){return matches.map(e=>'<div class="card inside library-row" style="margin-bottom:5px">'+b('<div class="row between"><div><h3>'+h(e.name)+'</h3><small>'+h(e.muscle)+' · '+h(e.equipment)+'</small></div><span style="color:var(--orange)">'+(libraryReturn?"+":uiIcon("chevron"))+'</span></div>',libraryReturn?"exercise-pick":"exercise-detail","link",'data-id="'+h(e.id)+'"')+b(db.favorites.includes(e.id)?"★":"☆","favorite-toggle","favorite-star",'data-id="'+h(e.id)+'" aria-label="Favoriet" aria-pressed="'+db.favorites.includes(e.id)+'"')+'</div>').join("")||'<p class="empty">Geen oefeningen gevonden.</p>'}
function exerciseDetail(){const e=allLibrary().find(x=>x.id===detailExerciseId);if(!e)return libraryView();const x=getExerciseDetail(e.id),fav=db.favorites.includes(e.id),attr='data-id="'+h(e.id)+'"';const metadata='<section class="manage-card exercise-meta"><div class="row between"><div class="grow"><small>Bibliotheek · '+h(e.muscle)+'</small><h2>'+h(e.name)+'</h2></div>'+b(fav?"★":"☆","favorite-toggle","favorite-star",attr+' aria-label="Favoriet" aria-pressed="'+fav+'"')+'</div><div class="exercise-facts"><div><small>'+(x?"Primair":"Spiergroep")+'</small><strong>'+h(x?.primary||e.muscle)+'</strong></div><div><small>Secundair</small><strong>'+h(x?.secondary||"Nog niet beschreven")+'</strong></div><div><small>Materiaal</small><strong>'+h(x?.equipment||e.equipment)+'</strong></div></div></section>';const progress=b(uiIcon("progress")+" Bekijk je progressie","progress-open","outline full text-icon",attr);if(!x)return header(e.name,"libraryView")+metadata+'<div class="empty empty-card">'+uiIcon("info")+'<p>Voor deze oefening is nog geen gecontroleerde uitleg of beeldmateriaal beschikbaar.</p><small>Je kunt de oefening gewoon blijven gebruiken in je trainingen.</small></div>'+progress;const poses=x.poses.length?'<section class="manage-card exercise-visual"><h2>Beweging</h2><div class="exercise-poses '+(x.poses.length===1?"single":"")+'">'+x.poses.map(p=>'<figure><img src="./'+h(p.file)+'" alt="'+h(e.name+" — "+p.label)+'" decoding="async" loading="lazy"><figcaption>'+h(p.label)+'</figcaption></figure>').join("")+'</div>'+(x.note?'<p class="form-hint">'+h(x.note)+'</p>':"")+'<small>Illustraties: Everkinetic (Greg Priday) · <a href="'+h(x.artSource)+'" target="_blank" rel="noopener noreferrer">Bron</a> · <a href="'+h(x.artLicense)+'" target="_blank" rel="noopener noreferrer">CC BY-SA 4.0</a> · ongewijzigd</small></section>':'<p class="empty empty-card">Nog geen gecontroleerde illustratie beschikbaar.</p>';const video=x.video?'<a class="exercise-video outline full text-icon" href="'+h(x.video)+'" target="_blank" rel="noopener noreferrer">'+uiIcon("play")+' Bekijk instructievideo ('+h(x.videoLabel||"NASM")+')</a><small class="exercise-online">Externe video · internet nodig</small>'+(x.videoNote?'<small class="form-hint">'+h(x.videoNote)+'</small>':"")+'':'<p class="form-hint">Nog geen gecontroleerde directe videolink beschikbaar.</p>';return header(e.name,"libraryView")+metadata+poses+video+'<section class="manage-card exercise-instruction"><h2>Uitvoering</h2><ol>'+x.steps.map(s=>'<li>'+h(s)+'</li>').join("")+'</ol></section><section class="manage-card exercise-instruction"><h2>'+uiIcon("info")+' Aandachtspunten</h2><ul>'+x.tips.map(s=>'<li>'+h(s)+'</li>').join("")+'</ul><small>Beweeg gecontroleerd en stop bij pijn. Dit is algemene techniekinfo, geen persoonlijke beoordeling.</small></section><section class="manage-card"><h2>Alternatieve oefeningen</h2><small>Vergelijkbare opties, niet automatisch een vervanging in je schema.</small><div class="exercise-alternatives">'+x.alternatives.map(id=>{const alt=allLibrary().find(a=>a.id===id);return alt?b('<span>'+h(alt.name)+'</span>'+uiIcon("chevron"),"exercise-detail","menu-action",'data-id="'+h(id)+'"'):""}).join("")+'</div></section>'+progress+'<p class="exercise-credit">Techniekreferentie: <a href="'+h(x.source)+'" target="_blank" rel="noopener noreferrer">'+h(x.sourceLabel||"NASM")+'</a> · Nederlandse samenvatting, geen onafhankelijke trainerreview. <a href="./LICENSES.md" target="_blank" rel="noopener noreferrer">Materiaal en licenties</a>.</p>'}
function returnToLibrary(){go("libraryView",true);window.scrollTo(0,libraryScroll);const row=[...document.querySelectorAll('[data-action="exercise-detail"]')].find(b=>b.dataset.id===libraryFocusId);row?.focus({preventScroll:true})}
function updateFilters(){const matches=libraryMatches();$("library-results").innerHTML=libraryRows(matches);$("match-count").textContent=matches.length+" oefeningen";const button=document.querySelector('[data-action="library-filters"]');if(button){const count=filterCount(),badge=button.querySelector(".filter-count");if(count){if(badge){if(badge.textContent!==String(count))badge.textContent=count}else button.insertAdjacentHTML("beforeend",'<span class="filter-count">'+count+'</span>')}else badge?.remove()}}
function chooseExercise(e){if(libraryReturn==="history"){const list=historyDraft?.exercises;if(list){const item=sessionExercise(e,id());item.logs=[{reps:"",kg:"",done:false}];item.sets=1;if(historyReplace<0)list.push(item);else{unlinkPair(list,list[historyReplace]?.pairId);list[historyReplace]=item}}historyReplace=-1;libraryReturn=false;go("historyEditor",true);return}db.recent=[e.id,...db.recent.filter(x=>x!==e.id)].slice(0,20);if(libraryReturn==="session"){const list=db.active?.exercises;if(list){const item=sessionExercise(e,id());item.workoutGroup=sessionReplace<0?sessionNewGroup:list[sessionReplace]?.workoutGroup;if(sessionReplace<0)list.push(item);else changeSessionExercise(list,sessionReplace,item)}sessionReplace=-1;libraryReturn=false;save();go("training",true);return}if(!draft)return;draft.exercises.push({id:id(),exerciseId:e.id,name:e.name,equipment:e.equipment,muscle:e.muscle,sets:3,reps:"6–10",kg:"",ea:false,bodyweight:e.equipment==="Bodyweight",rest:90,workoutGroup:workoutPageNames(draft)[workoutPage]});save();libraryReturn=false;go("builder",true)}
function workoutDisplayName(w){return w?.name==="Voorbeeldworkout · 3 pagina’s"&&(w.samplePages||workout(w.workoutId)?.samplePages)?"Voorbeeldworkout":w?.name||""}
function preview(){const ev=opened?.eventId?event(opened.eventId):null,w=ev?eventTemplate(ev):workout(opened?.workoutId);if(!w)return schemas();return header(workoutDisplayName(w),previewBack)+'<p class="muted workout-summary">'+w.exercises.length+' oefeningen · '+w.exercises.reduce((a,e)=>a+e.sets,0)+' sets</p>'+workoutPages(snapshot(w),workoutPageNames(w),(e,i,list)=>exerciseCard(e,i,w.exercises.length,false,list))+'<div class="preview-dock" role="group" aria-label="Workoutacties">'+b("Bewerken","workout-edit","outline",'data-id="'+w.id+'"')+b("Start training","start","primary")+'</div>'}
function hasTrainingDetails(e,members=[]){return !!(e.instructions||members.length>1||e.logs.some(s=>{const x=setTarget(e,s);return x.rir!=null&&x.rir!==""||x.rpe!=null&&x.rpe!==""}))}
function trainingDetails(e,members=[]){const rows=e.logs.map((s,j)=>{const x=setTarget(e,s),parts=[];if(x.rir!=null&&x.rir!=="")parts.push("RIR "+h(x.rir));if(x.rpe!=null&&x.rpe!=="")parts.push("RPE "+h(x.rpe));return parts.length?'<div class="row between line"><span>Set '+setLabel(e,s,j)+'</span><span>'+parts.join(" · ")+'</span></div>':""}).join("");showDialog(e.name,(e.instructions?'<p class="exercise-instructions">'+h(e.instructions)+'</p>':"")+(members.length>1?'<p class="form-hint">Trainingsblok: '+h(members.map(x=>x.name).join(" / "))+'</p>':"")+(rows?'<h3>Optionele richtwaarden</h3>'+rows:""),()=>{});const form=$("dialog-form");form.querySelector('button[type="submit"]').hidden=true;form.querySelector('.dialog-cancel').textContent="Sluiten"}
function exerciseCard(e,i,total,live,list=null){
 const members=circuitMembers(live?db.active.exercises:list||[],e),partner=members.length>1;
 if(live&&e.skipped)return '<section class="card skipped-card"><div class="inside row between"><div><small>Overgeslagen</small><h3>'+h(e.name)+'</h3></div>'+b("Herstellen","session-skip","quiet",'data-i="'+i+'"')+'</div></section>';
 const label=partner?'<span class="pair-tag">'+(members.length>3?"Circuit":members.length===3?"Triset":"Superset")+'</span>':"";
 let rows=e.logs.map((s,j)=>{const attrs='data-ex="'+i+'" data-set="'+j+'"',unit=e.mode==="time"?"sec":e.ea?"reps ea":"reps",target=setTarget(e,s),targetReps=e.mode==="amrap"&&!s.warmup?"AMRAP":target.reps,targetKg=target.kg;return '<div class="set '+(e.bodyweight?"bodyweight ":"")+(s.warmup?"warmup ":"")+(s.done?"set-complete":"")+'"><span class="set-number">'+setLabel(e,s,j)+(target.drop?'<span class="drop-indicator" title="Dropset">D</span>':"")+'</span><div class="field"><input aria-label="'+h(e.name)+' set '+(j+1)+' '+unit+'" inputmode="numeric" '+attrs+' data-field="reps" value="'+h(s.reps)+'" placeholder="'+h(targetReps)+'" '+(!live||s.done?"disabled":"")+'><span class="unit">'+unit+'</span></div>'+(!e.bodyweight?'<div class="field"><input aria-label="'+h(e.name)+' set '+(j+1)+' kg" inputmode="decimal" '+attrs+' data-field="kg" value="'+h(s.kg)+'" placeholder="'+h(targetKg||"–")+'" '+(!live||s.done?"disabled":"")+'><span class="unit">kg</span></div>':"")+'<button type="button" class="check '+(s.done?"done":"")+'" '+attrs+' data-action="check" aria-label="Set '+(j+1)+(s.done?" ongedaan maken":" afvinken")+'" aria-pressed="'+s.done+'" '+(!live?"disabled":"")+'><span>'+(s.done?"✓":"")+'</span></button>'+'</div>'}).join("");
 return '<section class="card workout-card" '+(live?'data-session-index="'+i+'"':"")+'><div class="intro row between"><div><small class="workout-card-meta">Oefening '+(i+1)+'/'+total+' · <span class="workout-set-count">'+(live?e.logs.filter(s=>s.done).length+'/':'')+e.logs.length+' sets</span> '+label+'</small><h2>'+h(e.name)+'</h2>'+(e.equipment==="Dumbbell"&&!e.bodyweight?'<small>kg per dumbbell</small>':"")+'</div>'+(live?b(uiIcon("more"),"session-options","session-options",'data-i="'+i+'" aria-label="Oefening aanpassen"'):hasTrainingDetails(e,members)?b(uiIcon("info"),"training-details","session-options",'data-i="'+i+'" aria-label="Instructies en richtwaarden"'):"")+'</div>'+'<div class="set-columns '+(e.bodyweight?"bodyweight":"")+'" aria-hidden="true"><span>Set</span><span>'+(e.mode==="time"?"Sec":e.ea?"Reps ea":"Reps")+'</span>'+(!e.bodyweight?'<span>Kg</span>':"")+'<span></span></div>'+rows+(live?'<div class="set-actions"><div class="apply-slot" data-apply-slot="'+i+'"></div>'+b(uiIcon("plus"),"extra-set","quiet extra-set",'data-i="'+i+'" aria-label="Set toevoegen" title="Set toevoegen"')+b(uiIcon("minus"),"remove-set-menu","quiet set-remove",'data-i="'+i+'" aria-label="Set verwijderen" title="Set verwijderen" '+(e.logs.length<=1||e.logs.every(s=>s.done)?"disabled":""))+'</div>'+inlineHistory(e):"")+'</section>';
}
function historyTable(row){let sets=row.sets;return '<table><thead><tr><th></th>'+sets.map(s=>'<th>'+(s.warmup?'Warming-up ':'Set ')+s.index+'</th>').join("")+'</tr></thead><tbody><tr><th>'+(row.mode==='time'?'Sec':'Reps'+(row.ea?' ea':''))+'</th>'+sets.map(s=>'<td>'+h(s.reps)+'</td>').join("")+'</tr>'+(!row.bodyweight?'<tr><th>Kg</th>'+sets.map(s=>'<td>'+h(s.kg)+'</td>').join("")+'</tr>':"")+'</tbody></table>'}
function inlineHistory(e){const rows=priorSessions(db.history,e.exerciseId,db.active?.id);return '<div class="history">'+(rows.length?'<div class="row between"><span>Vorige training · '+fmt(rows[0].date)+'</span>'+b(uiIcon("history"),"history-toggle","quiet",'data-id="'+h(e.id)+'" aria-label="Oudere prestaties" aria-expanded="'+expanded.has(e.id)+'"')+'</div>'+historyTable(rows[0])+(expanded.has(e.id)?rows.slice(1).map(row=>'<div class="line">'+fmt(row.date)+historyTable(row)+'</div>').join("")||'<small>Geen oudere sessies.</small>':""):'<small>Nog geen eerdere prestaties.</small>')+'</div>'}
function jumpToNextSet(){
 const next=nextTrainingSet(db.active.exercises);
 if(!next){document.querySelector('[data-action="finish"]').focus();return}
 const input=document.querySelector('[data-session-index="'+next.index+'"] [data-field="reps"][data-set="'+next.set+'"]');
 if(!input)return;
 const panel=input.closest("[data-workout-page]");
 if(panel.hidden)selectWorkoutPage(Number(panel.dataset.workoutPage),true);
 input.focus({preventScroll:true});
 input.scrollIntoView({block:"center",behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"instant":"smooth"});
}
function training(){let a=db.active;if(!a)return today();let all=a.exercises.filter(e=>!e.skipped).flatMap(e=>e.logs),done=all.filter(s=>s.done).length;return '<div class="training-sticky">'+header(workoutDisplayName(a),trainingBack,b(uiIcon("more"),"training-menu","quiet training-menu",'aria-label="Trainingopties"'))+'<div class="row between training-status"><small id="training-count">'+done+'/'+all.length+' sets · '+Math.round(done/Math.max(1,all.length)*100)+'%</small><button type="button" class="quiet next-work" data-action="next-work">Volgende set</button><span id="elapsed" class="muted"></span></div><div class="progress" role="progressbar" aria-label="Sets voltooid" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+Math.round(done/Math.max(1,all.length)*100)+'"><i style="width:'+(done/Math.max(1,all.length)*100)+'%"></i></div></div>'+(prNotice&&Date.now()<prUntil?'<div class="pr-notice" role="status"><strong>Nieuw persoonlijk record</strong><small>'+h(prNotice)+'</small></div>':"")+workoutPages(a.exercises,workoutPageNames(a),(e,i)=>exerciseCard(e,i,a.exercises.length,true),false,true)+'<div class="training-dock" role="group" aria-label="Trainingsacties">'+b(uiIcon("plus")+'<span>Oefening</span>',"session-add","outline training-add",'aria-label="Oefening toevoegen"')+b("Afronden","finish","primary",'aria-label="Training afronden"')+'</div><div class="rest-dock" id="rest-dock"><div><small>Rusttijd</small><strong id="timer" class="timer">00:00</strong></div>'+b("+15 sec","rest-extend","quiet")+b("Overslaan","rest-skip","quiet")+'</div>'}
function tick(){
 if(prNotice&&Date.now()>=prUntil){prNotice="";document.querySelector(".pr-notice")?.remove()}
 const el=$("timer"),elapsedEl=$("elapsed");if(!el||!elapsedEl||!db.active)return;
 const left=Math.max(0,Math.ceil(((db.active.restUntil||0)-Date.now())/1000)),elapsed=Math.max(0,Math.floor((Date.now()-db.active.started)/1000));
 const clock=n=>Math.floor(n/60)+":"+String(n%60).padStart(2,"0"),rest=clock(left),time=clock(elapsed),dock=$("rest-dock");
 if(el.textContent!==rest)el.textContent=rest;if(elapsedEl.textContent!==time)elapsedEl.textContent=time;
 if(dock&&dock.hidden!==(left===0))dock.hidden=left===0;
}
function startTraining(){prNotice="";trainingBack=previewBack==="agenda"?"agenda":"today";if(opened?.eventId&&db.history.some(x=>x.eventId===opened.eventId)){alert("Deze training is al afgerond.");return}if(db.active){go("training");return}const ev=opened.eventId?event(opened.eventId):null,w=ev?eventTemplate(ev):workout(opened.workoutId);if(!w||!w.exercises.length)return;db.active={id:id(),type:"fitness",eventId:ev?.id||null,workoutId:w.id,name:w.name,date:dateToday(),started:Date.now(),restUntil:0,workoutPages:[...workoutPageNames(w)],exercises:snapshot(w)};save();lightFeedback(12);go("training")}
function focusNext(){if(!activeCell||!db.active)return;const n=nextInput(db.active.exercises,activeCell.ex,activeCell.set,activeCell.field);if(n){const target=document.querySelector('input[data-ex="'+n.ex+'"][data-set="'+n.set+'"][data-field="'+n.field+'"]:not([disabled])');const panel=target?.closest("[data-workout-page]");if(panel?.hidden)selectWorkoutPage(Number(panel.dataset.workoutPage));target?.focus()}else document.activeElement?.blur()}
function detachAccessory(){const el=$("accessory");el.hidden=true;if(el.parentElement!==document.body)document.body.append(el)}
function updateAccessory(){
 const pinned=page==="coach"&&pinnedHistory();
 const el=$("accessory"),v=window.visualViewport,offset=v?Math.max(0,v.offsetTop):0,bottom=v?Math.max(0,window.innerHeight-v.height-v.offsetTop):0,keyboard=!!v&&isKeyboardOpen({layoutHeight:window.innerHeight,visualHeight:v.height,offsetTop:v.offsetTop,scale:v.scale,editing:!!document.activeElement?.matches("input:not([type=checkbox]):not([type=radio]),textarea,[contenteditable=true]")});
 const style=document.documentElement.style,props={"--fm-viewport-top":offset+"px","--fm-viewport-bottom":bottom+"px","--fm-viewport-height":(v?.height||window.innerHeight)+"px"};
 for(const [name,value] of Object.entries(props))if(style.getPropertyValue(name)!==value)style.setProperty(name,value);
 const editing=page==="training"&&!!activeCell,log=editing&&db.active?.exercises[activeCell.ex]?.logs[activeCell.set];
 const slot=log&&!log.done&&!$("dialog").open?document.querySelector('[data-apply-slot="'+activeCell.ex+'"]'):null;
 if(slot&&!slot.closest("[data-workout-page]")?.hidden){
   if(el.parentElement!==slot)slot.append(el);
   el.hidden=false;el.querySelector('[data-action="apply"]').disabled=activeCell.field==="reps"?!validReps(log.reps):!validKg(log.kg);
 }else detachAccessory();
 const hide=editing||keyboard;
 $("nav").classList.toggle("nav-keyboard-hidden",keyboard);
 if(page==="training"){$("rest-dock")?.classList.toggle("typing",hide);document.querySelector(".training-dock")?.classList.toggle("typing",hide)}
 document.querySelector(".builder-dock")?.classList.toggle("typing",keyboard);
 $("app").classList.toggle("keyboard-open",keyboard);
 if(pinned)pinned.scrollTop=pinned.scrollHeight;
 if(keyboard&&!editing&&page!=="coach")revealFocusedField(document.activeElement,v);
}
let viewportFrame=0;
function scheduleViewport(){if(viewportFrame)return;viewportFrame=requestAnimationFrame(()=>{viewportFrame=0;updateAccessory()})}
function refreshTrainingProgress(){
 const all=db.active.exercises.filter(x=>!x.skipped).flatMap(x=>x.logs),done=all.filter(x=>x.done).length,percent=Math.round(done/Math.max(1,all.length)*100),bar=document.querySelector(".training-sticky [role=progressbar]");
 $("training-count").textContent=done+"/"+all.length+" sets · "+percent+"%";bar.setAttribute("aria-valuenow",String(percent));bar.firstElementChild.style.width=(done/Math.max(1,all.length)*100)+"%";
}
function replaceTrainingCard(i){
 const card=document.querySelector('[data-session-index="'+i+'"]'),e=db.active?.exercises[i];
 if(!card||!e){render();return}
 const y=window.scrollY;if(card.contains($("accessory"))){activeCell=null;detachAccessory()}
 const template=document.createElement("template");template.innerHTML=exerciseCard(e,i,db.active.exercises.length,true);
 card.replaceWith(template.content);refreshTrainingProgress();updateAccessory();tick();
 if(Math.abs(window.scrollY-y)>1)window.scrollTo(0,y);
}
function refreshTrainingHistory(eid){
 const i=db.active?.exercises.findIndex(e=>e.id===eid),old=document.querySelector('[data-session-index="'+i+'"] .history');
 if(i==null||i<0||!old){render();return}
 const template=document.createElement("template");template.innerHTML=inlineHistory(db.active.exercises[i]);old.replaceWith(template.content);
}
function refreshBuilderCard(i){
 const old=document.querySelector('.builder-card[data-order="'+i+'"]'),e=draft?.exercises[i];
 if(!old||!e){render();return}
 const y=window.scrollY,focus=document.activeElement,name=old.contains(focus)?focus.name:null,advanced=old.querySelector(".builder-advanced")?.open,open=old.querySelector(".builder-fold")?.open;
 const template=document.createElement("template");template.innerHTML=builderCard(e,i);
 const next=template.content.firstElementChild;next.querySelector(".builder-advanced").open=!!advanced;next.querySelector(".builder-fold").open=!!open;
 old.replaceWith(next);
 if(name){const field=$("builder-form").elements[name];if(field&&!field.disabled&&field.getClientRects().length)field.focus({preventScroll:true})}
 if(Math.abs(window.scrollY-y)>1)window.scrollTo(0,y);
 updateAccessory();
}
function mark(exi,si,accept=false,reps=""){const e=db.active.exercises[exi];if(!e||e.skipped)return;const result=confirmSet(e,si,accept,reps);if(result.status==="confirm"){let s=e.logs[si],target=setTarget(e,s),range=repRange(target.reps),targetKg=target.kg,needsActual=!s.reps&&(e.mode==="amrap"||e.mode==="time"||!range||range.min!==range.max),needsKg=!e.bodyweight&&!s.kg&&!validKg(targetKg);if(needsKg){alert("Vul eerst het werkelijke gewicht in.");return}showDialog("Richtwaarden gebruiken?",'<p>Neem de ontbrekende richtwaarden over als werkelijke prestatie.</p>'+(!s.reps?(needsActual?field(e.mode==="time"?"Werkelijke tijd (sec)":"Werkelijke reps","actual","", "number","required min=1 max=999"):'<p>'+range.min+' reps'+(e.ea?" ea":"")+'</p>'):"")+(!e.bodyweight&&!s.kg?'<p>'+h(targetKg)+' kg</p>':""),f=>{mark(exi,si,true,f.get("actual")||"")});return}if(result.status==="invalid"){alert("Vul geldige werkelijke reps en kg in.");return}if(result.status==="checked"){const records=liveRecords(db.history,db.active,exi,si);if(records.length){prNotice=e.name+" · "+records.map(x=>amount(x.value)+" "+(x.metric==="1RM"?"kg geschatte 1RM":x.metric)).join(" · ");prUntil=Date.now()+7000}db.active.restUntil=Date.now()+restAfterSet(db.active.exercises,exi,si)*1000;lightFeedback(12)}save();activeCell=null;refreshMarkedSet(exi,si)}
function refreshMarkedSet(exi,si){
 const e=db.active?.exercises[exi],s=e?.logs[si],card=document.querySelector('[data-session-index="'+exi+'"]'),check=card?.querySelector('[data-action="check"][data-set="'+si+'"]'),row=check?.closest(".set");
 if(!row||!s){render();return}
 if(document.activeElement?.matches("input[data-field]"))document.activeElement.blur();
 row.classList.toggle("set-complete",s.done);row.querySelectorAll("input[data-field]").forEach(input=>{input.value=s[input.dataset.field];input.disabled=s.done});
 check.classList.toggle("done",s.done);check.setAttribute("aria-pressed",String(s.done));check.setAttribute("aria-label","Set "+(si+1)+(s.done?" ongedaan maken":" afvinken"));check.firstElementChild.textContent=s.done?"✓":"";
 card.querySelector(".workout-set-count").textContent=e.logs.filter(x=>x.done).length+"/"+e.logs.length+" sets";
 card.querySelector('[data-action="remove-set-menu"]').disabled=e.logs.length<=1||e.logs.every(x=>x.done);
 refreshTrainingProgress();
 if(prNotice&&Date.now()<prUntil){let notice=document.querySelector(".pr-notice");if(!notice){document.querySelector(".training-sticky").insertAdjacentHTML("afterend",'<div class="pr-notice" role="status"><strong>Nieuw persoonlijk record</strong><small></small></div>');notice=document.querySelector(".pr-notice")}notice.querySelector("small").textContent=prNotice}
 updateAccessory();tick();
}
function rpeField(value=""){return field("Sessie-RPE (optioneel, 0–10)","rpe",value,"number","min=0 max=10 step=any")+'<p class="form-hint">0 = rust · 10 = maximaal zwaar. Laat leeg indien onbekend.</p>'}
function finish(){const a=db.active,all=a.exercises.filter(e=>!e.skipped).flatMap(e=>e.logs),done=all.filter(s=>s.done).length;if(!done){alert("Vink ten minste één set af.");return}showDialog("Training afronden",'<p>'+done+'/'+all.length+' sets voltooid.</p>'+field("Werkelijke duur (minuten)","minutes",Math.max(1,Math.round((Date.now()-a.started)/60000)),"number","required min=1 max=1440")+field("Datum","date",a.date,"date","required")+rpeField()+'<label for="note">Notitie</label><textarea id="note" name="note" rows="2"></textarea>',f=>{db.history.push({...a,finished:Date.now(),date:f.get("date"),minutes:Number(f.get("minutes")),note:f.get("note"),rpe:validRpe(f.get("rpe"))?Number(f.get("rpe")):null});db.active=null;selected=f.get("date");week=monday(selected);save();go(trainingBack==="agenda"||selected!==dateToday()?"agenda":"today")})}
function history(){return header("Trainingshistorie","progress")+b(uiIcon("plus")+" Training registreren","history-new","outline full text-icon")+'<div class="history-list">'+db.history.slice().sort((a,b)=>b.date.localeCompare(a.date)||(b.finished||0)-(a.finished||0)).map(x=>'<section class="manage-card history-item">'+b('<div class="manage-icon '+h(x.type)+'">'+uiIcon(x.type)+'</div><div class="grow"><small>'+h(dateLabel(x.date,{weekday:"short",day:"numeric",month:"short",year:"numeric"}))+'</small><h2>'+h(x.name)+'</h2><small>'+h(types[x.type])+' · '+x.minutes+' min</small></div>'+uiIcon("chevron"),"history-open","link history-row",'data-id="'+h(x.id)+'"')+'</section>').join("")+'</div>'+(db.history.length?"":'<div class="empty empty-card">'+uiIcon("history")+'<p>Nog geen afgeronde activiteiten.</p></div>')}
function historyDetail(){let x=db.history.find(s=>s.id===detailId);if(!x)return history();return header(x.name,historyBack)+'<section class="manage-card history-summary"><small>'+h(dateLabel(x.date,{weekday:"long",day:"numeric",month:"long",year:"numeric"}))+'</small><div class="manage-stats"><div><small>Duur</small><strong>'+x.minutes+' min</strong></div><div><small>Sessie-RPE</small><strong>'+(validRpe(x.rpe)?h(x.rpe)+"/10":"—")+'</strong></div></div>'+b(uiIcon("edit")+" Bewerken","history-edit","outline full text-icon")+'</section>'+(x.exercises||[]).map(e=>'<section class="card history-result"><div class="head">'+h(e.name)+'</div><div class="inside">'+(e.skipped?'<p class="muted">Overgeslagen</p>':e.logs.map((s,i)=>'<div class="row between line history-result-row"><span>'+(s.warmup?"Warming-up ":"Set ")+setLabel(e,s,i)+'</span><strong>'+(s.done?h(s.reps)+(e.mode==='time'?' sec':' reps'+(e.ea?' ea':''))+(e.bodyweight?"":" · "+h(s.kg)+" kg"):"Niet voltooid")+'</strong><span class="history-result-status">'+(s.done?uiIcon("check"):"—")+'</span></div>').join(""))+'</div></section>').join("")+(x.note?card("Trainingsnotities",'<p class="history-note">'+h(x.note)+'</p>'):"")+b(uiIcon("trash")+" Training verwijderen","history-delete","quiet danger full text-icon")}
function amount(n){return n==null?"—":Number(n.toFixed(1)).toLocaleString("nl-NL")}
function recoveryDialog(){const date=dateToday(),current=db.recovery.find(x=>x.date===date);showDialog("Herstel invullen",'<p class="form-hint">'+fmt(date)+' · 1 = laag/weinig, 5 = hoog/veel. Spierpijn: hoger betekent meer pijn.</p>'+["sleep","energy","soreness"].map((k,i)=>selectField(["Slaapkwaliteit","Energie","Spierpijn"][i],k,[1,2,3,4,5].map(n=>'<option value="'+n+'" '+((current?.[k]??3)===n?"selected":"")+'>'+n+'</option>').join(""))).join(""),f=>{const x={date,sleep:Number(f.get("sleep")),energy:Number(f.get("energy")),soreness:Number(f.get("soreness"))};if(!validRecovery(x))return;db.recovery=db.recovery.filter(y=>y.date!==date);db.recovery.push(x);save();render()})}
function loadPanel(){
 const totals=weeklyMinutes(db.history,progressStart);
 const legend=Object.entries(types).filter(([k])=>totals[k]>0)
  .map(([k,v])=>'<small class="'+k+'"><i></i>'+h(v)+' · '+amount(totals[k])+' min</small>').join("");
 const l=sportLoad(db.history,progressStart,dateAdd(progressStart,6)),max=Math.max(1,...l.days.map(d=>d.minutes)),current=db.recovery.find(x=>x.date===dateToday());return '<div class="load-region"><section class="progress-section load-panel"><h2>Sportbelasting</h2>'+periodBar("load-week","Week "+weekNumber(progressStart),weekRange(progressStart),true,progressStart<monday(dateToday()))+'<div class="metric-grid"><div><small>Sporttijd</small><strong>'+amount(l.minutes)+' <small>min</small></strong></div><div><small>Belasting (min × RPE)</small><strong>'+(l.rated?amount(l.load):"—")+'</strong><small>'+l.rated+' / '+l.minutes+' min met RPE</small></div></div><div class="load-chart" aria-label="Sporttijd per dag">'+l.days.map(d=>'<div><div class="load-column">'+Object.entries(d.types).map(([k,m])=>'<span class="'+h(k)+'" style="height:'+Math.max(1,m/max*76)+'px" title="'+h(types[k])+' '+m+' min"></span>').join("")+'</div><small>'+["Zo","Ma","Di","Wo","Do","Vr","Za"][weekday(d.date)]+'</small><small>'+d.minutes+'</small></div>').join("")+'</div><div class="load-legend">'+legend+'</div></section><section class="progress-section recovery-panel"><h2>Herstel vandaag</h2>'+(current?'<div class="metric-grid recovery-metrics">'+[["Slaap",current.sleep],["Energie",current.energy],["Spierpijn",current.soreness]].map(([k,v])=>'<div><small>'+k+'</small><strong>'+v+'/5</strong></div>').join("")+'</div>'+b("Herstel bewerken","recovery","quiet full"):b("Herstel invullen","recovery","outline full"))+'</section></div>'}
function musclePanel(){const current=muscleStats(db.history,allLibrary(),progressStart,dateAdd(progressStart,6)),prev=muscleStats(db.history,allLibrary(),dateAdd(progressStart,-7),dateAdd(progressStart,-1)),groups=[...new Set([...Object.keys(current),...Object.keys(prev)])].sort((a,b)=>(current[b]?.sets||0)-(current[a]?.sets||0)||a.localeCompare(b)),max=Math.max(1,...groups.map(g=>Math.max(current[g]?.sets||0,prev[g]?.sets||0)));return '<section class="progress-section muscle-panel" aria-label="Spiergroepen">'+periodBar("muscle-week","Week "+weekNumber(progressStart),weekRange(progressStart),true,progressStart<monday(dateToday()))+'<p class="form-hint">Voltooide werksets per primaire spiergroep.</p><div class="period-legend"><span><i></i>Deze week</span><span><i class="previous"></i>Vorige week</span></div>'+(groups.length?groups.map(g=>{const x=current[g]||{sets:0,kg:0,timedSets:0,seconds:0},p=prev[g]||{sets:0};return '<div class="muscle-row"><div class="row between"><strong>'+h(g)+'</strong><small>'+x.sets+(x.sets===1?' set':' sets')+'</small></div><div class="muscle-track"><i style="width:'+(x.sets/max*100)+'%"></i></div><div class="muscle-track prev"><i style="width:'+(p.sets/max*100)+'%"></i></div><small>Vorige week '+p.sets+(p.sets===1?' set':' sets')+(x.timedSets?' · '+x.timedSets+' tijdsets ('+x.seconds+' sec)':'')+'</small></div>'}).join(""):'<p class="empty">Nog geen voltooide werksets in deze of vorige week.</p>')+'</section>'}
let progressTopic="trends";
const progressTopics={
 trends:{name:"Trends per week",icon:"progress",view:weekChart},
 load:{name:"Belasting en herstel",icon:"other",view:loadPanel},
 muscles:{name:"Spiergroepen",icon:"dumbbell",view:musclePanel},
 records:{name:"Persoonlijke records",icon:"match",view:recordsPanel},
 programs:{name:"Programma’s",icon:"agenda",view:outcomes}
};
function progressWeek(){
 const end=dateAdd(progressStart,6);
 const sessions=db.history.filter(x=>x.date>=progressStart&&x.date<=end);
 const {minutes,days}=sportLoad(sessions,progressStart,end);
 const high=Math.max(1,...days.map(d=>d.minutes));
 const time=minutes>=60?Math.floor(minutes/60)+" uur"+(minutes%60?" "+amount(minutes%60)+" min":""):amount(minutes)+" min";
 const current=progressStart===monday(dateToday());
 const title=current?"Deze week":weekRange(progressStart);
 const bars=days.map((d,i)=>{
  const label=dateLabel(d.date,{weekday:"long",day:"numeric",month:"long"})+", "+amount(d.minutes)+" minuten";
  return '<li aria-label="'+h(label)+'" title="'+h(label)+'"><span class="time-track" aria-hidden="true">'+
   '<i style="height:'+(d.minutes?Math.max(3,100*d.minutes/high):0)+'%"></i></span>'+
   '<span aria-hidden="true">'+["Ma","Di","Wo","Do","Vr","Za","Zo"][i]+'</span></li>';
 }).join("");
 return '<section class="week-focus" aria-label="Sporttijd per week">'+periodBar("summary-week",title,"",true,!current)+
  (sessions.length?'<div class="time-total"><strong>'+h(time)+'</strong><span>'+sessions.length+(sessions.length===1?" activiteit":" activiteiten")+'</span></div>'+
  '<ul class="time-days" aria-label="Sporttijd per dag">'+bars+'</ul>':
  '<p class="empty-week">Geen activiteiten geregistreerd</p>')+'</section>';
}
function progress(){
 const historyLink=b(uiIcon("history")+"Historie","nav","quiet progress-history-link",'data-page="history" aria-label="Trainingshistorie"');
 const topics=Object.entries(progressTopics).filter(([key])=>key!=="programs"||db.programs.length);
 const links=topics.map(([key,item])=>b(uiIcon(item.icon)+'<span>'+item.name+'</span>'+uiIcon("chevron"),
  "progress-topic","overview-action",'data-id="'+key+'"')).join("");
 return header("Progressie",null,historyLink)+'<div class="progress-dashboard">'+progressWeek()+
  '<div class="analysis-links">'+links+'</div></div>';
}
function progressDetail(){
 const topic=progressTopics[progressTopic];
 const body=topic.view()||'<p class="empty">Nog geen geplande programmatrainingen tot en met vandaag.</p>';
 return header(topic.name,"progress")+'<div class="analysis-detail">'+body+'</div>';
}
function recordsPanel(){
 const byExercise=new Map();
 for(const session of db.history){if(session.type!=="fitness")continue;for(const eid of new Set(session.exercises.map(e=>e.exerciseId))){if(!byExercise.has(eid))byExercise.set(eid,[]);byExercise.get(eid).push(session)}}
 const records=[...byExercise].map(([eid,sessions])=>{
   const variants=exerciseMetrics(sessions,eid);if(!variants.length)return "";const v=variants[0];
   return b('<span class="record-name"><strong>'+h(v.name)+'</strong>'+(variants.length>1?'<small>'+variants.length+' varianten</small>':"")+'</span><strong class="record-value">'+h(v.bodyweight?amount(v.maxReps)+" reps":amount(v.maxWeight)+" kg")+'</strong>'+uiIcon("chevron"),"progress-open","progress-list-row",'data-id="'+h(eid)+'"');
 }).filter(Boolean).join("");
 return '<section class="progress-section records-panel"><div class="progress-list">'+
  (records||'<p class="empty">Nog geen persoonlijke records.</p>')+'</div></section>';
}
function exerciseChart(rows,key,unit){
 const max=Math.max(1,...rows.map(x=>x[key])),raw=max/4,power=10**Math.floor(Math.log10(raw)),step=([1,2,2.5,5,10].find(n=>n*power>=raw)||10)*power,ceiling=step*4;
 const first=Date.parse(rows[0].date),last=Date.parse(rows.at(-1).date),span=last-first,points=rows.map(r=>[span?44+(Date.parse(r.date)-first)/span*260:174,124-r[key]/ceiling*96]);
 const ticks=Array.from({length:5},(_,i)=>{const y=124-i*24;return '<line x1="44" x2="304" y1="'+y+'" y2="'+y+'" class="chart-grid"/><text x="38" y="'+(y+3)+'" text-anchor="end">'+h(amount(step*i))+'</text>'}).join("");
 const label=d=>h(d.slice(8,10)+'/'+d.slice(5,7));
 const dates=span?'<text x="44" y="143">'+label(rows[0].date)+'</text><text x="304" y="143" text-anchor="end">'+label(rows.at(-1).date)+'</text>':'<text x="174" y="143" text-anchor="middle">'+label(rows[0].date)+'</text>';
 return '<svg class="chart progress-chart" viewBox="0 0 320 154" role="img" aria-label="Progressie '+h(unit)+'"><text x="8" y="13">'+h(unit)+'</text>'+ticks+'<polyline points="'+points.map(p=>p.join(",")).join(" ")+'" class="chart-series"/>'+points.map((p,i)=>'<circle cx="'+p[0]+'" cy="'+p[1]+'" r="3" class="chart-point"><title>'+h(rows[i].date+' · '+amount(rows[i][key])+' '+unit)+'</title></circle>').join("")+dates+'</svg>';
}
function exerciseProgress(){
 const all=exerciseMetrics(db.history,selectedExercise,"",dateToday()),name=all[0]?.name||allLibrary().find(x=>x.id===selectedExercise)?.name||"Oefening",variant=all.find(v=>v.key===progressVariant)||all[0];
 if(!variant)return header(name,progressBack)+'<p class="empty">Nog geen voltooide werksets.</p>';
 const from=progressMonths?monthShift(dateToday(),-progressMonths):"",v=exerciseMetrics(db.history,selectedExercise,from,dateToday()).find(x=>x.key===variant.key),metric=variant.bodyweight?"reps":progressMetric,key={weight:"maxWeight",reps:"maxReps",e1rm:"e1rm",volume:"volume"}[metric],unit=metric==="reps"?"reps":"kg",rows=(v?.rows||[]).filter(x=>x[key]!==null);
 const variantName=x=>(x.bodyweight?"Eigen lichaamsgewicht":x.equipment||"Gewicht")+(x.ea?" · ea":"");
 const stats=variant.bodyweight?[["Record reps (totaal)",variant.maxReps,"reps"],["Sessies in periode",v?.rows.length||0,""]]:[["Record gewicht (totaal)",variant.maxWeight,"kg"],["Beste 1RM (totaal)",variant.e1rm,"kg"],["Volume in periode",v?.volume||0,"kg"]];
 const metrics=variant.bodyweight?[["reps","Reps"]]:[["weight","Gewicht"],["e1rm","1RM"],["volume","Volume"],["reps","Reps"]];
 return header(name,progressBack)+'<div class="exercise-progress-content"><p class="muted">'+h(variantName(variant))+'</p>'+(all.length>1?'<div class="chip-row">'+all.map(x=>b(h(variantName(x)),"progress-variant",x.key===variant.key?"chip on":"chip",'data-id="'+h(x.key)+'" aria-pressed="'+(x.key===variant.key)+'"')).join("")+'</div>':"")+'<div class="chip-row progress-periods">'+[1,3,6,12,0].map(m=>b(m?m+" mnd":"Alles","progress-period",m===progressMonths?"chip on":"chip",'data-n="'+m+'" aria-pressed="'+(m===progressMonths)+'"')).join("")+'</div><section class="progress-section exercise-chart-panel"><div class="chip-row">'+metrics.map(([k,l])=>b(l,"progress-metric",metric===k?"chip on":"chip",'data-id="'+k+'" aria-pressed="'+(metric===k)+'"')).join("")+'</div>'+(rows.length?exerciseChart(rows,key,unit):'<p class="empty">Geen waarden in deze periode.</p>')+'<div class="metric-grid progress-metrics">'+stats.map(([k,n,u])=>'<div><small>'+k+'</small><strong>'+amount(n)+' <small>'+u+'</small></strong></div>').join("")+'</div><p class="form-hint">Werksets zonder warming-up. 1RM is een schatting (1–10 reps). Volume = kg × reps, ×2 bij ea of dumbbell, niet dubbel.</p></section><section class="progress-section"><h2>Prestaties per sessie</h2><div class="progress-list">'+(rows.slice().reverse().map(r=>b('<span>'+h(fmt(r.date))+'</span><strong class="record-value">'+h(amount(r[key])+" "+unit)+'</strong>'+uiIcon("chevron"),"history-open","progress-list-row",'data-id="'+h(r.id)+'"')).join("")||'<p class="empty">Geen sessies in deze periode.</p>')+'</div></section></div>';
}
function refreshProgressRegion(selector,markup,action,attribute,value){
 const old=document.querySelector(selector);if(!old){render();return}
 const y=window.scrollY,template=document.createElement("template");template.innerHTML=markup;
 const next=template.content.querySelector(selector);if(!next){render();return}
 old.replaceWith(next);
 if(action){const target=[...next.querySelectorAll('[data-action="'+action+'"]')].find(n=>n.dataset[attribute]===String(value));target?.focus({preventScroll:true})}
 if(Math.abs(window.scrollY-y)>1)window.scrollTo(0,y);
}

const APP_VERSION="0.20.0-dev.12";
let updateRegistration=null,updateMessage="Nog niet gecontroleerd",updateBusy=false,updateApplying=false,updateSeenController=null;
function updateBlocked(){return syncSaving||restoreBusy||desktopCoachBusy||!booted||!!db.active||!!storageError||!!queue?.status.failure||$("dialog").open||page!=="settings"}
function updatePanel(){
 const waiting=!!updateRegistration?.waiting,active=!!db.active;
 return '<div class="row between"><small>Geïnstalleerde versie</small><strong id="installed-version">'+APP_VERSION+'</strong></div><div class="line"><p id="update-message" class="muted" role="status">'+h(waiting?(active?"Update beschikbaar · rond je training eerst af.":updateApplying?updateMessage:!["Nog niet gecontroleerd","Controleren…","Geen nieuwe update gevonden.","Update beschikbaar.","Update wordt gedownload…"].includes(updateMessage)?updateMessage:"Update beschikbaar. Je lokale gegevens blijven behouden."):updateMessage)+'</p>'+b(updateBusy?"Controleren…":"Controleren op updates","update-check","quiet full",updateBusy||updateApplying?"disabled":"")+(waiting?b("Bijwerken","update-apply","primary",updateBlocked()||updateApplying?"disabled":""):"")+'</div>';
}
const updatePanelContent=new WeakMap();
function refreshUpdatePanel(){const el=$("update-panel");if(!el)return;const next=updatePanel();if(updatePanelContent.get(el)===next)return;const focus=el.contains(document.activeElement)?document.activeElement.dataset.action:null;el.innerHTML=next;updatePanelContent.set(el,next);if(focus)el.querySelector('[data-action="'+focus+'"]:not(:disabled)')?.focus({preventScroll:true})}
function observeUpdate(reg){
 updateRegistration=reg;
 const watch=worker=>{if(!worker)return;worker.addEventListener("statechange",()=>{if(worker.state==="redundant"&&!reg.waiting){updateMessage="Update kon niet worden geïnstalleerd. Probeer opnieuw."}refreshUpdatePanel()})};
 watch(reg.installing);
 reg.addEventListener("updatefound",()=>{watch(reg.installing);refreshUpdatePanel()});
 refreshUpdatePanel();
}
async function checkUpdate(manual=false){
 if(updateBusy||updateApplying)return;
 if(navigator.onLine===false){if(manual){updateMessage="Geen internetverbinding. Probeer online opnieuw.";refreshUpdatePanel()}return}
 if(!updateRegistration){if(manual){updateMessage="Updatefunctie nog niet beschikbaar. Open de app opnieuw.";refreshUpdatePanel()}return}
 if(!updateGate.allow(manual))return;
 updateBusy=true;if(manual)updateMessage="Controleren…";refreshUpdatePanel();
 try{await updateRegistration.update();const worker=updateRegistration.installing;if(worker){await new Promise(resolve=>{if(["installed","activated","redundant"].includes(worker.state)){resolve();return}const timer=setTimeout(resolve,12000);worker.addEventListener("statechange",()=>{if(["installed","activated","redundant"].includes(worker.state)){clearTimeout(timer);resolve()}})})}updateMessage=updateRegistration.waiting?"Update beschikbaar.":worker?.state==="redundant"?"Update kon niet worden geïnstalleerd. Probeer opnieuw.":updateRegistration.installing?"Update wordt gedownload…": "Geen nieuwe update gevonden."}
 catch{updateMessage="Updatecontrole mislukt. Probeer opnieuw met internetverbinding."}
 finally{updateBusy=false;refreshUpdatePanel()}
}
function requestActivation(worker){
 return new Promise((resolve,reject)=>{const channel=new MessageChannel();const timer=setTimeout(()=>{channel.port1.close();reject(Error("Geen bevestiging ontvangen. Sluit andere appvensters en probeer opnieuw."))},10000);channel.port1.onmessage=e=>{clearTimeout(timer);channel.port1.close();e.data?.ok?resolve():reject(Error(e.data?.reason||"Bijwerken niet mogelijk"))};try{worker.postMessage({type:"FM_ACTIVATE"},[channel.port2])}catch(e){clearTimeout(timer);channel.port1.close();reject(e)}});
}
async function applyUpdate(){
 if(updateApplying||updateBlocked()||!updateRegistration?.waiting)return;
 updateApplying=true;for(const id of ["app","nav","accessory","dialog"])$(id).inert=true;
 updateMessage="Lokale wijzigingen opslaan…";refreshUpdatePanel();
 try{
  await queue.flush();
  if(updateBlocked()||queue.status.pending)throw Error("Rond de training af en controleer de lokale opslag.");
  const worker=updateRegistration.waiting;if(!worker)throw Error("Update niet meer beschikbaar. Controleer opnieuw.");
  updateMessage="Bijwerken…";refreshUpdatePanel();
  await requestActivation(worker);
  // controllerchange will reload only this explicitly frozen, saved client.
  setTimeout(()=>{if(updateApplying){updateApplying=false;for(const id of ["app","nav","accessory","dialog"])$(id).inert=!!(storageError||queue?.status.failure);updateMessage="Update nog niet actief. Sluit andere appvensters en probeer opnieuw.";refreshUpdatePanel()}},15000);
 }catch(e){updateApplying=false;for(const id of ["app","nav","accessory","dialog"])$(id).inert=!!(storageError||queue?.status.failure);updateMessage=e.message;refreshUpdatePanel()}
}
async function initUpdates(){
 if(window.fmCoach&&!privateCoach){updateMessage="Desktopversie: bijwerken via lokale installatie.";return;}
 if(!("serviceWorker" in navigator))return;
 updateSeenController=navigator.serviceWorker.controller;
 navigator.serviceWorker.addEventListener("controllerchange",()=>{
  const current=navigator.serviceWorker.controller;
  if(updateApplying&&current&&current!==updateSeenController){location.reload();return}
  if(updateSeenController&&current!==updateSeenController){updateMessage="Appversie gewijzigd. Sluit de app na opslaan en open opnieuw.";refreshUpdatePanel()}
  updateSeenController=current;
 });
 try{const reg=await navigator.serviceWorker.register("./sw.js",{updateViaCache:"none"});observeUpdate(reg);updateGate.allow();}
 catch{updateMessage="Offline updatefunctie niet beschikbaar.";refreshUpdatePanel()}
}

function backupAllowed(){return booted&&!syncClient?.busy&&!coachBusy()&&!db.active&&!restoreBusy&&!updateApplying&&!desktopCoachBusy&&!storageError&&!queue?.status.failure&&page==="settings"}
function summaryRows(before,after,includeChat=true){
 const rows=[["Workouts","workouts"],["Programma’s","programs"],["Activiteiten","events"],["Historie","history"],["Herstelregistraties","recovery"],["Eigen oefeningen","custom"],["Chatberichten (paren)","chat"]];
 return '<div class="backup-summary">'+rows.filter(([,key])=>includeChat||key!=="chat").map(([label,key])=>'<div class="row between"><span>'+label+'</span><strong>'+before[key]+' → '+after[key]+'</strong></div>').join("")+'<div class="row between"><span>Laatste training</span><strong>'+h(before.latest||"—")+' → '+h(after.latest||"—")+'</strong></div></div>';
}
function confirmBackup(candidate){
 if(!backupAllowed())return;
 const incoming=candidate.state;
 showDialog("Back-up herstellen",'<p>Bron: '+h(candidate.label)+'. De lokale gegevens worden vervangen en synchronisatie stopt. De vorige toestand blijft exporteerbaar.</p><p class="form-hint">Huidige gegevens → te importeren gegevens. Controleer de aantallen. Exporteer eerst een eigen kopie als je deze nog niet hebt.</p>'+summaryRows(backupSummary(db),backupSummary(incoming))+(incoming.active?'<p class="form-hint">Deze back-up bevat een actieve training die wordt hersteld.</p>':"")+'<label class="checklabel"><input name="confirmRestore" type="checkbox" required> Ik wil mijn huidige lokale dataset vervangen.</label>',form=>{if(form.has("confirmRestore"))void restoreBackup(incoming)});
}
async function selectBackup(file){
 if(!file)return;
 if(!backupAllowed()){if($("backup-status"))$("backup-status").textContent="Rond eerst de actieve training of coachactie af.";return}
 try{
  if(file.size>MAX_IMPORT_BYTES)throw Error("Herstelbestand groter dan 32 MB");
  const result=readImportCandidates(await file.text());if(!backupAllowed())return;
  if(!result.recovery){confirmBackup(result.candidates[0]);return}
  showDialog("Kies een herstelkopie",'<p>Dit noodbestand kan meerdere versies bevatten. Kies één kopie; er wordt nog niets gewijzigd.</p><label for="recovery-choice">Beschikbare kopieën</label><select id="recovery-choice" name="candidate" required><option value="">Maak een keuze</option>'+result.candidates.map(c=>{const s=backupSummary(c.state);return '<option value="'+h(c.key)+'">'+h(c.label+' · '+s.workouts+' workouts, '+s.history+' sessies')+'</option>'}).join("")+'</select>'+(result.rejected.length?'<p class="form-hint">Niet geldig voor import: '+h(result.rejected.join(", "))+'. Bewaar het oorspronkelijke noodbestand.</p>':""),form=>{const c=result.candidates.find(c=>c.key===form.get("candidate"));if(c)confirmBackup(c)});
  $("dialog-form").querySelector('button[type="submit"]').textContent="Bekijk herstelkopie";
 }catch(e){const status=$("backup-status");if(status)status.textContent=e.message}
}
async function restoreBackup(incoming){
 if(!backupAllowed())return;
 restoreBusy=true;for(const id of ["app","nav","accessory","dialog"])$(id).inert=true;const status=$("backup-status");if(status)status.textContent="Back-up herstellen…";
 try{await queue.flush();if(queue.status.failure||db.active)throw Error("Opslag niet gereed voor herstel");const revision=await store.restore(queue.status.revision,incoming);store.revision=revision;store.sync=null;syncStatus("Hersteld · opnieuw koppelen via Instellingen");db=incoming;store.coachSync={};resetCoachStatus();setCoachConsent(false);coachResponse="";positions.clear();queue=createSaveQueue(store,storageStatus);draft=null;opened=null;libraryReturn=false;sessionReplace=-1;selected=dateToday();week=monday(selected);prNotice="";render();storageStatus();$("backup-status").textContent="Back-up hersteld. Vorige gegevens zijn exporteerbaar."}
 catch(e){if(e.code==="CONFLICT"){storageError=e;storageStatus()}else if(status)status.textContent=e.message}
 finally{restoreBusy=false;for(const id of ["app","nav","accessory","dialog"])$(id).inert=!!(storageError||queue?.status.failure)}
}
async function exportPrevious(){try{const previous=await store.previous();if(!previous){$("backup-status").textContent="Nog geen vorige herstelkopie.";return}downloadJSON(previous.payload,"fitness-manager-voor-herstel-"+dateToday()+".json");$("backup-status").textContent="Vorige herstelkopie geëxporteerd."}catch(e){if($("backup-status"))$("backup-status").textContent=e.message}}
let syncClient, syncTimer, syncSaving=false, syncConflict=false;
let syncMessage="Alleen op dit apparaat";
function syncReady(includeCoach=false){
 return booted && !storageError && !queue.status.failure && !queue.status.pending && !db.active &&
  !restoreBusy && !updateApplying && !desktopCoachBusy && !syncSaving && !libraryReturn &&
  !$("dialog").open && !document.activeElement?.matches("input,textarea,select:not(#trend-metric):not(#program-week-picker)") &&
  (includeCoach&&page==="coach"||["today","agenda","schemas","progress","progressDetail","history","settings","programView","exerciseProgress","historyDetail","preview"].includes(page)) && !draggedEvent;
}
function syncStatus(message,conflict=false){
 syncMessage=message;
 syncConflict=conflict;
 if($("sync-message"))$("sync-message").textContent=message;
 if($("sync-now"))$("sync-now").textContent=conflict?"Conflict bekijken":store?.sync?"Nu synchroniseren":"Apparaat koppelen";
 if($("sync-alert"))$("sync-alert").hidden=!conflict;
}
const coachClients={},coachMessages={};
const coachBusy=()=>Object.values(coachClients).some(c=>c.busy);
function resetCoachStatus(){
 for(const scope of Object.keys(coachScopes))coachStatusFor(scope,store.coachSync[scope]?"Wacht op synchronisatie":"Alleen op dit apparaat");
}
function coachStatusFor(scope,message){
 coachMessages[scope]=message;
 const el=$("sync-"+scope);
 if(el)el.textContent=message;
}
function coachSyncPanel(){
 if(!privateCoach)return "";
 return card("Profiel en gesprekken",'<p class="form-hint">Kies per onderdeel wat je via bart-ai deelt met je andere apparaten. Concepten, AI-toestemming, model en account blijven hier.</p>'+
 Object.entries(coachScopes).map(([scope,title])=>{
  const paired=store.coachSync[scope],attrs='data-id="'+scope+'" '+(db.active?"disabled":"");
  return '<div class="coach-sync"><strong>'+title+'</strong><small role="status" id="sync-'+scope+'">'+h(coachMessages[scope])+'</small>'+
   b(paired?"Nu synchroniseren":"Koppelen","chat-sync","outline full",attrs)+
   (paired?b("Ontkoppelen","chat-unpair","quiet full",attrs):"")+
   (store.coachCopies.includes(scope)?b("Herstelkopie exporteren","chat-backup","quiet full",'data-id="'+scope+'"'):"")+'</div>';
 }).join(""));
}
function reviewCoach(scope,{local,remote,result,initial}){
 const describe=data=>scope==="threads"?data.threads.length+" gesprekken":data.profile.goal||"Geen doel ingevuld";
 const rows=result.conflicts.map((row,i)=>'<div class="sync-item"><details class="sync-diff"><summary>'+
 h(row.local?.title||row.remote?.title||coachScopes[scope])+'</summary>'+conflictFields(row)+'</details>'+
 selectField("Bewaar versie van","source-"+i,'<option value="">Kies een versie</option><option value="local">Dit apparaat</option><option value="server">Privéserver</option>')+'</div>');
 return new Promise(resolve=>{
  showDialog(coachScopes[scope]+(initial?" koppelen":" vergelijken"),
   '<p>Op dit apparaat · '+h(describe(local))+'</p><p>Op bart-ai · '+h(describe(remote))+'</p>'+rows.join("")+
   '<p class="form-hint">Na bevestiging synchroniseer je '+(scope==="threads"?"alle verzonden gesprekken, inclusief archief en workoutvoorstellen":"je sportprofiel")+
   ' automatisch via bart-ai. Een herstelkopie blijft lokaal. Dit geeft geen toestemming om gegevens met ChatGPT te delen.</p>'+
   '<label class="checklabel"><input type="checkbox" required> Synchronisatie toestaan</label>',
   f=>resolve(rows.length?rows.map((_,i)=>f.get("source-"+i)):"merge"));
  rows.forEach((_,i)=>$("source-"+i).required=true);
  $("dialog").addEventListener("close",()=>resolve(null),{once:true});
 });
}
async function commitCoach(scope,expected,meta,payload,backup){
 if(!syncReady(true)||expected!==queue.status.revision)throw Error("Lokale wijzigingen");
 const changed=!equal(coachDomain(scope).project(db),payload);
 const next=changed?applyCoachUpdate(db,scope,payload):db;
 syncSaving=true;
 const focus=document.activeElement;
 $("app").inert=true;
 try{
  store.revision=await store.coachCheckpoint(expected,scope,meta,next,backup);
  store.coachSync[scope]=meta;
  if(backup&&!store.coachCopies.includes(scope))store.coachCopies.push(scope);
  db=next;
  queue=createSaveQueue(store,storageStatus);
  if(changed||backup||!meta)render();
  return store.revision;
 }finally{
  syncSaving=false;
  $("app").inert=!!(storageError||queue.status.failure);
  if(focus.isConnected)focus.focus({preventScroll:true});
 }
}
async function runCoachSync(scope,manual=false){
 if(!Object.hasOwn(coachClients,scope)||(!manual&&!store.coachSync[scope]))return;
 if(!navigator.onLine)return coachStatusFor(scope,"Offline · lokaal opgeslagen");
 const more=await coachClients[scope].run(manual);
 if(manual)scheduleSync(more?50:15000);
 return more;
}
async function disconnectCoach(scope){
 if(!store.coachSync[scope]||!syncReady(true)||coachClients[scope].busy)return;
 if(!confirm(coachScopes[scope]+" ontkoppelen? De gegevens blijven hier en op bart-ai bewaard."))return;
 try{
  await commitCoach(scope,queue.status.revision,null,coachDomain(scope).project(db));
  coachStatusFor(scope,"Alleen op dit apparaat");
 }catch{coachStatusFor(scope,"Ontkoppelen mislukt · controleer lokale opslag")}
}
function syncPanel(){
 if(!privateCoach)return "";
 return card("Synchronisatie",'<p id="sync-message" role="status">'+h(syncMessage)+'</p>'+
 '<p class="form-hint">Trainingen, planning, herstel, favorieten en recente oefeningen via je privéserver. Voor profiel en gesprekken kies je apart. Toestemming en lopende trainingen blijven hier.</p>'+
 b(syncConflict?"Conflict bekijken":store.sync?"Nu synchroniseren":"Apparaat koppelen","sync-now","primary full",'id="sync-now" '+(db.active?"disabled":""))+
 (store.sync?b("Vorige serverversie exporteren","sync-previous","quiet full")+b("Dit apparaat ontkoppelen","sync-off","quiet full"):"")+
 (store.hasMigration?b("Kopie vóór eerste koppeling exporteren","sync-export","quiet full"):""));
}
function scheduleSync(delay=600){
 clearTimeout(syncTimer);
 if(syncClient&&(store.sync||Object.values(store.coachSync).some(Boolean)))syncTimer=setTimeout(()=>runSync(),delay);
}
async function runSync(manual=false){
 if(!syncClient || syncClient.busy)return;
 if(document.hidden && !manual)return;
 if(!navigator.onLine){if(store.sync)syncStatus("Offline · lokaal opgeslagen");return}
 let more=await syncClient.run(manual);
 if(!manual)for(const scope of Object.keys(coachClients))more=await runCoachSync(scope)||more;
 scheduleSync(more?50:15000);
}
async function commitSync(expected,meta,payload,backup){
 if(!syncReady()||expected!==queue.status.revision)throw Error("Lokale wijzigingen");
 const changed=!equal(trainingOnly(db),payload);
 const next=changed?{...db,...payload}:db;
 if(changed&&!payload.changes)delete next.changes;
 syncSaving=true;
 try{
  store.revision=await store.checkpoint(expected,meta,next,backup);
  store.sync=meta;
  if(backup==="initial")store.hasMigration=true;
  db=next;
  if(changed && ((page==="preview" && ((opened?.eventId&&!event(opened.eventId))||!workout(opened?.workoutId))) ||
     (page==="programView"&&!program(opened))))page="schemas";
  if(changed && page==="historyDetail"&&!db.history.some(item=>item.id===detailId))page="history";
  queue=createSaveQueue(store,storageStatus);
  if(changed || backup || !meta){
   const focus=document.activeElement?.dataset.action,focusId=document.activeElement?.id;
   render();
   if(["trend-metric","program-week-picker"].includes(focusId))$(focusId)?.focus({preventScroll:true});
   else if(focus)Array.from($("app").querySelectorAll("[data-action]")).find(x=>x.dataset.action===focus)?.focus({preventScroll:true});
  }
  return store.revision;
 }finally{syncSaving=false}
}
function conflictFields({local,remote}){
 const names={sleep:"Slaap",energy:"Energie",soreness:"Spierpijn",date:"Datum",time:"Tijd",minutes:"Minuten",name:"Naam",type:"Sport",note:"Notitie",rpe:"Inspanning",weeks:"Weken",start:"Start",archived:"Gearchiveerd"};
 const left=local||{},right=remote||{};
 const keys=[...new Set([...Object.keys(left),...Object.keys(right)])].filter(k=>!equal(left[k],right[k]));
 const value=v=>v==null?"—":v===true?"Ja":v===false?"Nee":h(v);
 const simple=keys.filter(k=>Object.hasOwn(names,k));
 const table=simple.length?'<table><thead><tr><th>Veld</th><th>Hier</th><th>Privéserver</th></tr></thead><tbody>'+
  simple.map(k=>'<tr><th scope="row">'+names[k]+'</th><td>'+value(left[k])+'</td><td>'+value(right[k])+'</td></tr>').join("")+'</tbody></table>':"";
 if(table&&simple.length===keys.length&&local&&remote)return table;
 const full=[["Dit apparaat",local],["Privéserver",remote]].map(([label,data])=>'<strong>'+label+'</strong><pre tabindex="0">'+h(JSON.stringify(data,null,2)??"Verwijderd")+'</pre>').join("");
 return table+(table?'<details><summary>Alle gegevens</summary>'+full+'</details>':full);
}
function reviewSync({local,remote,head,result,initial}){
 const labels={changes:"Agendawijziging",custom:"Oefening",history:"Training",events:"Planning",recovery:"Herstel",programs:"Programma",workouts:"Workout",favorites:"Favorieten",recent:"Recent",all:"Samenvoegen niet veilig · kies een volledige versie"};
 const choiceId=i=>i?"choice-"+i:"choice";
 const details=result.conflicts.map((row,i)=>{
  const title=labels[row.key]+" · "+(row.local?.name||row.remote?.name||row.local?.date||row.remote?.date||"verschil");
  return '<div class="sync-item"><details class="sync-diff"><summary>'+h(title)+'</summary>'+conflictFields(row)+'</details>'+
   selectField(result.conflicts.length>1?"Bewaar versie voor "+title:"Bewaar versie van",choiceId(i),'<option value="">Kies een versie</option><option value="local">Dit apparaat</option><option value="server">Privéserver</option>')+'</div>';
 }).join("");
 const message=head?"Hier → privéserver · revisie "+head.revision:"Lege privéserver. Gebruik dit apparaat als eerste bron.";
 return new Promise(resolve=>{
  showDialog(initial?"Apparaat koppelen":"Wijzigingen vergelijken",
   '<p>'+message+'</p>'+summaryRows(backupSummary(local),backupSummary(remote),false)+
   '<p class="form-hint">Een lokale herstelkopie wordt bewaard. Na bevestiging synchroniseren beide kanten automatisch.</p>'+
   (details?details:
   '<p>Na samenvoegen</p>'+summaryRows(backupSummary(local),backupSummary(result.payload),false))+
   '<label class="checklabel"><input type="checkbox" required> Ik heb de gegevens gecontroleerd.</label>',
   form=>resolve(details?result.conflicts.map((_,i)=>form.get(choiceId(i))):"merge"));
  result.conflicts.forEach((_,i)=>$(choiceId(i)).required=true);
  $("dialog").addEventListener("close",()=>resolve(null),{once:true});
 });
}
function startSync(){
 if(!privateCoach)return;
 syncClient=createSyncClient({
  read:()=>({ready:syncReady(),state:db,revision:queue.status.revision,meta:store.sync}),
  commit:commitSync,review:reviewSync,status:syncStatus
 });
 resetCoachStatus();
 for(const scope of Object.keys(coachScopes)){
  coachClients[scope]=createSyncClient({
   domain:coachDomain(scope),
   read:()=>({ready:syncReady(true),state:db,revision:queue.status.revision,meta:store.coachSync[scope]}),
   commit:(...args)=>commitCoach(scope,...args),review:data=>reviewCoach(scope,data),
   status:message=>coachStatusFor(scope,message)
  });
 }
 if(store.sync)syncStatus("Wacht op synchronisatie");
 scheduleSync(100);
 window.addEventListener("online",()=>scheduleSync(100));
 window.addEventListener("offline",()=>{if(store.sync)syncStatus("Offline · lokaal opgeslagen")});
 document.addEventListener("visibilitychange",()=>{if(!document.hidden)scheduleSync(100)});
}
async function disconnectSync(){
 if(!syncReady()||syncClient.busy){syncStatus("Wacht tot de huidige actie klaar is");return}
 if(!confirm("Sync stoppen? Je lokale gegevens blijven bewaard. Eventuele wachtende wijzigingen blijven op dit apparaat."))return;
 try{
  await commitSync(queue.status.revision,null,trainingOnly(db));
  syncStatus("Alleen op dit apparaat");
 }catch{syncStatus("Ontkoppelen mislukt · controleer lokale opslag")}
}

let settingsBack="schemas";
function settings(){return header("Instellingen",settingsBack)+'<div class="settings-stack">'+card("Applicatie",'<div id="update-panel">'+updatePanel()+'</div>')+coachSettings()+syncPanel()+coachSyncPanel()+card("Gegevens op dit apparaat",'<p id="storage-detail">Je trainingen worden op dit apparaat opgeslagen.</p><div class="action-menu">'+menuAction("download","Back-up exporteren","export")+menuAction("upload","Back-up importeren","backup-select",db.active?"disabled":"")+menuAction("download","Gegevens vóór laatste herstel exporteren","backup-previous")+menuAction("settings","Blijvende browseropslag aanvragen","persist-storage")+'</div><input type="file" id="backup-file" accept=".json,application/json" hidden><p id="backup-status" role="status" class="form-hint">'+(db.active?"Rond de actieve training eerst af.":"Importeren vervangt de lokale gegevens pas na controle en bevestiging.")+'</p><p class="muted">Maak regelmatig een back-up en bewaar deze privé. Back-ups bevatten ook sportprofiel en chatgeschiedenis, indien aanwezig. Bij het wissen van websitegegevens kan je historie verloren gaan.</p>')+'<details class="manage-card settings-details" '+(settingsDetailsOpen?"open":"")+'><summary>Test- en technische informatie</summary><div class="settings-details-body"><p>Lokale testversie. Gebruik fictieve testgegevens. Opslag via IndexedDB; er worden geen trainingsgegevens naar Supabase verzonden.</p><p>Koppelen kan in de privéapp via Tailscale.</p><small>Uitgesteld: Apple-login · BridgeAthletic-import · Apple Health'+(privateCoach?'':' · AI-modelkoppeling')+'</small>'+b("Voorbeeldworkout","demo-workout","outline full demo-link")+'</div></details></div>'}
let dialogReturnFocus=null,dialogPreviousFocus=null,dialogTrigger=null;
function showDialog(title,body,handler){let d=$("dialog");if(!d.open&&!d.contains(document.activeElement)){dialogPreviousFocus=document.activeElement;dialogReturnFocus=dialogTrigger?.isConnected&&!d.contains(dialogTrigger)?dialogTrigger:dialogPreviousFocus;}d.setAttribute("aria-labelledby","dialog-title");d.innerHTML='<form id="dialog-form" class="compact-form"><div class="dialog-heading"><h2 id="dialog-title" tabindex="-1">'+h(title)+'</h2>'+b(uiIcon("close"),"dialog-close","dialog-x",'aria-label="Sluiten"')+'</div><div class="dialog-fields">'+body+'</div><div class="dialog-actions">'+b("Annuleren","dialog-close","dialog-cancel")+'<button type="submit" class="primary">Bevestigen</button></div></form>';if(!d.open)d.showModal();d.querySelector(".dialog-heading h2")?.focus({preventScroll:true});updateAccessory();$("dialog-form").onsubmit=ev=>{ev.preventDefault();const form=new FormData(ev.currentTarget);d.close();handler(form)}}
function activityNew(){showDialog("Nieuwe activiteit",selectField("Type","type",'<option value="football">Voetbaltraining</option><option value="match">Voetbalwedstrijd</option><option value="other">Overige sport</option>')+field("Naam (optioneel)","name","","text",'placeholder="Bijv. teamtraining" maxlength=100')+fieldPair(field("Datum","date",selected,"date","required"),field("Tijdstip (optioneel)","time","","time"))+fieldPair(field("Verwachte duur","minutes","90","number","required min=1 max=1440"),field("Herhalen","weeks","1","number","required min=1 max=52"))+'<div class="repeat-days" hidden>'+weekdayPicker()+'</div><p class="form-hint">1 week = eenmalige activiteit.</p>',f=>{const date=f.get("date"),weeks=Number(f.get("weeks")),days=f.getAll("days").map(Number),type=f.get("type"),dates=weeks===1?[{date}]:occurrences(date,weeks,days.length?days:[weekday(date)]),series=id();dates.forEach(d=>db.events.push({id:id(),series,type,name:String(f.get("name")).trim()||types[type],date:d.date,time:f.get("time"),minutes:Number(f.get("minutes"))}));selected=date;week=monday(selected);save();go("agenda")});const form=$("dialog-form"),update=()=>{const repeating=Number(form.elements.weeks.value)>1;form.querySelector(".repeat-days").hidden=!repeating;for(const input of form.querySelectorAll('[name="days"]'))input.disabled=!repeating;form.querySelector(".form-hint").textContent=repeating?"Kies weekdagen; zonder selectie geldt de startdag.":"1 week = eenmalige activiteit."};form.elements.weeks.addEventListener("input",update);update()}
function workoutOptions(){return db.workouts.filter(w=>!w.archived).map(w=>'<option value="'+w.id+'">'+h(w.name)+'</option>').join("")}
function planWorkout(){if(!db.workouts.some(w=>!w.archived)){previewBack="schemas";newDraft();return}showDialog("Fitnessworkout plannen",selectField("Workout","workoutId",workoutOptions())+fieldPair(field("Datum","date",selected,"date","required"),field("Tijdstip","time","","time"))+field("Verwachte duur (minuten)","minutes","","number","min=1 max=1440"),f=>{db.events.push({id:id(),type:"fitness",workoutId:f.get("workoutId"),date:f.get("date"),time:f.get("time"),minutes:f.get("minutes")?Number(f.get("minutes")):0});selected=f.get("date");week=monday(selected);save();go("agenda")})}
function openEvent(e){if(!e)return;if(e.type==="fitness"){previewProgram=page==="programView"?opened:null;previewBack=page==="agenda"||page==="today"||page==="programView"?page:"schemas";opened={eventId:e.id,workoutId:e.workoutId};go("preview");return}showDialog(e.name,'<p class="form-hint">Gepland · '+fmt(e.date)+'</p>'+fieldPair(field("Datum","date",e.date,"date","required"),field("Werkelijke duur","minutes",e.minutes,"number","required min=1 max=1440"))+rpeField(),f=>{if(db.history.some(x=>x.eventId===e.id))return;db.history.push({id:id(),eventId:e.id,type:e.type,name:e.name,date:f.get("date"),minutes:Number(f.get("minutes")),rpe:validRpe(f.get("rpe"))?Number(f.get("rpe")):null,finished:Date.now()});selected=f.get("date");week=monday(selected);save();go(page==="agenda"||selected!==dateToday()?"agenda":"today")})}
function newProgram(){if(!db.workouts.some(w=>!w.archived)){alert("Maak eerst een workout aan.");newDraft();return}showDialog("Nieuw programma",field("Naam","name","","text","required maxlength=100")+fieldPair(field("Startdatum","start",dateToday(),"date","required"),field("Duur","weeks","6","number","required min=1 max=52")),f=>{let p={id:id(),name:String(f.get("name")).trim(),start:f.get("start"),weeks:Number(f.get("weeks")),entries:[],overrides:{}};if(!p.name)return;db.programs.push(p);save();programBack="schemas";opened=p.id;go("programView");addProgramWorkout()})}
function addProgramWorkout(){const p=program(opened);if(!p)return;if(!db.workouts.some(w=>!w.archived)){alert("Maak eerst een actieve workout aan.");return}showDialog("Workout toevoegen",selectField("Workout","workoutId",workoutOptions())+weekdayPicker(),f=>{const days=f.getAll("days").map(Number),wid=f.get("workoutId");if(!days.length||!workout(wid)||workout(wid).archived){alert("Kies een workout en minimaal één weekdag.");return}if(p.entries.some(x=>x.workoutId===wid)){alert("Deze workout is al opgenomen in dit programma.");return}p.entries.push({workoutId:wid,days});reconcileProgram(db,p,dateToday(),id,wid);save();render()})}
function weekTargets(wid){let p=program(opened),w=workout(wid);if(!p||!w)return;const ov=p.overrides[wid]||{};showDialog("Richtwaarden per week",Array.from({length:p.weeks},(_,i)=>'<div class="row between"><h3>Week '+(i+1)+'</h3>'+(i<p.weeks-1?b("Kopieer naar volgende","week-copy","quiet",'data-i="'+i+'" data-count="'+w.exercises.length+'"'):"")+'</div>'+w.exercises.map((e,j)=>'<small>'+h(e.name)+'</small><div class="row"><div class="grow">'+field(e.mode==="time"?"Tijd (sec)":"Reps","r"+i+"_"+j,ov[i+1]?.[e.id]?.reps??e.reps,"text","required")+'</div>'+(!e.bodyweight?'<div class="grow">'+field("Gewicht","k"+i+"_"+j,ov[i+1]?.[e.id]?.kg??e.kg,"number","min=0 max=2000 step=any")+'</div>':"")+'</div>').join("")).join(""),f=>{let next={};for(let i=0;i<p.weeks;i++){next[i+1]={};for(let j=0;j<w.exercises.length;j++){let e=w.exercises[j],reps=f.get("r"+i+"_"+j),kg=f.get("k"+i+"_"+j)??"";if(!repRange(reps)||(!e.bodyweight&&kg!==""&&!validKg(kg))){alert("Ongeldige richtwaarden.");return}next[i+1][e.id]={reps,kg}}}p.overrides[wid]=next;save();render()})}
function historyEdit(){const x=db.history.find(s=>s.id===detailId);if(!x)return;historyDraft=copy(x);historyOrigin="historyDetail";go("historyEditor")}
function manualHistory(){const origin=page;showDialog("Training registreren",selectField("Type","type",Object.entries(types).map(([k,v])=>'<option value="'+k+'">'+h(v)+'</option>').join(""))+field("Naam (optioneel)","name","","text","maxlength=100")+fieldPair(field("Datum","date",origin==="agenda"?selected:dateToday(),"date","required"),field("Duur","minutes","60","number","required min=1 max=1440")),f=>{const type=f.get("type"),date=f.get("date"),minutes=Number(f.get("minutes"));if(!validDate(date)||!Number.isInteger(minutes)||minutes<1||minutes>1440){alert("Controleer datum en duur.");return}historyDraft={id:id(),type,name:String(f.get("name")).trim()||types[type],date,minutes,rpe:null,note:"",finished:Date.now(),...(type==="fitness"?{exercises:[]}: {})};historyOrigin=origin;go("historyEditor")})}
function syncHistory(){if(page!=="historyEditor"||!historyDraft)return;const form=$("history-form");if(!form)return;const x=historyDraft;x.name=form.elements.name.value;x.date=form.elements.date.value;x.minutes=Number(form.elements.minutes.value);x.rpe=form.elements.rpe.value===""?null:Number(form.elements.rpe.value);x.note=form.elements.note.value;for(const [i,e] of (x.exercises||[]).entries()){for(const [j,s] of e.logs.entries()){const suffix=i+"_"+j;s.reps=form.elements["hr"+suffix].value;s.kg=e.bodyweight?"":form.elements["k"+suffix].value.replace(",",".");s.done=form.elements["hd"+suffix].checked;if(s.done)e.skipped=false}}}
function historyExerciseCard(e,i){const members=circuitMembers(historyDraft.exercises,e);return '<section class="card history-edit-card"><div class="head row between"><span>Oefening '+(i+1)+'/'+historyDraft.exercises.length+(members.length>1?' · '+(members.length===2?'Superset':members.length===3?'Triset':'Circuit'):'')+'</span>'+b(uiIcon("more"),"he-options","quiet menu-icon",'data-i="'+i+'" aria-label="Oefening aanpassen"')+'</div><div class="inside"><h2>'+h(e.name)+'</h2><small>'+(e.skipped?"Overgeslagen":e.mode==="time"?"Tijd in seconden":e.ea?"Per zijde (ea)":e.equipment==="Dumbbell"?"kg per dumbbell":"")+'</small></div>'+e.logs.map((s,j)=>{const suffix=i+"_"+j;return '<div class="history-edit-set '+(e.bodyweight?"bodyweight ":"")+(s.warmup?"warmup":"")+'"><span class="set-number">'+setLabel(e,s,j)+'</span><div class="field"><input name="hr'+suffix+'" aria-label="Set '+(j+1)+' '+(e.mode==="time"?"seconden":"reps")+'" type="text" inputmode="numeric" value="'+h(s.reps)+'"><span class="unit">'+(e.mode==="time"?"sec":"reps")+'</span></div>'+(!e.bodyweight?'<div class="field"><input name="k'+suffix+'" aria-label="Set '+(j+1)+' gewicht" type="text" inputmode="decimal" value="'+h(s.kg)+'"><span class="unit">kg</span></div>':"")+'<label class="he-done"><input type="checkbox" name="hd'+suffix+'" '+(s.done?"checked":"")+' aria-label="Set '+(j+1)+' voltooid"></label>'+b(uiIcon("minus"),"he-remove-set","quiet danger he-remove",'data-i="'+i+'" data-n="'+j+'" aria-label="Set '+(j+1)+' verwijderen"')+'</div>'}).join("")+'<div class="row wrap inside">'+b("+ Set","he-add-set","quiet",'data-i="'+i+'"')+b("+ Warming-up","he-warmup","quiet",'data-i="'+i+'"')+'</div></section>'}
function historyEditor(){const x=historyDraft;if(!x)return history();return header("Training bewerken","historyEditorCancel")+'<form id="history-form" data-form="history" class="stack"><div class="manage-card">'+field("Naam","name",x.name,"text","required maxlength=100")+fieldPair(field("Datum","date",x.date,"date","required"),field("Duur","minutes",x.minutes,"number","required min=1 max=1440"))+rpeField(x.rpe??"")+'<label for="note">Trainingsnotities</label><textarea id="note" name="note" rows="2" maxlength="10000">'+h(x.note||"")+'</textarea></div>'+(x.type==="fitness"?'<p class="form-hint">Vink uitsluitend werkelijk uitgevoerde sets af. Vul de daadwerkelijke reps/tijd en het gewicht in.</p>'+x.exercises.map(historyExerciseCard).join("")+b("+ Oefening toevoegen","he-add","outline full"):"")+'<button class="primary" type="submit">Wijzigingen opslaan</button>'+b("Annuleren","he-cancel","quiet full")+'</form>'}
function cancelHistory(){if(historyDraft&&!confirm("Wijzigingen niet opslaan?"))return;historyDraft=null;libraryReturn=false;go(historyOrigin,true)}
function historyOptions(i){syncHistory();const e=historyDraft?.exercises[i];if(!e)return;const list=historyDraft.exercises,attr='data-i="'+i+'"';showDialog(e.name,'<div class="action-menu">'+menuAction("up","Omhoog","he-move",attr+' data-n="-1" '+(i===0?"disabled":""))+menuAction("down","Omlaag","he-move",attr+' data-n="1" '+(i===list.length-1?"disabled":""))+menuAction("edit","Vervangen","he-replace",attr)+b(e.mode==="time"?"Uitvoering: seconden (wijzigen)":"Uitvoering: reps (wijzigen)","he-mode","outline full",attr)+menuAction("copy","Koppel aan volgende","he-link",attr+' '+(i===list.length-1?"disabled":""))+(e.pairId?menuAction("close","Blok ontkoppelen","he-unlink",attr):"")+menuAction("trash","Oefening verwijderen","he-remove",attr,true)+'</div>',()=>{});$("dialog-form").querySelector('button[type="submit"]').hidden=true}
function historyDelete(){const x=db.history.find(s=>s.id===detailId);if(!x)return;const linked=!!event(x.eventId);showDialog("Training verwijderen",'<p>'+h(x.name)+' · '+h(fmt(x.date))+'</p><p>De geregistreerde prestaties verdwijnen uit je historie en statistieken.</p>'+(linked?'<label class="checklabel"><input type="checkbox" name="alsoPlan"> Ook de gekoppelde geplande activiteit verwijderen</label><p class="form-hint">Zonder vinkje wordt de activiteit weer gepland.</p>':"")+'<label class="checklabel"><input type="checkbox" required name="confirmDelete"> Ik wil deze registratie verwijderen.</label>',f=>{if(!deleteHistory(db,x.id,f.has("alsoPlan"))){alert("Rond de actieve training eerst af.");return}save();detailId=null;go(historyBack==="exerciseProgress"?"progress":historyBack)})}

document.addEventListener("keydown",ev=>{
 if($("dialog").open||ev.isComposing||storageError||updateApplying||restoreBusy)return;
 if(page==="coach"&&ev.target.id==="coach-question"&&ev.key==="Enter"&&!ev.shiftKey&&
    (ev.ctrlKey||ev.metaKey||matchMedia("(pointer:fine)").matches)){
  ev.preventDefault();if(!ev.repeat&&coachInput().trim())document.querySelector(".coach-send")?.click();return;
 }
 if((ev.metaKey||ev.ctrlKey)&&ev.key.toLowerCase()==="s"&&page==="builder"){
  ev.preventDefault();$("builder-form").requestSubmit();
 }
});
function navigateFrom(t,back){
 const destination=t.dataset.page;
 if(page==="builder"&&draft&&destination!=="builder"){
  syncBuilder();
  if(!equal(draft,originalDraft)&&!confirm("Concept verlaten zonder op te slaan?"))return;
  draft=null;
 }
 if(destination==="settings"&&page!=="settings"){
  settingsBack=page==="coach"?"coach":"schemas";
  if(desktopCoach()&&navigator.onLine&&!coachCheckedAt)void desktopCoachAction(desktopCoachRefresh);
 }
 if(!back&&destination===page){window.scrollTo(0,0);return}
 if(back&&page==="exerciseDetail"&&destination==="libraryView"){returnToLibrary();return}
 if(page==="historyEditor"&&destination==="historyEditorCancel"){cancelHistory();return}
 if(destination!=="builder")libraryReturn=false;
 if(back&&page==="preview"&&destination==="programView")opened=previewProgram;
 const restoreTopic=back&&page==="progressDetail"&&destination==="progress";
 go(destination,back||["today","agenda","schemas","progress","settings"].includes(destination),back?"back":"tab");
 if(restoreTopic)document.querySelector('[data-action="progress-topic"][data-id="'+progressTopic+'"]')?.focus({preventScroll:true});
}
function backGestureButton(){
 if(!booted||storageError||queue?.status.failure||restoreBusy||updateApplying||$("app").inert||$("dialog").open||$("app").classList.contains("keyboard-open"))return null;
 return $("app").querySelector('.screen-header [data-action="back"]:not(:disabled)');
}
let workoutTouch=null;
document.addEventListener("touchstart",ev=>{
 const t=ev.touches[0],root=$("app"),target=ev.target;
 const programSwipe=page==="programView"&&!!target.closest(".program-timeline,.program-week-range")&&!target.closest(".timeline-menu");
 workoutTouch=null;
 if(ev.touches.length!==1||!t||$("dialog").open||root.inert||!booted||
    target.closest("input:not(:disabled),select,textarea,button:not(:disabled),label,a,summary,[contenteditable],.drag-handle,.preview-dock,.training-dock,.builder-dock,.rest-dock,#nav,#storage-status")&&!(programSwipe&&target.closest(".timeline-open")))return;
 const inApp=root.contains(target),edge=t.clientX<=32&&(inApp||target===document.body||target===document.documentElement)&&!!backGestureButton();
 const workout=inApp&&["preview","training","builder"].includes(page)&&root.querySelectorAll("[data-workout-page]").length>1;
 if(edge||workout||programSwipe)workoutTouch={x:t.clientX,y:t.clientY,id:t.identifier,view:page,index:workoutPage,edge,workout,programSwipe,programWeek,vertical:false};
},{passive:true});
document.addEventListener("touchmove",ev=>{
 const s=workoutTouch;if(!s||ev.touches.length!==1){workoutTouch=null;return}
 const t=[...ev.touches].find(touch=>touch.identifier===s.id);if(!t)return;
 const dx=t.clientX-s.x,dy=t.clientY-s.y;
 if(Math.abs(dy)>14&&Math.abs(dy)>Math.abs(dx)*1.2)s.vertical=true;
 if(s.edge&&!s.vertical&&dx>12&&dx>Math.abs(dy)*1.6&&ev.cancelable)ev.preventDefault();
},{passive:false});
document.addEventListener("touchcancel",()=>{workoutTouch=null});
document.addEventListener("touchend",ev=>{
 const start=workoutTouch;workoutTouch=null;
 if(!start||start.vertical||page!==start.view||workoutPage!==start.index||$("dialog").open||ev.touches.length)return;
 const t=[...ev.changedTouches].find(touch=>touch.identifier===start.id);if(!t)return;
 const dx=t.clientX-start.x,dy=t.clientY-start.y;
 if(start.edge&&dx>65&&dx>Math.abs(dy)*1.6){
   const back=backGestureButton();if(!back)return;
   suppressClickUntil=Date.now()+350;
   lightFeedback();navigateFrom(back,true);return;
 }
 if(start.programSwipe&&programWeek===start.programWeek&&Math.abs(dx)>65&&Math.abs(dx)>Math.abs(dy)*1.6){
   suppressClickUntil=Date.now()+350;changeProgramWeek(programWeek+Math.sign(-dx));return;
 }
 if(start.workout&&Math.abs(dx)>50&&Math.abs(dx)>Math.abs(dy)*1.5){
   const index=workoutPage+Math.sign(-dx);
   if($("app").querySelector('[data-workout-page="'+index+'"]')){
     suppressClickUntil=Date.now()+350;selectWorkoutPage(index,true);
   }
 }
},{passive:true});
document.addEventListener("toggle",ev=>{const fold=ev.target;if(page==="settings"&&fold.matches?.(".settings-details")&&fold.isConnected)settingsDetailsOpen=fold.open;if(page==="builder"&&fold.matches?.(".builder-fold")&&fold.isConnected){const e=draft?.exercises[Number(fold.dataset.builderIndex)];if(e){if(fold.open)builderClosed.delete(e.id);else builderClosed.add(e.id)}}},true);
document.addEventListener("invalid",ev=>{
  for(let node=ev.target.parentElement;node;node=node.parentElement)if(node.tagName==="DETAILS")node.open=true;
  const panel=ev.target.closest("[data-workout-page]");
  const first=ev.target.form?.querySelector("input:invalid, select:invalid, textarea:invalid");
  if(panel&&first===ev.target)selectWorkoutPage(Number(panel.dataset.workoutPage));
},true);
document.addEventListener("change",ev=>{
  if(page!=="builder")return;
  const match=ev.target.name?.match(/^(workoutGroup|superset)(\d+)$/);
  if(!match)return;
  const [,kind,index]=match;
  const group=ev.target.value;
  syncBuilder();
  const exercise=draft.exercises[blockStart(draft.exercises,Number(index))];
  if(kind==="workoutGroup")exercise.workoutGroup=group;
  const names=workoutPageNames(draft);
  workoutPage=names.indexOf(exerciseGroup(exercise,names));
  removeEmptyDefault(draft);
  render();
});
document.addEventListener("keydown",ev=>{if(page==="training"&&ev.key==="Enter"&&ev.target.dataset.field){ev.preventDefault();focusNext()}});
document.addEventListener("submit",ev=>{if(ev.target.dataset.form==="history"){ev.preventDefault();syncHistory();if(!validateHistoryDraft(historyDraft)){alert("Controleer naam, datum, duur en werkelijke waarden; vink minimaal één uitgevoerde set af.");return}const x=copy(historyDraft);x.name=x.name.trim();for(const e of x.exercises||[]){for(const s of e.logs){s.reps=String(s.reps).replace(",",".");s.kg=String(s.kg).replace(",",".")}}const idx=db.history.findIndex(h=>h.id===x.id);if(idx<0)db.history.push(x);else db.history[idx]=x;detailId=x.id;if(idx<0)historyBack=historyOrigin;historyDraft=null;save();go("historyDetail");return}if(ev.target.dataset.form!=="builder")return;ev.preventDefault();syncBuilder();if(!draft.name.trim()||!draft.exercises.length||!validSupersets(draft.exercises)||draft.exercises.some(e=>!repRange(e.reps)||!validSetTargets(e)||!Number.isInteger(e.warmupCount)||e.warmupCount<0||e.warmupCount>10||(e.warmupCount>0&&(!repRange(e.warmupReps)||(e.warmupKg!==""&&!validKg(e.warmupKg))))||!Number.isInteger(e.sets)||e.sets<1||e.sets>30||!Number.isInteger(e.rest)||e.rest<0||e.rest>900||(!e.bodyweight&&e.kg!==""&&!validKg(e.kg)))){alert("Controleer naam, sets, reps, gewicht en trainingsblokken (2–6 oefeningen met evenveel werksets; geen dropsets in circuit).");return}const idx=db.workouts.findIndex(w=>w.id===draft.id);if(idx<0)db.workouts.push(copy(draft));else db.workouts[idx]=copy(draft);opened={workoutId:draft.id};save();draft=null;go("preview")});
document.addEventListener("input",ev=>{const t=ev.target;if(t.id==="coach-question"){writeDraft(t.value);sizeComposer()}if(t.id==="thread-search"){threadQuery=t.value;updateThreads()}if(t.id==="coach-model"){desktopCoachModel=t.value;try{localStorage.setItem(MODEL_KEY,t.value)}catch{}}if(t.id==="coach-response")coachResponse=t.value;if(page==="builder"&&t.closest(".builder-fold")){const fold=t.closest(".builder-fold"),i=Number(fold.dataset.builderIndex),f=$("builder-form"),summary=fold.querySelector("[data-builder-summary]");if(summary&&f)summary.textContent=builderSummary({sets:f.elements["sets"+i].value,reps:f.elements["reps"+i].value,kg:f.elements["kg"+i]?.value,bodyweight:f.elements["bw"+i].checked,mode:f.elements["mode"+i]?.value,rest:f.elements["rest"+i].value})}if(page==="training"&&t.dataset.field){const s=db.active?.exercises[Number(t.dataset.ex)]?.logs[Number(t.dataset.set)],value=t.value.replace(",",".");if(s&&!s.done&&["reps","kg"].includes(t.dataset.field)&&s[t.dataset.field]!==value){s[t.dataset.field]=value;save();updateAccessory()}}if(page==="schemas"&&t.id==="workout-search"){workoutSearch=t.value;$("workout-results").innerHTML=workoutResults()}if(page==="libraryView"&&t.id==="search"){filters.q=t.value;updateFilters()}});
document.addEventListener("change",ev=>{const t=ev.target;if(t.id==="trend-metric"){
 trendMetric=t.value;
 t.closest(".volume-panel").outerHTML=weekChart();
 $("trend-metric").focus({preventScroll:true});return;
}if(t.id==="program-week-picker"&&page==="programView"){changeProgramWeek(Number(t.value),"select");return}if(t.id==="backup-file"){const f=t.files?.[0];t.value="";selectBackup(f);return}if(page==="builder"&&(t.matches("[data-bodyweight],[data-target-toggle]")||/^mode\d+$|^sets\d+$/.test(t.name||""))){const card=t.closest(".builder-card");syncBuilder();if(card)refreshBuilderCard(Number(card.dataset.order));else render()}if(page==="libraryView"&&(t.id==="muscle"||t.id==="equipment")){filters[t.id==="muscle"?"m":"e"]=t.value;updateFilters()}});
document.addEventListener("focusin",ev=>{const t=ev.target;if(page==="training"&&t.dataset.field&&!t.disabled){activeCell={ex:Number(t.dataset.ex),set:Number(t.dataset.set),field:t.dataset.field};updateAccessory()}else if(!t.closest("#accessory")){activeCell=null;updateAccessory()}});
document.addEventListener("focusout",ev=>{if(ev.target.dataset.field)setTimeout(()=>{if(!document.activeElement?.dataset?.field&&!document.activeElement?.closest("#accessory")){activeCell=null;updateAccessory()}},80)});
$("accessory").addEventListener("pointerdown",e=>e.preventDefault());window.visualViewport?.addEventListener("resize",scheduleViewport);window.visualViewport?.addEventListener("scroll",scheduleViewport);window.addEventListener("resize",scheduleViewport);$("dialog").addEventListener("close",()=>{scheduleViewport();const target=dialogReturnFocus,previous=dialogPreviousFocus;requestAnimationFrame(()=>{if(!$("dialog").open&&target?.isConnected&&!target.disabled&&(document.activeElement===document.body||document.activeElement===previous||$("dialog").contains(document.activeElement)))target.focus({preventScroll:true});if(!$("dialog").open){dialogReturnFocus=null;dialogPreviousFocus=null}})});
document.addEventListener("click",ev=>{const t=ev.target.closest("[data-action]");if(!t||t.disabled||updateApplying||restoreBusy||syncSaving)return;const a=t.dataset.action,i=Number(t.dataset.i),eid=t.dataset.id;if((!booted||storageError||queue?.status.failure)&&!["storage-export","storage-reload"].includes(a))return;dialogTrigger=t;queueMicrotask(()=>{if(dialogTrigger===t)dialogTrigger=null});if(t.closest(".workspace-nav")&&(page==="builder"||page==="historyEditor"||libraryReturn)){
 if(!confirm("Editor verlaten en je concept sluiten?"))return;
 draft=null;historyDraft=null;libraryReturn=false;
}
switch(a){
case "nav":case "back":if($("dialog").open)$("dialog").close();if(t.dataset.page==="coach"){openCoach();break}navigateFrom(t,a==="back");break;
 case "today-week-day":selected=t.dataset.date;week=monday(selected);go("agenda");break;
case "agenda-today":selected=dateToday();week=monday(selected);go("agenda");break;
case "agenda-add":selected=dateToday();week=monday(selected);go("agenda");calendarAdd();break;
case "library-open":libraryReturn=false;libraryScroll=0;libraryFocusId=null;go("libraryView",true);break;
case "exercise-detail":if(libraryReturn||!allLibrary().some(x=>x.id===eid))break;if(page==="libraryView"){libraryScroll=window.scrollY;libraryFocusId=eid}detailExerciseId=eid;go("exerciseDetail");break;
case "cal-mode":calendarMode=t.dataset.mode;try{localStorage.setItem("fm-calendar-mode",calendarMode)}catch{}render();break;
case "cal-step":selected=calendarMode==="month"?monthShift(selected,Number(t.dataset.n)):dateAdd(selected,Number(t.dataset.n)*7);week=monday(selected);render();restorePeriodFocus(a,t.dataset.n);break;
case "cal-today":selected=dateToday();week=monday(selected);render();break;
case "cal-select":selected=t.dataset.date;week=monday(selected);render();break;
case "cal-add-day":selected=t.dataset.date;week=monday(selected);render();calendarAdd();break;
case "cal-add":calendarAdd();break;
case "cal-plan-fitness":$("dialog").close();planWorkout();break;
case "cal-plan-other":$("dialog").close();activityNew();break;
case "activity-new":activityNew();break;case "plan-workout":planWorkout();break;case "event-open":openEvent(event(eid));break;
case "event-copy":duplicatePlan(event(eid));break;
case "event-move":{if(page==="programView")$("dialog").close();const e=event(eid);if(!e||db.history.some(x=>x.eventId===e.id))break;if(db.active?.eventId===e.id){alert("Rond de actieve training eerst af of annuleer deze.");break}showDialog(e.type==="fitness"?"Training verplaatsen":"Activiteit bewerken",'<p class="muted">Alleen deze geplande activiteit.</p>'+(e.type!=="fitness"?field("Naam","name",e.name,"text","required maxlength=100"):"")+fieldPair(field("Datum","date",e.date,"date","required"),field("Tijdstip","time",e.time||"","time"))+field("Verwachte duur (minuten)","minutes",e.minutes||"","number","min=1 max=1440")+b(e.type==="football"||e.type==="match"?"Afgelasten / verwijderen":"Verwijderen","event-delete","quiet danger full",'data-id="'+h(e.id)+'"'),f=>{const date=f.get("date");if(!movePlan(e,date))return;e.time=f.get("time");e.minutes=f.get("minutes")?Number(f.get("minutes")):0;if(e.type!=="fitness")e.name=String(f.get("name")).trim()||types[e.type];save();render()});break}
case "event-delete":{const e=event(eid);if(e&&!db.history.some(x=>x.eventId===e.id)&&db.active?.eventId!==e.id&&confirm(e.type==="football"||e.type==="match"?"Alleen deze activiteit afgelasten? Het coachadvies wordt opnieuw berekend.":"Alleen deze geplande activiteit verwijderen?")){noteCalendarChange(e,null);db.events=db.events.filter(x=>x.id!==eid);$("dialog").close();save();render()}break}
case "schema-tab":{if(schemaTab===eid)break;rememberView();schemaTab=eid;render();window.scrollTo(0,viewPositions.get(viewKey("schemas"))?.y||0);break}
case "schema-add":showDialog("Nieuw schema",b("Nieuw programma","program-new","outline full")+b("Nieuwe workout","workout-new","outline full"),()=>{});$("dialog-form").querySelector('button[type="submit"]').hidden=true;break;
case "program-menu":managementMenu("program",program(eid));break;
case "workout-menu":managementMenu("workout",workout(eid));break;
case "program-edit":$("dialog").close();programEdit(program(eid));break;
case "program-days":$("dialog").close();editProgramDays(program(opened),eid);break;
case "program-entry-delete":{$("dialog").close();const p=program(opened);if(p&&db.events.some(e=>e.programId===p.id&&e.workoutId===eid&&e.id===db.active?.eventId)){alert("Rond de actieve training eerst af.");break}if(p&&confirm("Workout uit dit programma halen? Toekomstige open planning vervalt; historie blijft.")){p.entries=p.entries.filter(e=>e.workoutId!==eid);reconcileProgram(db,p,dateToday(),id,eid);for(const e of db.events){if(e.programId===p.id&&e.workoutId===eid){const values=p.overrides[eid]?.[e.week]||{};e.overrides=Object.fromEntries([...new Set([...Object.keys(values),...Object.keys(e.overrides||{})])].map(k=>[k,{...values[k],...e.overrides?.[k]}]));delete e.programId;delete e.week}}delete p.overrides[eid];save();render()}break}
case "program-archive":{const p=program(eid);if(!p)break;if(!p.archived&&db.events.some(e=>e.programId===p.id&&e.id===db.active?.eventId)){alert("Rond de actieve training eerst af.");break}if(confirm(p.archived?"Programma hervatten? Toekomstige afspraken worden opnieuw zichtbaar.":"Programma archiveren? Toekomstige open afspraken worden verborgen. Historie blijft.")){p.archived=!p.archived;if(p.archived)p.archivedFrom=dateToday();else{const since=p.archivedFrom||dateToday();db.events=db.events.filter(e=>e.programId!==p.id||e.date>=dateToday()||e.date<since||db.history.some(h=>h.eventId===e.id)||db.active?.eventId===e.id);delete p.archivedFrom}save();$("dialog").close();schemaTab=p.archived?"archive":"programs";go("schemas")}break}
case "program-delete":if(confirm("Programma verwijderen? Toekomstige open afspraken vervallen. Historie en workouts blijven behouden.")){if(!removeProgram(db,eid,dateToday())){alert("Rond de actieve training eerst af.");break}save();$("dialog").close();go("schemas")}break;
case "workout-archive":{const w=workout(eid);if(w){w.archived=!w.archived;save();$("dialog").close();schemaTab=w.archived?"archive":"workouts";go("schemas")}break}
case "workout-delete":{const status=workoutDeletion(db,eid);if(status.blocked){alert("Haal de workout eerst uit gekoppelde programma’s en rond actieve trainingen af.");break}if(confirm("Workout verwijderen? "+status.planned+" open afspraken vervallen. Geregistreerde prestaties blijven behouden.")){removeWorkout(db,eid);save();$("dialog").close();go("schemas")}break}
case "workout-new":$("dialog").close();previewBack="schemas";previewProgram=null;newDraft();break;case "workout-open":previewBack="schemas";previewProgram=null;opened={workoutId:eid};go("preview");break;case "workout-edit":$("dialog").close();if(page==="schemas")previewBack="schemas";newDraft(workout(eid));break;
case "workout-duplicate":{$("dialog").close();previewBack="schemas";previewProgram=null;let w=copy(workout(eid));w.id=id();w.archived=false;w.name+=" (kopie)";w.exercises.forEach(e=>e.id=id());newDraft(w);break}
case "copy-round":{
 syncBuilder();
 const list=draft.exercises,first=blockStart(list,i),source=Number(t.dataset.n);
 if(!duplicateRound(list,i,source)){alert("Gebruik gelijke aantallen, maximaal 30 sets.");break}
 for(let k=first;k<list.length;k++){
  refreshBuilderCard(k);
  if(!list[k].supersetNext)break;
 }
 $("builder-form").elements["streps"+i+"_"+(source+1)]?.focus();
 lightFeedback();
 break;
}
case "builder-copy":case "builder-copy-block":$("dialog").close();syncBuilder();duplicateBlock(draft.exercises,i,id,a==="builder-copy-block");render();break;
case "builder-exercise-menu":{
 const e=draft?.exercises[i];if(!e)break;syncBuilder();const attr='data-i="'+i+'"';
 showDialog(e.name,'<div class="action-menu">'+menuAction("up","Omhoog","exercise-up",attr+(i===0?" disabled":""))+menuAction("down","Omlaag","exercise-down",attr+(i===draft.exercises.length-1?" disabled":""))+menuAction("copy","Oefening dupliceren","builder-copy",attr)+menuAction("copy","Blok dupliceren","builder-copy-block",attr)+menuAction("trash","Verwijderen","exercise-remove",attr,true)+'</div>',()=>{});
 $("dialog-form").querySelector('button[type="submit"]').hidden=true;break;
}
case "exercise-up":case "exercise-down":case "exercise-remove":{$("dialog").close();syncBuilder();if(a==="exercise-remove")draft.exercises.splice(i,1);else{let j=i+(a==="exercise-up"?-1:1);if(j>=0&&j<draft.exercises.length)[draft.exercises[i],draft.exercises[j]]=[draft.exercises[j],draft.exercises[i]]}render();break}
case "favorite-toggle":db.favorites=db.favorites.includes(eid)?db.favorites.filter(x=>x!==eid):[...db.favorites,eid];save();if(page==="exerciseDetail"){t.textContent=db.favorites.includes(eid)?"★":"☆";t.setAttribute("aria-pressed",String(db.favorites.includes(eid)))}else updateFilters();break;
case "library-filters":libraryFiltersOpen=!libraryFiltersOpen;$("library-filters").hidden=!libraryFiltersOpen;t.setAttribute("aria-expanded",String(libraryFiltersOpen));break;
case "favorites-filter":favoriteOnly=!favoriteOnly;t.textContent=favoriteOnly?"★ Favorieten":"☆ Favorieten";t.classList.toggle("selected",favoriteOnly);t.setAttribute("aria-pressed",String(favoriteOnly));updateFilters();break;
case "library-pick":syncBuilder();libraryReturn=true;go("libraryView");break;case "filter-clear":favoriteOnly=false;filters={q:"",m:"",e:""};render();break;
case "exercise-pick":{let e=allLibrary().find(x=>x.id===eid);if(e&&libraryReturn&&(draft||libraryReturn==="session"||libraryReturn==="history"))chooseExercise(e);break}
case "library-custom":showDialog("Eigen oefening",field("Naam","name","","text","required maxlength=150")+'<label>Spiergroep</label><select name="muscle">'+options(["Benen","Borst","Rug","Core","Schouders","Armen","Overig"],"Overig")+'</select><label>Apparatuur</label><select name="equipment">'+options(["Barbell","Dumbbell","Machine","Cable","Bodyweight","Kettlebell","Overig"],"Overig")+'</select>',f=>{const name=String(f.get("name")).trim();if(!name)return;let e={id:id(),name,muscle:f.get("muscle"),equipment:f.get("equipment")};db.custom.push(e);save();if(libraryReturn&&(draft||libraryReturn==="session"||libraryReturn==="history"))chooseExercise(e);else render()});break;
case "today-start-event":{
  const e=event(eid);if(e?.type!=="fitness"||!eventTemplate(e)?.exercises.length)break;
  previewBack="today";opened={eventId:e.id,workoutId:e.workoutId};startTraining();break;
}
case "today-start-workout":{
  const w=workout(eid);if(!w||w.archived||!w.exercises.length)break;
  previewBack="today";opened={workoutId:w.id};startTraining();break;
}
case "workout-page":
  selectWorkoutPage(Number(t.dataset.n),true);
  break;
case "demo-workout":{
  const name="Voorbeeldworkout";
  let w=db.workouts.find(item=>item.samplePages&&!item.archived);
  if(!w){
    const entries=[["Benen","squat-benen"],["Bovenlichaam","push-up-borst"],["Core","side-plank-core"]];
    w={id:id(),name,samplePages:true,workoutPages:entries.map(([group])=>group),exercises:entries.map(([group,exerciseId])=>{
      const {logs,...exercise}=sessionExercise(library.find(item=>item.id===exerciseId),id());
      return {...exercise,workoutGroup:group,...(group==="Core"?{mode:"time",reps:"20"}:{})};
    })};
    db.workouts.push(w);
    save();
  }
  workoutPage=0;previewBack=page==="settings"?"settings":"today";previewProgram=null;opened={workoutId:w.id};go("preview");break;
}
case "workout-page-menu":{
  if(page!=="builder"||!draft)break;
  syncBuilder();
  showDialog("Pagina-instellingen",'<div class="action-menu">'+menuAction("plus","Pagina toevoegen","workout-add-page")+menuAction("edit","Pagina hernoemen","workout-rename-page")+menuAction("trash","Pagina verwijderen","workout-remove-page",canRemoveWorkoutPage()?"":"disabled",true)+'</div>',()=>{});
  $("dialog-form").querySelector('button[type="submit"]').hidden=true;break;
}
case "workout-remove-page":{
  if(!canRemoveWorkoutPage())break;
  $("dialog").close();
  syncBuilder();
  const names=workoutPageNames(draft),name=names[workoutPage];
  for(const exercise of draft.exercises){
    if(exercise.workoutGroup===name)delete exercise.workoutGroup;
  }
  draft.workoutPages=names.filter((_,index)=>index!==workoutPage);
  workoutPage=Math.min(workoutPage,draft.workoutPages.length-1);
  render();
  break;
}
case "workout-add-page":case "workout-rename-page":{
  syncBuilder();
  const names=workoutPageNames(draft),renaming=a==="workout-rename-page",index=workoutPage;
  showDialog(renaming?"Pagina hernoemen":"Pagina toevoegen",field("Naam van de pagina","name",renaming?names[index]:"","text","required maxlength=40"),form=>{
    const name=String(form.get("name")).trim();
    if(!name||names.some((existing,i)=>(!renaming||i!==index)&&existing.toLowerCase()===name.toLowerCase())){
      alert("Kies een nieuwe, unieke paginanaam.");
      return;
    }
    if(renaming){
      for(const exercise of draft.exercises){
        if(exerciseGroup(exercise,names)===names[index])exercise.workoutGroup=name;
      }
      draft.workoutPages=names.map((old,i)=>i===index?name:old);
    }else{
      const replaceStarter=names.length===1&&names[0]===defaultWorkoutPage&&!draft.exercises.length;
      draft.workoutPages=replaceStarter?[name]:[...names,name];
      workoutPage=draft.workoutPages.length-1;
    }
    render();
  });
  break;
}
case "chat-list":threadPicker();break;
case "chat-options":threadOptions();break;
case "chat-context":coachSheet("Trainingscontext",coachContext());break;
case "chat-filter":{
 threadArchive=!!i;
 const group=t.closest(".thread-filter");
 group.querySelectorAll("button").forEach(button=>button.setAttribute("aria-pressed",String(button===t)));
 updateThreads();break;
}
case "chat-open":selectChat(eid);break;
case "chat-new":selectChat(null);break;
case "chat-rename":renameThread();break;
case "chat-archive":archiveThread();break;
case "chat-suggest":{
 const input=$("coach-question");
 if(!input)break;
 if(!input.value){input.value=t.textContent;writeDraft(input.value);sizeComposer()}
 input.focus();break;
}
case "chat-end":scrollCoachEnd();$("coach-question")?.focus({preventScroll:true});break;
case "chat-reference":{
 const turn=currentChat()?.turns.find(item=>item.id===eid);
 if(turn)selectChat(null,{thread:space().selected,turn:eid});
 break;
}
case "chat-unlink":writeDraft(coachInput(),true);render();$("coach-question")?.focus();break;
case "chat-backup":void store.originalCoachState(eid).then(data=>{if(data)downloadJSON(data,"fitness-manager-voor-"+(eid||"dev12")+".json")}).catch(()=>alert("Herstelkopie lezen mislukt."));break;
case "chat-proposal":{
 const turn=currentChat()?.turns.find(item=>item.id===eid);
 if(turn?.workout)coachSheet(turn.workout.weeks?"Programma bekijken":"Workout bekijken",coachWorkoutCard(turn));
 break;
}
case "chat-sync":void runCoachSync(eid,true);break;
case "chat-unpair":void disconnectCoach(eid);break;

case "coach-open":openCoach();break;
 case "coach-native-refresh":void desktopCoachAction(desktopCoachRefresh);break;
 case "coach-native-connect":void desktopCoachAction(async bridge=>{desktopCoachSession=await bridge.connect();await desktopCoachRefresh(bridge)});break;
 case "coach-native-reconsent":void desktopCoachAction(async bridge=>{desktopCoachSession=await bridge.reconsent();await desktopCoachRefresh(bridge)});break;
 case "coach-native-disconnect":void desktopCoachAction(async bridge=>{desktopCoachSession=await bridge.disconnect();coachCheckedAt=0;coachResponse="";await desktopCoachRefresh(bridge)});break;
 case "coach-native-cancel":void desktopCoach()?.cancel().catch(()=>{});break;
 case "coach-native-usage":void desktopCoach()?.usage().catch(()=>{});break;
 case "coach-native-ask":desktopCoachAsk();break;
 case "coach-profile":coachProfileDialog();break;
 case "coach-privacy":coachPrivacy();break;
 case "coach-consent":if($("dialog").open)$("dialog").close();coachConsentDialog();break;
 case "coach-revoke":setCoachConsent(false);if($("dialog").open)$("dialog").close();render();break;
 case "coach-clear":coachClear();break;
 case "coach-plan":planCoachWorkout(eid);break;
 case "coach-save-workout":coachSaveWorkout(eid);break;
 case "coach-export":coachExport();break;
 case "coach-copy":coachCopy();break;
 case "coach-import":coachImport();break;
 case "coach-draft":coachDraft();break;
 case "today-workouts":schemaTab="workouts";workoutSearch="";go("schemas");break;
case "start":startTraining();break;case "resume":trainingBack=page==="agenda"?"agenda":"today";go("training");break;case "check":mark(Number(t.dataset.ex),Number(t.dataset.set));break;
case "next-input":focusNext();break;
case "apply":{if(!activeCell)break;const c=activeCell,e=db.active.exercises[c.ex];if(copyField(e,c.set,c.field)){save();document.querySelectorAll('input[data-ex="'+c.ex+'"][data-field="'+c.field+'"]').forEach(input=>{let j=Number(input.dataset.set);if(j!==c.set&&!e.logs[j].done)input.value=e.logs[j][c.field]})}break}
case "session-add":sessionReplace=-1;sessionNewGroup=document.querySelector(".workout-page:not([hidden])")?.dataset.workoutName;libraryReturn="session";go("libraryView");break;
case "training-details":{const list=page==="training"?db.active?.exercises:page==="preview"?snapshot(opened?.eventId?eventTemplate(event(opened.eventId)):workout(opened?.workoutId)).filter(Boolean):null;const e=list?.[i];if(e)trainingDetails(e,circuitMembers(list,e));break}
case "session-options":{const e=db.active?.exercises[i];if(!e)break;const locked=!canChangeExercise(e),members=circuitMembers(db.active.exercises,e);showDialog(e.name,'<p class="form-hint">Wijzig alleen deze training. Verplaatsen of vervangen kan een superset loskoppelen.</p><div class="action-menu">'+menuAction("plus","Warming-upset toevoegen","add-warmup",'data-i="'+i+'" '+(e.logs.some(s=>s.done&&!s.warmup)?"disabled":""))+menuAction("copy","Laatste werkset kopiëren","repeat-set",'data-i="'+i+'" '+(e.logs.some(s=>s.done&&!s.warmup)?"":"disabled"))+(hasTrainingDetails(e,members)?menuAction("info","Instructies / richtwaarden","training-details",'data-i="'+i+'"'):"")+menuAction("up","Omhoog","session-move",'data-i="'+i+'" data-n="-1" '+(i===0?"disabled":""))+menuAction("down","Omlaag","session-move",'data-i="'+i+'" data-n="1" '+(i===db.active.exercises.length-1?"disabled":""))+menuAction("edit","Vervangen","session-replace",'data-i="'+i+'" '+(locked?"disabled":""))+menuAction("chevron","Overslaan","session-skip",'data-i="'+i+'" '+(locked?"disabled":""))+(locked?'<small>Afgevinkte sets blijven beschermd.</small>':"")+'</div>',()=>{});$("dialog-form").querySelector('button[type="submit"]').hidden=true;break}
case "session-move":$("dialog").close();if(moveSessionExercise(db.active.exercises,i,i+Number(t.dataset.n))){save();render()}break;
case "session-replace":if(canChangeExercise(db.active?.exercises[i])&&confirm("Oefening vervangen? Niet-afgevinkte invoer vervalt.")){$("dialog").close();sessionReplace=i;libraryReturn="session";go("libraryView")}break;
case "session-skip":$("dialog").close();if(skipSessionExercise(db.active.exercises,i)){save();render()}break;
case "remove-set-menu":{const e=db.active?.exercises[i];if(!e||e.logs.length<=1)break;const available=e.logs.map((s,j)=>({s,j})).filter(x=>!x.s.done);if(!available.length)break;showDialog("Set verwijderen",'<p class="muted">Alleen deze training verandert. Afgevinkte sets blijven staan.</p><label for="set-index">Set</label><select name="set-index" id="set-index">'+available.slice().reverse().map(({s,j})=>'<option value="'+j+'">'+(s.warmup?"Warming-up ":"Set ")+setLabel(e,s,j)+(s.extra?" (extra)":"")+(s.reps||s.kg?" · "+h(s.reps||"–")+(e.mode==="time"?" sec":" reps")+(e.bodyweight?"":" / "+h(s.kg||"–")+" kg"):"")+'</option>').join("")+'</select>',f=>{const j=Number(f.get("set-index"));const removed=e.logs[j];if(e.pairId&&removed&&!removed.warmup&&!removed.extra&&!confirm("Deze werkset verwijderen verbreekt de superset. Doorgaan?"))return;if(removeSessionSet(e,j)){const unlink=!!(e.pairId&&removed&&!removed.warmup&&!removed.extra);if(removed&&!removed.warmup&&!removed.extra)unlinkPair(db.active.exercises,e.pairId);save();if(unlink)render();else replaceTrainingCard(i)}});break}
case "next-work":jumpToNextSet();break;
case "repeat-set":case "add-warmup":{
 $("dialog").close();
 const exercise=db.active.exercises[i];
 if(!insertSessionSet(exercise,a==="add-warmup")){alert("Controleer het maximum van 10 warming-upsets en 30 werksets.");break}
 save();replaceTrainingCard(i);lightFeedback();break;
}
case "extra-set":if(addExtraSet(db.active.exercises[i])){save();replaceTrainingCard(i)}else alert("Maximaal 30 sets per oefening.");break;
case "rest-extend":db.active.restUntil=extendRest(db.active.restUntil,Date.now(),15);save();tick();break;
case "rest-skip":db.active.restUntil=0;save();tick();break;case "history-toggle":expanded.has(eid)?expanded.delete(eid):expanded.add(eid);if(page==="training")refreshTrainingHistory(eid);else render();break;
case "training-menu":showDialog("Trainingopties",'<div class="action-menu">'+menuAction("trash","Training annuleren","cancel-training","",true)+'</div>',()=>{});$("dialog-form").querySelector('button[type="submit"]').hidden=true;break;
case "finish":finish();break;case "cancel-training":if(confirm("Actieve training annuleren?")){$("dialog").close();db.active=null;save();go(trainingBack==="agenda"?"agenda":"today")}break;
case "history-open":historyBack=["agenda","today","exerciseProgress","programView"].includes(page)?page:"history";detailId=eid;go("historyDetail");break;case "history-edit":historyEdit();break;
case "history-new":$("dialog").close();manualHistory();break;
case "history-delete":historyDelete();break;
case "he-cancel":cancelHistory();break;
case "he-add":syncHistory();historyReplace=-1;libraryReturn="history";go("libraryView");break;
case "he-options":historyOptions(i);break;
case "he-add-set":case "he-warmup":{syncHistory();const e=historyDraft.exercises[i],warm=a==="he-warmup";if(e.logs.filter(s=>!!s.warmup===warm).length>=(warm?10:30))break;const log={reps:"",kg:"",done:false,...(warm?{warmup:true}:{extra:true})};if(warm)e.logs.splice(e.logs.filter(s=>s.warmup).length,0,log);else e.logs.push(log);e.skipped=false;render();break}
case "he-remove-set":{syncHistory();const e=historyDraft.exercises[i],j=Number(t.dataset.n);if(e.logs.length<=1){alert("Verwijder de oefening als je de laatste set wilt verwijderen.");break}if(e.logs[j]?.done&&!confirm("Geregistreerde set verwijderen uit dit concept?"))break;e.logs.splice(j,1);render();break}
case "he-remove":syncHistory();if(confirm("Oefening verwijderen uit dit concept?")){unlinkPair(historyDraft.exercises,historyDraft.exercises[i].pairId);historyDraft.exercises.splice(i,1);$("dialog").close();render()}break;
case "he-replace":syncHistory();if(confirm("Oefening vervangen? De bijbehorende setwaarden vervallen in het concept.")){$("dialog").close();historyReplace=i;libraryReturn="history";go("libraryView")}break;
case "he-move":syncHistory();moveSessionExercise(historyDraft.exercises,i,i+Number(t.dataset.n));$("dialog").close();render();break;
case "he-link":case "he-unlink":syncHistory();if(!historyBlock(historyDraft.exercises,i,a==="he-link")){alert("Kies een aansluitend blok van maximaal zes oefeningen.");break}$("dialog").close();render();break;
case "he-mode":{syncHistory();const e=historyDraft.exercises[i];if(!confirm("Uitvoering wijzigen? Controleer alle daadwerkelijke setwaarden opnieuw."))break;e.mode=e.mode==="time"?"reps":"time";if(e.mode==="time"){e.bodyweight=true;e.ea=false;e.kg="";for(const s of e.logs)s.kg=""}for(const s of e.logs){s.reps="";s.done=false}$("dialog").close();render();break}
case "muscle-week":
case "load-week":
case "summary-week":{
  const step=Number(t.dataset.n),target=dateAdd(progressStart,7*step);
  if(target>monday(dateToday()))break;
  progressStart=target;
  if(a==="summary-week")refreshProgressRegion(".week-focus",progressWeek());
  if(a==="load-week")refreshProgressRegion(".load-region",loadPanel());
  if(a==="muscle-week")refreshProgressRegion(".muscle-panel",musclePanel());
  restorePeriodFocus(a,t.dataset.n);
  break;
}
case "progress-topic":
  if(!Object.hasOwn(progressTopics,eid))break;
  progressTopic=eid;
  go("progressDetail");
  break;
case "progress-open":progressBack=["exerciseDetail","libraryView","progressDetail"].includes(page)?page:"progress";selectedExercise=eid;progressVariant="";progressMetric="weight";go("exerciseProgress");break;case "progress-period":progressMonths=Number(t.dataset.n);refreshProgressRegion(".exercise-progress-content",exerciseProgress(),a,"n",t.dataset.n);break;case "progress-metric":progressMetric=eid;refreshProgressRegion(".exercise-progress-content",exerciseProgress(),a,"id",eid);break;case "progress-variant":progressVariant=eid;refreshProgressRegion(".exercise-progress-content",exerciseProgress(),a,"id",eid);break;
case "recovery":recoveryDialog();break;
case "program-new":$("dialog").close();newProgram();break;case "program-open":programBack=page==="today"?"today":"schemas";opened=eid;programWeekId=null;go("programView");break;case "program-week":changeProgramWeek(programWeek+Number(t.dataset.n),a,t.dataset.n);break;case "program-week-select":changeProgramWeek(Number(t.dataset.n),a,t.dataset.n);break;
case "program-workout-open":{if(page!=="programView"||!workout(eid))break;previewProgram=opened;previewBack="programView";workoutPage=0;opened={workoutId:eid};go("preview");break}
case "program-event-menu":{const e=event(eid);if(!e||db.history.some(x=>x.eventId===e.id))break;showDialog(workout(e.workoutId)?.name||e.name||"Training",'<div class="action-menu">'+menuAction("agenda","Verplaatsen","event-move",'data-id="'+h(e.id)+'"')+'</div>',()=>{});$("dialog-form").querySelector('button[type="submit"]').hidden=true;break}case "program-entry-menu":{const w=workout(eid),attr='data-id="'+h(eid)+'"';showDialog(w?.name||"Workout",'<div class="action-menu">'+menuAction("dumbbell","Workout bewerken","program-edit-template",attr)+menuAction("edit","Richtwaarden per week","week-targets",attr)+menuAction("agenda","Weekdagen wijzigen","program-days",attr)+menuAction("trash","Uit programma halen","program-entry-delete",attr,true)+'</div>',()=>{});$("dialog-form").querySelector('button[type="submit"]').hidden=true;break}case "program-edit-template":{
 $("dialog").close();
 if(!confirm("Wijzigingen aan deze workout gelden voor alle toekomstige trainingen met dit schema."))break;
 previewProgram=opened;previewBack="programView";newDraft(workout(eid));break;
}
case "program-add":addProgramWorkout();break;case "week-targets":$("dialog").close();weekTargets(eid);break;
case "week-copy":{if(!confirm("Richtwaarden van de volgende week vervangen?"))break;const f=$("dialog-form");for(let j=0;j<Number(t.dataset.count);j++)for(const prefix of ["r","k"]){const src=f.elements[prefix+i+"_"+j],dst=f.elements[prefix+(i+1)+"_"+j];if(src&&dst)dst.value=src.value}break}
case "program-duplicate":{$("dialog").close();let p=copy(program(eid));showDialog("Programma dupliceren",field("Naam","name",p.name+" (kopie)","text","required")+field("Startdatum","start",dateToday(),"date","required"),f=>{p.id=id();p.archived=false;delete p.archivedFrom;p.name=f.get("name");p.start=f.get("start");const newOverrides={};p.entries.forEach(en=>{const original=workout(en.workoutId);const w=copy(original),oldId=w.id;w.id=id();w.archived=false;w.name+=" (kopie)";const ids={};w.exercises.forEach(e=>{const old=e.id;e.id=id();ids[old]=e.id});db.workouts.push(w);newOverrides[w.id]={};for(const [weekNo,exs] of Object.entries(p.overrides[oldId]||{})){newOverrides[w.id][weekNo]={};for(const [oldEx,values] of Object.entries(exs)){if(ids[oldEx])newOverrides[w.id][weekNo][ids[oldEx]]=values}}en.workoutId=w.id;occurrences(p.start,p.weeks,en.days).forEach(o=>db.events.push({id:id(),type:"fitness",programId:p.id,workoutId:w.id,...o}))});p.overrides=newOverrides;db.programs.push(p);save();opened=p.id;go("programView")});break}
case "dialog-close":$("dialog").close();break;
case "update-check":checkUpdate(true);break;
case "update-apply":applyUpdate();break;
case "backup-select":$("backup-file").click();break;case "backup-previous":exportPrevious();break;
case "sync-now":void runSync(true);break;
case "sync-off":void disconnectSync();break;
case "sync-previous":exchange(null,false,true).then(({head,instance})=>{
 if(instance!==store.sync?.instance)throw Error();
 if(head)downloadJSON(head.payload,"fitness-manager-server-"+head.revision+".json");
 else syncStatus("Nog geen vorige serverversie");
}).catch(()=>syncStatus("Serverkopie niet beschikbaar"));break;
case "sync-export":store.migration().then(data=>downloadJSON(data,"fitness-manager-voor-koppeling.json")).catch(()=>syncStatus("Kopie niet beschikbaar"));break;
case "export":downloadJSON(db,"fitness-manager-"+dateToday()+".json");break;
case "storage-export":exportRecovery();break;
case "storage-reload":if(confirm("Herlaad na export. Niet-opgeslagen wijzigingen kunnen verloren gaan."))location.reload();break;
case "persist-storage":{if(!navigator.storage?.persist){alert("Deze browser ondersteunt deze aanvraag niet.");break}navigator.storage.persist().then(granted=>alert(granted?"Browseropslag is als blijvend gemarkeerd. Blijf back-ups maken.":"De browser heeft blijvende opslag niet toegekend. Blijf back-ups maken.")).catch(()=>alert("Aanvraag niet gelukt."));break}
}});

let swipeStart=null,dragStart=null,suppressClickUntil=0;
document.addEventListener("pointerdown",ev=>{if(!ev.isPrimary)return;const handle=ev.target.closest(".drag-handle");if(page==="builder"&&handle){dragStart={id:ev.pointerId,from:Number(handle.dataset.i),to:Number(handle.dataset.i),y:ev.clientY};handle.setPointerCapture?.(ev.pointerId);ev.preventDefault();return}if(page==="agenda"&&ev.target.closest(".cal-grid,.cal-week-list"))swipeStart={id:ev.pointerId,x:ev.clientX,y:ev.clientY}});
document.addEventListener("pointermove",ev=>{if(!dragStart||ev.pointerId!==dragStart.id)return;const cards=[...document.querySelectorAll(".builder-card")];const target=cards.find(c=>{const r=c.getBoundingClientRect();return ev.clientY>=r.top&&ev.clientY<=r.bottom});if(target)dragStart.to=Number(target.dataset.order);cards.forEach(c=>c.classList.toggle("drag-target",Number(c.dataset.order)===dragStart.to));if(ev.clientY<75)window.scrollBy(0,-12);else if(ev.clientY>window.innerHeight-85)window.scrollBy(0,12)});
document.addEventListener("pointerup",ev=>{if(dragStart&&ev.pointerId===dragStart.id){const d=dragStart;dragStart=null;document.querySelectorAll(".drag-target").forEach(c=>c.classList.remove("drag-target"));if(Math.abs(ev.clientY-d.y)>12&&d.from!==d.to){syncBuilder();moveItem(draft.exercises,d.from,d.to);suppressClickUntil=Date.now()+350;render()}return}if(!swipeStart||ev.pointerId!==swipeStart.id)return;const s=swipeStart;swipeStart=null;const dx=ev.clientX-s.x,dy=ev.clientY-s.y;if(page==="agenda"&&Math.abs(dx)>65&&Math.abs(dx)>1.6*Math.abs(dy)){const delta=dx<0?1:-1;selected=calendarMode==="month"?monthShift(selected,delta):dateAdd(selected,delta*7);week=monday(selected);suppressClickUntil=Date.now()+350;render()}});
document.addEventListener("pointercancel",()=>{swipeStart=null;dragStart=null;document.querySelectorAll(".drag-target").forEach(c=>c.classList.remove("drag-target"))});
document.addEventListener("click",ev=>{if(Date.now()<suppressClickUntil){ev.stopImmediatePropagation();ev.preventDefault()}},true);

window.addEventListener("online",()=>{
 storageStatus();coachCheckedAt=0;
 if(page==="coach"&&!desktopCoachBusy&&!$("dialog").open){if(desktopCoach())openCoach();else render()}
});
window.addEventListener("offline",()=>{
 storageStatus();coachCheckedAt=0;
 if(page==="coach"&&!desktopCoachBusy&&!$("dialog").open){
  const input=$("coach-question"),focused=input&&document.activeElement===input;
  render();
  if(focused)$("coach-question")?.focus({preventScroll:true});
 }
 for(const scope of Object.keys(coachClients))if(store.coachSync[scope])coachStatusFor(scope,"Offline · lokaal opgeslagen");
});
window.addEventListener("storage",ev=>{if(ev.key===COACH_CONSENT_KEY||ev.key===null){coachConsentEpoch++;coachConsentOverride=null;}});
window.addEventListener("pagehide",()=>{foregroundTicker.sync(false);void queue?.flush()});
window.addEventListener("beforeunload",ev=>{if(restoreBusy||queue?.status.pending||queue?.status.failure){ev.preventDefault();ev.returnValue=""}});
desktopWidth.addEventListener("change",()=>{
 if(booted&&["today","progress","programView","coach"].includes(page)&&!$("dialog").open)render();
 document.querySelectorAll("[data-plan]").forEach(node=>node.draggable=desktopWidth.matches);
});
initStorage();
initUpdates();
window.addEventListener("online",()=>checkUpdate());document.addEventListener("visibilitychange",()=>{syncTicker();if(document.visibilityState==="visible")checkUpdate();else void queue?.flush()});
window.addEventListener("pageshow",syncTicker);
window.addEventListener("pageshow",refreshToday);
document.addEventListener("visibilitychange",refreshToday);
$("dialog").addEventListener("close",refreshToday);
