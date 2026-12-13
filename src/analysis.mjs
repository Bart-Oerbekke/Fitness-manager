import {dateAdd,exerciseMetrics,muscleStats,sportLoad,visibleEvents} from "./core.mjs";

export function discipline(session) {
 if(session.type==="match"||session.type==="football")return "football";
 if(session.type==="fitness")return "fitness";
 return /\b(hardlop\w*|hardgelopen|looptraining|running|run|joggen|duurloop|intervalrun|trailrun)\b/i.test(session.name||"")?"running":"other";
}

export function weekSeries(state,library,start,today) {
 const events=visibleEvents(state,today);
 const completed=new Set(state.history.filter(s=>s.date<=today).map(s=>s.eventId).filter(Boolean));
 return Array.from({length:8},(_,index)=>{
  const from=dateAdd(start,(index-7)*7);
  const end=dateAdd(from,6);
  const inPeriod=x=>x.date>=from&&x.date<=end&&x.date<=today;
  const sessions=state.history.filter(inPeriod);
  const planned=events.filter(inPeriod);
  const recovery=state.recovery.filter(inPeriod);
  const {rated,load,minutes}=sportLoad(sessions,from,end);
  const sports={football:0,fitness:0,running:0,other:0};
  for(const session of sessions)sports[discipline(session)]+=session.minutes;
  const muscles=muscleStats(sessions,library,from,end);
  const groups=Object.values(muscles);
  const average=field=>recovery.length?recovery.reduce((sum,row)=>sum+row[field],0)/recovery.length:null;
  return {
   from,minutes,sports,muscles,rated,load:rated?load:null,intensity:rated?load/rated:null,
   sets:groups.reduce((sum,g)=>sum+g.sets+g.timedSets,0),
   volume:groups.reduce((sum,g)=>sum+g.kg,0),
   planned:planned.length,completed:planned.filter(e=>completed.has(e.id)).length,
   sessions:sessions.length,logged:recovery.length,sleep:average("sleep"),energy:average("energy"),soreness:average("soreness")
  };
 });
}

export function programResults(state,today) {
 const events=visibleEvents(state,today).filter(e=>e.date<=today);
 const history=state.history.filter(s=>s.date<=today&&s.eventId);
 return state.programs.map(program=>{
  const ids=new Set(events.filter(e=>e.programId===program.id).map(e=>e.id));
  const finished=history.filter(s=>ids.has(s.eventId));
  const scored=finished.map(s=>({...s,exercises:(s.exercises||[]).filter(e=>!e.skipped)}));
  const exercises=new Set(scored.flatMap(s=>s.exercises).map(e=>e.exerciseId));
  const comparisons=[];
  for(const id of exercises){
   for(const variant of exerciseMetrics(scored,id)){
    const metric=variant.bodyweight?"maxReps":"maxWeight";
    const first=variant.rows[0],last=variant.rows.at(-1);
    if(first.date===last.date)continue;
    comparisons.push({id,name:variant.name,equipment:variant.equipment,each:variant.ea,unit:variant.bodyweight?"reps":"kg",first:first[metric],last:last[metric]});
   }
  }
  return {name:program.name,planned:ids.size,completed:new Set(finished.map(s=>s.eventId)).size,comparisons};
 }).filter(row=>row.planned>0);
}
