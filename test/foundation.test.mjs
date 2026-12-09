import test from "node:test";
import assert from "node:assert/strict";
import {emptyState,parseBackup} from "../src/storage.mjs";
import {readImportCandidates,backupSummary,createVisibleTicker,createUpdateGate} from "../src/foundation.mjs";
// Synthetic version-1 fixture based on the 0.19.1 backup contract, not personal data.
const old=()=>({...emptyState(),events:[{id:"football-1",type:"football",name:"Team",date:"2026-12-01",minutes:90}],history:[{id:"match-1",type:"match",name:"Match",date:"2026-11-29",minutes:90}]});
test("old version-1 backup and recovery candidates remain independent and never auto merge",()=>{
 const raw=old();delete raw.recovery;delete raw.favorites;
 const plain=readImportCandidates(JSON.stringify(raw));assert.equal(plain.recovery,false);assert.equal(plain.candidates[0].state.history[0].id,"match-1");
 const archive={kind:"fitness-manager-recovery",current:old(),stored:emptyState(),legacyRaw:JSON.stringify(raw),reason:"conflict"};
 const x=readImportCandidates(JSON.stringify(archive));assert.equal(x.recovery,true);assert.deepEqual(x.candidates.map(c=>c.key),["current","stored","legacy"]);assert.equal(backupSummary(x.candidates[0].state).history,1);assert.equal(backupSummary(x.candidates[1].state).history,0);
 archive.current={version:2};const partial=readImportCandidates(JSON.stringify(archive));assert.equal(partial.rejected.length,1);assert.equal(partial.candidates.length,2);
 assert.throws(()=>parseBackup(JSON.stringify(archive)));assert.throws(()=>readImportCandidates(JSON.stringify({...archive,stored:null,legacyRaw:"{"})));
});
test("visible ticker runs at most once per second only when active and resumes immediately",()=>{
 let ticks=0,starts=0,stops=0,cb;const ticker=createVisibleTicker(()=>ticks++,{start(fn,ms){assert.equal(ms,1000);starts++;cb=fn;return 7},stop(id){assert.equal(id,7);stops++}});
 ticker.sync(false);assert.equal(ticks,0);ticker.sync(true);ticker.sync(true);assert.equal(starts,1);cb();assert.equal(ticks,3);ticker.sync(false);ticker.sync(false);assert.equal(stops,1);ticker.sync(true);assert.equal(starts,2);assert.equal(ticker.running,true);
});
test("automatic checks limited to one per five minutes; explicit checks bypass gate",()=>{
 let now=100;const gate=createUpdateGate({now:()=>now});assert.equal(gate.allow(),true);assert.equal(gate.allow(),false);now+=299999;assert.equal(gate.allow(),false);assert.equal(gate.allow(true),true);assert.equal(gate.allow(),false);now+=300000;assert.equal(gate.allow(),true);
});
test("complex version-1 workout/program/history and recovery fixture round trips without changing IDs",()=>{
 const s=old(),e={id:"ex-1",exerciseId:"squat-barbell-benen",name:"Squat - Barbell",equipment:"Barbell",muscle:"Benen",sets:2,reps:"6-8",kg:"80",ea:false,bodyweight:false,rest:120,warmupCount:1,warmupReps:"5",warmupKg:"40"};
 s.workouts.push({id:"w-1",name:"Kracht",exercises:[e],workoutPages:["Workout"]});
 s.programs.push({id:"p-1",name:"Plan",start:"2026-11-30",weeks:4,entries:[{workoutId:"w-1",days:[1,3]}],overrides:{}});
 s.events.push({id:"ev-1",type:"fitness",date:"2026-12-02",workoutId:"w-1",programId:"p-1",week:1});
 s.history.push({id:"h-1",type:"fitness",name:"Kracht",date:"2026-11-30",minutes:60,workoutId:"w-1",exercises:[{...e,logs:[{done:true,reps:"5",kg:"40",warmup:true},{done:true,reps:"6",kg:"80"},{done:true,reps:"7",kg:"80"}]}]});
 s.recovery=[{date:"2026-12-02",sleep:4,energy:4,soreness:2}];s.favorites=["squat-barbell-benen"];
 assert.deepEqual(readImportCandidates(JSON.stringify(s)).candidates[0].state,s);
});
