import test from 'node:test';
import assert from 'node:assert/strict';
import {emptyState,parseLegacy,initialRecord,verifyRecord,nextRecord,createSaveQueue} from '../src/storage.mjs';
test("legacy data survives migration with optional preferences",()=>{const s=emptyState();delete s.favorites;s.events.push({id:"test",type:"football",date:"2026-11-24"});const raw=JSON.stringify(s),r=initialRecord(raw);assert.deepEqual(r.payload.events,s.events);assert.deepEqual(r.payload.favorites,[]);assert.equal(r.legacyRaw,raw);assert.equal(r.revision,0)});
test("malformed legacy and unknown versions fail closed",()=>{assert.throws(()=>parseLegacy("{"));assert.throws(()=>parseLegacy('{"version":2}'));assert.throws(()=>parseLegacy(JSON.stringify({...emptyState(),active:{}})))});
test("rollback divergence and concurrent revisions cannot silently overwrite",()=>{const r=initialRecord(null);assert.throws(()=>verifyRecord(r,"{}"));assert.throws(()=>nextRecord(r,1,emptyState()),{code:"CONFLICT"});const n=nextRecord(r,0,emptyState());assert.equal(n.revision,1);assert.equal(r.revision,0)});
test("queued writes use independent snapshots and sequential revisions",async()=>{let row=initialRecord(null);const seen=[];const store={revision:0,async write(rev,payload){seen.push([rev,payload.events.length]);row=nextRecord(row,rev,payload);return row.revision}};const q=createSaveQueue(store),state=emptyState();state.events.push({id:"a"});const a=q.enqueue(state);state.events.push({id:"b"});const b=q.enqueue(state);assert.equal(await a,true);assert.equal(await b,true);assert.deepEqual(seen,[[0,1],[1,2]]);assert.equal(q.status.pending,0)});
test("failed transaction stops queued and later writes",async()=>{let calls=0;const q=createSaveQueue({revision:0,async write(){calls++;throw Error("quota")}});const a=q.enqueue(emptyState()),b=q.enqueue(emptyState());assert.equal(await a,false);assert.equal(await b,false);assert.equal(await q.enqueue(emptyState()),false);assert.equal(calls,1);assert.equal(q.status.failure.message,"quota")});

test("legacy snapshots get an empty recovery list; existing check-ins survive",()=>{const s=emptyState();delete s.recovery;assert.deepEqual(parseLegacy(JSON.stringify(s)).recovery,[]);s.recovery=[{date:"2026-11-24",sleep:3,energy:4,soreness:2}];assert.deepEqual(parseLegacy(JSON.stringify(s)).recovery,s.recovery);s.recovery[0].sleep=6;assert.throws(()=>parseLegacy(JSON.stringify(s)))});

import {parseBackup,restoreRecord} from '../src/storage.mjs';
test("backup validation accepts old exports and rejects invalid dates and injection",()=>{const s=emptyState();delete s.recovery;assert.deepEqual(parseBackup(JSON.stringify(s)).recovery,[]);s.events=[{id:"event-1",type:"football",name:"Test",date:"2026-11-24",minutes:90}];assert.equal(parseBackup(JSON.stringify(s)).events.length,1);s.events[0].date="2026-02-30";assert.throws(()=>parseBackup(JSON.stringify(s)));s.events[0].date="2026-11-24";s.events[0].id='x" onclick="alert(1)';assert.throws(()=>parseBackup(JSON.stringify(s)));assert.throws(()=>parseBackup('{"__proto__":{}}'));assert.throws(()=>parseBackup('{"kind":"fitness-manager-recovery"}'))});
test("restore keeps previous snapshot and checks revision, preserves legacy",()=>{const r=initialRecord(null),s=emptyState();s.events=[{id:"e",name:"Test",type:"football",date:"2026-11-24",minutes:90}];const next=restoreRecord(r,0,s);assert.equal(next.revision,1);assert.deepEqual(next.restoreBackup,r.payload);assert.equal(next.legacyRaw,null);assert.equal(next.payload.events.length,1);assert.throws(()=>restoreRecord(r,1,s),{code:"CONFLICT"});assert.equal(r.payload.events.length,0)});

test("burst of 100 cumulative saves holds first plus latest, acknowledgements follow durable commit",async()=>{
 let row=initialRecord(null),release;const gate=new Promise(r=>release=r),seen=[];
 const q=createSaveQueue({revision:0,async write(rev,payload){seen.push(payload.events.length);if(seen.length===1)await gate;row=nextRecord(row,rev,payload);return row.revision}});
 const state=emptyState(),promises=[];
 for(let i=0;i<100;i++){state.events.push({id:"e-"+i});promises.push(q.enqueue(state))}
 let flushed=false;q.flush().then(()=>flushed=true);
 await Promise.resolve();assert.equal(flushed,false);assert.equal(seen.length,1);assert.equal(q.status.pending,100);
 release();assert.ok((await Promise.all(promises)).every(Boolean));await q.flush();
 assert.deepEqual(seen,[1,100]);assert.equal(row.payload.events.length,100);assert.equal(q.status.pending,0);assert.equal(row.revision,2);
 console.log("FM_QUEUE_METRICS "+JSON.stringify({enqueues:100,commits:seen.length,avoided:100-seen.length}));
});
test("coalesced pending snapshots do not report success after quota/conflict failure",async()=>{
 let calls=0,release;const gate=new Promise(r=>release=r);
 const q=createSaveQueue({revision:0,async write(){calls++;await gate;throw Object.assign(Error("conflict"),{code:"CONFLICT"})}});
 const promises=Array.from({length:20},()=>q.enqueue(emptyState()));release();
 assert.ok((await Promise.all(promises)).every(v=>v===false));await q.flush();assert.equal(calls,1);assert.equal(q.status.pending,0);assert.equal(q.status.failure.code,"CONFLICT");
});
test("active workout is not replaced by a restore even with matching revision",()=>{
 const row=initialRecord(null);row.payload.active={id:"active",exercises:[]};
 assert.throws(()=>restoreRecord(row,0,emptyState()),/actieve training/);assert.equal(row.payload.active.id,"active");
});
