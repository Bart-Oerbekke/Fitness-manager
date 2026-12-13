import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync, rmSync, chmodSync, statSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {emptyState} from "../src/storage.mjs";
import {openSyncStore,trainingSnapshot} from "../vm/sync-store.mjs";
function fixture(t){const dir=mkdtempSync(join(tmpdir(),"fm-sync-"));chmodSync(dir,0o700);t.after(()=>rmSync(dir,{recursive:true,force:true}));return join(dir,"sync.sqlite")}
const m=n=>"mutation-test-"+String(n).padStart(3,"0");
const event={id:"event-1",type:"football",name:"Teamtraining",date:"2026-12-15",minutes:90};
test("uninitialized database, durable commit and previous snapshot survive reopen",t=>{
 const path=fixture(t),s=emptyState();let store=openSyncStore(path);
 assert.equal(store.read(),null);assert.equal(store.previous(),null);
 assert.equal(store.write({expectedRevision:0,mutationId:m(1),payload:s}).revision,1);
 s.events.push(event);assert.equal(store.write({expectedRevision:1,mutationId:m(2),payload:s}).revision,2);store.close();
 store=openSyncStore(path);try{assert.deepEqual(store.read().payload.events,[event]);assert.deepEqual(store.previous().payload.events,[]);assert.equal(statSync(path).mode&0o077,0)}finally{store.close()}
});
test("stale writer cannot overwrite newer snapshot across two connections",t=>{
 const path=fixture(t),a=openSyncStore(path),b=openSyncStore(path);try{
 const s=emptyState();a.write({expectedRevision:0,mutationId:m(1),payload:s});
 s.events.push(event);assert.throws(()=>b.write({expectedRevision:0,mutationId:m(2),payload:s}),{code:"CONFLICT"});
 assert.deepEqual(b.read().payload.events,[]);assert.equal(b.previous(),null);
 }finally{a.close();b.close()}
});
test("lost response retry is idempotent and changed content or base revision is rejected",t=>{
 const store=openSyncStore(fixture(t));try{const payload=emptyState(),request={expectedRevision:0,mutationId:m(1),payload};const first=store.write(request);assert.deepEqual(store.write(request),first);
 assert.throws(()=>store.write({...request,expectedRevision:1}),{code:"CONFLICT"});
 assert.throws(()=>store.write({...request,payload:{...payload,events:[event]}}),{code:"CONFLICT"});
 assert.equal(store.read().revision,1);assert.equal(store.previous(),null);
 }finally{store.close()}
});
test("invalid data and local coach metadata cannot enter sync snapshots",t=>{
 const store=openSyncStore(fixture(t));try{
 for(const payload of [{...emptyState(),coachChat:{}},{...emptyState(),consent:true},{...emptyState(),events:[{...event,date:"2026-02-31"}]}])assert.throws(()=>store.write({expectedRevision:0,mutationId:m(1),payload}));
 assert.equal(store.read(),null);assert.throws(()=>trainingSnapshot(null));
 }finally{store.close()}
});

test("owner mismatch, missing lists, duplicate completions and damaged payloads fail closed",async t=>{
 const {DatabaseSync}=await import("node:sqlite");
 const path=fixture(t),owner="account-a";
 let store=openSyncStore(path,owner);
 const complete={...event,eventId:"one"};
 assert.throws(()=>trainingSnapshot({...emptyState(),history:[complete,{...complete,id:"other"}]}),{code:"INVALID"});
 assert.throws(()=>trainingSnapshot({...emptyState(),recovery:undefined}),{code:"INVALID"});
 store.write({expectedRevision:0,mutationId:m(1),payload:emptyState()});
 store.write({expectedRevision:1,mutationId:m(2),payload:{...emptyState(),events:[event]}});
 store.close();
 assert.throws(()=>openSyncStore(path,"account-b"),/eigenaar/);
 const file=new DatabaseSync(path);
 file.prepare("UPDATE snapshots SET payload=? WHERE id=1").run(JSON.stringify(emptyState()));
 file.close();
 store=openSyncStore(path,owner);
 try{
  assert.throws(()=>store.read(),{code:"CORRUPT"});
  assert.throws(()=>store.write({expectedRevision:2,mutationId:m(3),payload:emptyState()}),{code:"CORRUPT"});
  assert.equal(store.previous().revision,1);
  assert.equal(store.accepted(m(3)),null);
 }finally{store.close()}
});
