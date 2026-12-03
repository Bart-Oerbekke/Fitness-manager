import test from 'node:test';
import assert from 'node:assert/strict';
import {footballCoachWeek,dateAdd,footballCoachExercises} from '../src/core.mjs';
const date='2026-12-01', e=(type,offset,id=type+offset)=>({id,type,date:dateAdd(date,offset),name:type});
const base=()=>({events:[e('football',0),e('match',4)],history:[],programs:[],recovery:[{date,sleep:5,energy:5,soreness:1}],active:null});
const advice=s=>footballCoachWeek(s,date);
test('team training stays fixed even with planned fitness; cancellation is recalculated without modifying state',()=>{
 const s=base();s.events.push(e('fitness',0));const original=structuredClone(s);
 assert.equal(advice(s).days[0].level,'fixed');assert.deepEqual(s,original);
 s.events=s.events.filter(x=>x.type!=='football'&&x.type!=='fitness');
 assert.equal(advice(s).days[0].level,'ready');
});
test('cancelled team training never overrides a nearby match or poor recovery',()=>{
 const s=base();s.events=[e('match',2)];assert.equal(advice(s).days[0].level,'rest');
 s.events=[e('match',4)];s.recovery[0].soreness=4;assert.equal(advice(s).days[0].level,'rest');
 s.recovery=[];assert.equal(advice(s).days[0].level,'rest');
});
test('future advice remains provisional; match day and the preceding two days protected',()=>{
 const s=base();s.events=[e('match',4)];const {days}=advice(s);
 assert.deepEqual(days.slice(2,5).map(d=>d.level),['rest','rest','fixed']);
 assert.notEqual(days[1].level,'ready');
 assert.ok(days.filter(d=>['ready','candidate'].includes(d.level)).length<=2);
});
test('completed work, active sessions, existing fitness and unknown calendar prevent automatic additions',()=>{
 const s=base();s.events=[e('match',4),e('fitness',0)];assert.equal(advice(s).days[0].level,'review');
 s.events=[e('match',4)];s.active={id:'active'};assert.equal(advice(s).days[0].level,'rest');
 s.active=null;s.history=[{id:'actual',type:'fitness',date,minutes:40,exercises:[{logs:[{done:true},{done:false},{done:true,warmup:true}]}]}];
 assert.equal(advice(s).days[0].level,'rest');assert.equal(advice(s).workSets,1);assert.equal(advice(s).actualMinutes,40);
 s.history=[];s.events=[];assert.equal(advice(s).days[0].level,'unknown');
});
test('a completed event is not counted twice and a hard recent session protects recovery',()=>{
 const s=base();s.events=[e('football',0),e('match',4)];s.history=[{id:'actual',eventId:'football0',type:'football',date,minutes:90,rpe:9}];
 assert.equal(advice(s).days[0].fixed.length,0);assert.equal(advice(s).days[0].level,'rest');
});
test('coach template contains bounded work sets, without prescribed weights',()=>{
 assert.ok(footballCoachExercises.every(x=>x.sets===2&&x.rest>=90&&!('kg' in x)));
});
