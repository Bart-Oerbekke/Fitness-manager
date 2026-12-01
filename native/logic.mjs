import { snapshot, confirmSet, copyField, validReps, validKg, restAfterSet, addExtraSet, removeSessionSet, validateHistoryDraft, exerciseMetrics } from '../src/core.mjs';

export const VERSION='0.30.0';
export const SAMPLE={id:'native-demo-template',name:'Voorbeeldtraining',exercises:[
 {id:'native-demo-squat',exerciseId:'squat-barbell-benen',name:'Squat',equipment:'Barbell',sets:3,reps:'6–10',kg:'20',rest:90,bodyweight:false,ea:false,mode:'reps'},
 {id:'native-demo-rdl',exerciseId:'romanian-deadlift-barbell-benen',name:'Romanian Deadlift',equipment:'Barbell',sets:3,reps:'8–12',kg:'20',rest:90,bodyweight:false,ea:false,mode:'reps'},
 {id:'native-demo-pushup',exerciseId:'push-up-borst',name:'Push-up',equipment:'Bodyweight',sets:3,reps:'8–12',kg:'',rest:60,bodyweight:true,ea:false,mode:'reps'}
]};
export function emptyState(){return {version:1,active:null,history:[]}}
const clone=x=>JSON.parse(JSON.stringify(x));
export function localDate(now){const d=new Date(now);return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')}
export function counts(session){const logs=session?.exercises.flatMap(e=>e.logs)||[];return {done:logs.filter(s=>s.done).length,total:logs.length}}
export function secondsLeft(until,now=Date.now()){return Math.max(0,Math.ceil((until-now)/1000))}
export function clock(seconds){return Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0')}
export function validSession(s){
 return !!s&&typeof s.id==='string'&&s.workoutId===SAMPLE.id&&s.type==='fitness'&&typeof s.name==='string'&&Number.isFinite(s.started)&&Number.isFinite(s.restUntil)&&typeof s.date==='string'&&Array.isArray(s.exercises)&&s.exercises.length===SAMPLE.exercises.length&&s.exercises.every((e,i)=>e.id===SAMPLE.exercises[i].id&&Array.isArray(e.logs)&&e.logs.length>=1&&e.logs.length<=30&&e.logs.every(l=>typeof l.reps==='string'&&typeof l.kg==='string'&&typeof l.done==='boolean'&&(!l.done||validReps(l.reps)&&(e.bodyweight||validKg(l.kg)))));
}
export function decodeState(raw){
 if(raw==null)return emptyState();
 const state=JSON.parse(raw);
 if(!state||state.version!==1||!Array.isArray(state.history)||state.history.some(s=>!validateHistoryDraft(s)||typeof s.id!=='string')||(state.active!==null&&!validSession(state.active)))throw Error('Ongeldige lokale prototypegegevens. Niet overschreven.');
 return state;
}
export function transition(state,action,now=Date.now()){
 if(action.type==='start'){
   if(state.active)return state;
   return {...state,active:{id:action.id,workoutId:SAMPLE.id,type:'fitness',name:SAMPLE.name,date:localDate(now),started:now,restUntil:0,exercises:snapshot(SAMPLE)}};
 }
 if(!state.active)return state;
 const next={...state,active:clone(state.active)},session=next.active;
 const ex=session.exercises[action.ex],row=ex?.logs[action.set];
 switch(action.type){
  case 'input': {
   if(!row||row.done||!['reps','kg'].includes(action.field)||(action.field==='kg'&&ex.bodyweight))return state;
   const value=String(action.value).replace(',','.').slice(0,12);
   if(row[action.field]===value)return state;
   row[action.field]=value;return next;
  }
  case 'copy':
   if(!ex||!row||row.done||!copyField(ex,action.set,action.field))throw Error('Vul eerst een geldige waarde in.');
   return next;
  case 'mark': {
   if(!row)return state;
   // Do not turn target ranges or placeholders into performed repetitions.
   if(!row.done&&(!validReps(row.reps)||(!ex.bodyweight&&!validKg(row.kg))))throw Error('Vul de werkelijke reps en het gewicht in.');
   const result=confirmSet(ex,action.set);
   if(result.status==='checked')session.restUntil=now+1000*restAfterSet(session.exercises,action.ex,action.set);
   else if(result.status==='unchecked')session.restUntil=0;
   else throw Error('Controleer de setinvoer.');
   return next;
  }
  case 'add':if(!ex||!addExtraSet(ex))return state;return next;
  case 'remove': {
   if(!ex)return state;
   const index=ex.logs.findLastIndex(l=>!l.done);
   if(!removeSessionSet(ex,index))throw Error('Er moet minimaal één set overblijven. Voltooide sets worden niet verwijderd.');
   return next;
  }
  case 'rest-add':if(secondsLeft(session.restUntil,now)===0)return state;session.restUntil+=15000;return next;
  case 'rest-skip':session.restUntil=0;return next;
  case 'finish':{
   const {done}=counts(session);
   if(!done)throw Error('Vink minimaal één uitgevoerde set af.');
   const record={...session,minutes:Math.max(1,Math.min(1440,Math.round((now-session.started)/60000))),finished:now,rpe:null};
   delete record.restUntil;
   if(!validateHistoryDraft(record))throw Error('De training bevat ongeldige waarden.');
   return {...state,active:null,history:[record,...state.history]};
  }
  case 'cancel':return {...state,active:null};
  default:return state;
 }
}
// Persistence is committed before the UI publishes the next snapshot.
export function commit(state,action,write,now=Date.now()){
 const next=transition(state,action,now);
 if(next!==state)write(JSON.stringify(next));
 return next;
}
export function records(state){
 return SAMPLE.exercises.flatMap(e=>exerciseMetrics(state.history,e.exerciseId).map(v=>({id:e.id,name:v.name,value:v.bodyweight?v.maxReps+' reps':v.maxWeight+' kg'})));
}
