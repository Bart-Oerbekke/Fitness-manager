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
