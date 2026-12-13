import test from "node:test";
import assert from "node:assert/strict";
import {emptyState,normalizeState,parseBackup} from "../src/storage.mjs";
import {coachChatPrompt,emptyCoachChat,parseCoachChatReply,buildCoachWorkout,validateCoachWorkout,normalizeCoachChat} from "../src/coach-chat.mjs";
const today="2026-12-08",proposal={name:"Explosieve kracht",minutes:60,exercises:[{exerciseId:"squat-jump-benen",sets:3,reps:3,rest:120},{exerciseId:"bulgarian-split-squat-dumbbell-benen",sets:3,reps:6,rest:120}]};
test("unknown readiness still allows a conditional future template, recovery scales and bounded conversation",()=>{
 const s=emptyState();s.coachChat=emptyCoachChat();s.coachChat.profile.goal="Explosiviteit";s.coachChat.profile.gymDays="Maandag of woensdag";s.coachChat.turns=Array.from({length:8},(_,i)=>({id:"turn-"+i,question:"vraag "+i,advice:"antwoord "+i,workout:null,savedWorkoutId:null}));
 const p=coachChatPrompt(s,today,"En woensdag?");
 assert.match(p,/lege agenda betekent onbekend/);assert.match(p,/voorwaardelijk toekomstig template/);assert.match(p,/geen extra intensieve sessie vandaag/);assert.match(p,/1 = zeer slechte slaap/);assert.match(p,/5 = veel spierpijn/);assert.match(p,/Maandag of woensdag/);assert.match(p,/En woensdag/);assert.ok(!p.includes('"question":"vraag 0"'));assert.ok(p.includes('"question":"vraag 2"'));assert.ok(!p.includes("turn-7"));
 const reply=parseCoachChatReply(JSON.stringify({advice:"Voor een geschikte dag",workout:proposal}));assert.deepEqual(reply.workout,proposal);
});
test("reject malformed, unknown exercises, excessive loading, duplicates and extra fields",()=>{
 for(const bad of [{...proposal,extra:true},{...proposal,exercises:[{...proposal.exercises[0],reps:5}]},{...proposal,exercises:[{...proposal.exercises[0],exerciseId:"unknown"}]},{...proposal,exercises:[proposal.exercises[0],proposal.exercises[0]]},{...proposal,exercises:[{...proposal.exercises[0],rest:30}]},{...proposal,exercises:[{...proposal.exercises[0],kg:100}]}])assert.throws(()=>validateCoachWorkout(bad));
 assert.throws(()=>parseCoachChatReply('{"advice":"x","workout":null,"action":"save"}'));
});
test("approved workout uses real library IDs, no weight, independent of events and supports existing backup",()=>{
 const s=emptyState();let n=0;const w=buildCoachWorkout(proposal,()=>"id-"+(++n));s.workouts.push(w);s.coachChat=emptyCoachChat();s.coachChat.turns.push({id:"turn",question:"plan",advice:"future",workout:proposal,savedWorkoutId:w.id});
 assert.equal(w.exercises[1].ea,true);assert.equal(w.exercises[0].kg,"");assert.equal(w.exercises[0].bodyweight,true);assert.equal(s.events.length,0);assert.equal(s.active,null);
 assert.deepEqual(parseBackup(JSON.stringify(s)),s);
 assert.deepEqual(normalizeState(emptyState()),emptyState());
 assert.throws(()=>normalizeCoachChat({...s.coachChat,turns:Array(31).fill(s.coachChat.turns[0])}));
});

import {prepareCoachPlan} from "../src/coach-chat.mjs";
import {trainingOnly} from "../src/sync-data.mjs";
const cycle={...proposal,weeks:[{focus:"Techniek",reps:[2,5]},{focus:"Opbouw",reps:[3,6]},{focus:"Lichter",reps:[2,4]}]};
test("periodization is bounded, reviewed, compatible with backup and linked by workout exercise",()=>{
 const db=emptyState();
 const reply=parseCoachChatReply(JSON.stringify({advice:"Voorwaardelijk",workout:cycle}));
 const {workout,events,program}=prepareCoachPlan(db,reply.workout,"2026-12-10",today,()=>crypto.randomUUID());
 assert.deepEqual(db,emptyState());
 assert.deepEqual(events.map(x=>x.date),["2026-12-10","2026-12-17","2026-12-24"]);
 assert.equal(program.overrides[workout.id][3][workout.exercises[1].id].reps,"4");
 assert.equal(trainingOnly({...db,programs:[program],events,workouts:[workout]}).programs.length,1);
 for(const reps of [[3],[9,1],[2,0],[2,"6"]])assert.throws(()=>validateCoachWorkout({...cycle,weeks:[cycle.weeks[0],{focus:"X",reps}]}));
 db.events=[{date:"2026-12-19",type:"match"}];
 assert.throws(()=>prepareCoachPlan(db,cycle,"2026-12-10",today,()=>crypto.randomUUID()),/sportplanning/);
});
test("four weeks of context distinguish missing exertion and account for cancellations",()=>{
 const db=emptyState();
 db.changes=[{id:"hidden_id",date:today,type:"football",from:today,to:null}];
 db.history=[{date:today,minutes:90,rpe:6,type:"match",note:"hidden_note"}];
 const prompt=coachChatPrompt(db,today,"Plan");
 assert.ok(!prompt.includes("hidden_id")&&!prompt.includes("hidden_note"));
 const context=JSON.parse(prompt.split("\n").at(-1)).context;
 assert.equal(context.weeks.length,4);
 assert.equal(context.weeks[0].sessionRpeMinutes,null);
 assert.equal(context.weeks.at(-1).sessionRpeMinutes,540);
 assert.equal(context.changes[0].to,null);
});
