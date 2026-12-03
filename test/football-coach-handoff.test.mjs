import test from 'node:test';
import assert from 'node:assert/strict';
import {footballCoachPrompt,parseFootballCoachReply,dateAdd} from '../src/core.mjs';
const date='2026-12-01',base=()=>({programs:[],workouts:[],events:[{id:'secret-id',type:'match',name:'private team',date:dateAdd(date,4),minutes:90}],history:[],recovery:[{date,sleep:5,energy:5,soreness:1}],active:null});
const good={advice:'Rustig en gecontroleerd',exercises:[{name:'Squat Jump',sets:2,reps:'3',rest:120}]};
test('explicit handoff includes relevant actual sets without identifiers or notes',()=>{
 const s=base();s.history=[{id:'private-log',type:'fitness',date:dateAdd(date,-3),minutes:40,note:'secret note',exercises:[{name:'Squat Jump',logs:[{done:true,reps:'3',kg:''},{done:false,reps:'99',kg:'999'}]}]}];
 const before=structuredClone(s),p=footballCoachPrompt(s,date,'Extra kracht?');
 assert.match(p,/Extra kracht/);assert.match(p,/Squat Jump/);assert.match(p,/"minutes": 40/);assert.doesNotMatch(p,/secret-id|private-log|private team|secret note|"999"/);assert.deepEqual(s,before);
});
test('advice-only import works without permission to train; safe draft requires current readiness',()=>{
 const s=base();assert.equal(parseFootballCoachReply(JSON.stringify(good),s,date).exercises.length,1);
 s.recovery=[];assert.throws(()=>parseFootballCoachReply(JSON.stringify(good),s,date),/actuele agenda/);
 assert.equal(parseFootballCoachReply(JSON.stringify({advice:'Herstel',exercises:[]}),s,date).advice,'Herstel');
});
test('reject invalid, duplicate, unknown, excessive or weight-bearing imported prescriptions',()=>{
 const s=base(),bad=[{...good,exercises:[{...good.exercises[0],sets:9}]},{...good,exercises:[{...good.exercises[0],reps:'20'}]},{...good,exercises:[{...good.exercises[0],kg:80}]},{...good,exercises:[{...good.exercises[0],name:'Unknown'}]},{...good,exercises:[good.exercises[0],good.exercises[0]]}];
 for(const x of bad)assert.throws(()=>parseFootballCoachReply(JSON.stringify(x),s,date));
 assert.throws(()=>parseFootballCoachReply('not JSON',s,date));
});
