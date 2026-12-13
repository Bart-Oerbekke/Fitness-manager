import test from "node:test";
import assert from "node:assert/strict";
import {weekSeries,programResults} from "../src/analysis.mjs";
import {exerciseMetrics} from "../src/core.mjs";
import {emptyState} from "../src/storage.mjs";
const today="2026-12-13",monday="2026-12-07";
test("separates plan dates, actual dates, missing effort, sports and recovery",()=>{
 const db=emptyState();
 db.events.push({id:"game",type:"match",date:"2026-12-06"});
 db.history.push({type:"match",minutes:60,rpe:7,eventId:"game",date:monday},{type:"other",name:"Hardlopen 5 km",minutes:20,date:today});
 db.recovery.push({date:monday,sleep:3,energy:5,soreness:1});
 const rows=weekSeries(db,[],monday,today);
 assert.equal(rows.at(-2).completed,1);
 assert.equal(rows.at(-2).load,null);
 assert.equal(rows.at(-2).energy,null);
 const last=rows.at(-1);
 assert.deepEqual(last.sports,{fitness:0,football:60,running:20,other:0});
 assert.equal(last.minutes,80);
 assert.equal(last.rated,60);
 assert.equal(last.intensity,7);
 assert.equal(last.load,420);
 assert.equal(last.energy,5);
 assert.equal(last.planned,0);
});
test("program performance compares like exercises on different days without warmups",()=>{
 const db=emptyState();
 db.programs=[{id:"p",name:"Kracht"}];
 for(const [index,date] of [monday,today].entries()){
  db.events.push({id:"p"+index,date,programId:"p",type:"fitness"});
  db.history.push({id:"h"+index,type:"fitness",date,eventId:"p"+index,minutes:60,exercises:[
   {exerciseId:"press",name:"Press",equipment:"Barbell",muscle:"Borst",logs:[
    {done:true,reps:"5",kg:"80",warmup:true},{done:true,reps:"8",kg:String(30+5*index)}]}
  ]});
 }
 const [program]=programResults(db,today);
 assert.equal(program.completed,2);
 assert.equal(program.comparisons[0].first,30);
 assert.equal(program.comparisons[0].last,35);
 const last=weekSeries(db,[],monday,today).at(-1);
 assert.equal(last.volume,520);
 assert.equal(last.sets,2);
});
test("overgeslagen oefening telt niet mee voor records of volume",()=>{
 const session={type:"fitness",date:today,exercises:[{exerciseId:"press",name:"Press",skipped:true,logs:[{done:true,reps:"8",kg:"80"}]}]};
 assert.deepEqual(exerciseMetrics([session],"press"),[]);
 assert.equal(weekSeries({...emptyState(),history:[session]},[],monday,today).at(-1).volume,0);
});
