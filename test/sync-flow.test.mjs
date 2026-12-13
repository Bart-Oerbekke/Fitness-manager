import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {once} from "node:events";
import {openSyncStore} from "../vm/sync-store.mjs";
import {createCoachHttp} from "../vm/coach-http.mjs";
import {emptyState} from "../src/storage.mjs";
import {createSyncClient} from "../src/sync-client.mjs";
import {reconcile,trainingOnly} from "../src/sync-data.mjs";
import {emptyCoachChat} from "../src/coach-chat.mjs";

const event={id:"training",date:"2026-12-13",name:"Team",type:"football",minutes:60};
function setup(t){
 const dir=mkdtempSync(join(tmpdir(),"fm-store-"));
 const store=openSyncStore(join(dir,"store.sqlite"));
 t.after(()=>{store.close();rmSync(dir,{recursive:true,force:true})});
 return store;
}
function device(store){
 const row={ready:true,revision:0,meta:null,state:{...emptyState(),coachChat:emptyCoachChat()}};
 function connect(){
  return createSyncClient({
   read:()=>({...row}),
   commit:async(expected,meta,payload)=>{
    assert.equal(expected,row.revision);
    row.meta=structuredClone(meta);
    row.state={...row.state,...structuredClone(payload)};
    return ++row.revision;
   },
   request:async(meta,write)=>{
    if(write){
     const head=store.write(meta.pending);
     if(row.loseResponse)throw Error("offline");
     return {instance:store.instance,head};
    }
    const head=store.read();
    row.onRead?.();
    return {instance:store.instance,head,accepted:meta?.pending?store.accepted(meta.pending.mutationId):null};
   },
   review:async({initial})=>initial?"merge":row.choice,
   status:(message,conflict)=>{row.message=message;row.conflict=conflict}
  });
 }
 row.run=async manual=>{
  const client=connect();
  for(let n=0;n<6;n++)if(!await client.run(manual))return;
  assert.fail("Synchronisatie convergeert niet");
 };
 return row;
}
test("lost ACK, reopen, newer remote revision and offline edits preserve both devices",async t=>{
 const store=setup(t),phone=device(store),laptop=device(store);
 phone.state.events.push({...event});
 await phone.run(false);
 assert.equal(store.read(),null);
 await phone.run(true);
 await laptop.run(true);
 assert.deepEqual(laptop.state.events,[event]);
 laptop.state.events[0].minutes=80;
 laptop.loseResponse=true;
 await laptop.run(false);
 assert.ok(laptop.meta.pending);
 await phone.run(false);
 phone.state.events[0].minutes=90;
 await phone.run(false);
 laptop.loseResponse=false;
 laptop.state.recovery.push({date:event.date,sleep:3,energy:5,soreness:1});
 await laptop.run(false);
 await phone.run(false);
 assert.equal(phone.state.recovery.length,1);
 assert.equal(laptop.state.events[0].minutes,90);
 assert.equal(store.read().revision,4);
 assert.ok(!("coachChat" in store.read().payload));
 assert.deepEqual(laptop.state.coachChat,emptyCoachChat());
});
test("conflicting changes require review, including edit vs deletion",async t=>{
 const store=setup(t),a=device(store),b=device(store);
 a.state.events.push({...event});
 await a.run(true);
 await b.run(true);
 b.state.events=[];
 a.state.events[0].minutes=45;
 await a.run(false);
 await b.run(false);
 assert.equal(b.conflict,true);
 assert.equal(store.read().payload.events[0].minutes,45);
 assert.equal(b.state.events.length,0);
 b.choice="server";
 await b.run(true);
 assert.deepEqual(b.state.events,a.state.events);
});
test("late response while training or editing cannot replace local state",async t=>{
 const store=setup(t),a=device(store),b=device(store);
 await a.run(true);await b.run(true);
 a.state.events.push(event);await a.run(false);
 b.onRead=()=>{b.ready=false};
 await b.run(false);
 assert.deepEqual(b.state.events,[]);
 b.ready=true;b.onRead=()=>{b.revision++};
 await b.run(false);
 assert.deepEqual(b.state.events,[]);
});
test("nested credentials, unknown fields and active sessions are excluded",()=>{
 const data={...emptyState(),events:[event],active:{note:"private"},coachChat:emptyCoachChat()};
 assert.deepEqual(trainingOnly(data),{...emptyState(),events:[event]});
 assert.throws(()=>trainingOnly({...data,events:[{...event,token:"private"}]}));
 const done={...event,eventId:"plan"};
 const merge=reconcile(emptyState(),{...emptyState(),history:[done]},{...emptyState(),history:[{...done,id:"alt"}]});
 assert.equal(merge.conflicts[0].key,"all");
});
test("owner-only, same-origin API, bounded writes, revision checks and replay",async t=>{
 const syncStore=setup(t),owner="test@example.test",origin="https://test.ts.net";
 const server=createCoachHttp({owner,origin,syncStore});
 server.listen(0,"127.0.0.1");await once(server,"listening");
 t.after(()=>server.close());
 const url="http://127.0.0.1:"+server.address().port+"/api/sync";
 const headers={"Tailscale-User-Login":owner,"X-FM-Request":"sync-v1",origin,"Content-Type":"application/json"};
 const data={instance:syncStore.instance,expectedRevision:0,mutationId:crypto.randomUUID(),payload:emptyState()};
 const post=(body,extra={})=>fetch(url,{method:"POST",headers:{...headers,...extra},body:JSON.stringify(body)});
 assert.equal((await fetch(url)).status,403);
 assert.equal((await post(data,{origin:"https://other.ts.net"})).status,403);
 assert.equal((await post(data,{"X-FM-Request":""})).status,403);
 assert.equal((await post({...data,payload:{...emptyState(),coachChat:{}}})).status,422);
 assert.equal((await post(data)).status,200);
 assert.equal((await post(data)).status,200);
 assert.equal((await post({...data,mutationId:crypto.randomUUID()})).status,409);
 const response=await fetch(url,{headers});
 assert.equal(response.headers.get("cache-control"),"no-store");
 assert.equal((await response.json()).head.revision,1);
 assert.equal((await post({...data,payload:"a".repeat(11*1024*1024)})).status,413);
});

test("reverting an in-flight write settles the original before sending the newer snapshot",async t=>{
 const store=setup(t),phone=device(store);
 await phone.run(true);
 const pending={mutationId:crypto.randomUUID(),expectedRevision:1,payload:{...emptyState(),events:[event]}};
 phone.meta.pending=structuredClone(pending);
 // The queued request had left the browser, then the user undid it offline.
 assert.deepEqual(phone.state.events,[]);
 await phone.run(false);
 assert.equal(store.accepted(pending.mutationId),2);
 assert.equal(store.read().revision,3);
 assert.deepEqual(store.read().payload.events,[]);
 assert.equal(phone.meta.pending,null);
 assert.throws(()=>store.write(pending),{code:"CONFLICT"});
});
test("each independent conflict can be decided separately without reviving an expired change",async t=>{
 const store=setup(t),a=device(store),b=device(store);
 const recovery=energy=>[{date:event.date,sleep:3,energy,soreness:1}];
 a.state.events=[event];a.state.recovery=recovery(3);
 await a.run(true);await b.run(true);
 a.state.events=[{...event,minutes:20}];a.state.recovery=recovery(4);
 b.state.events=[{...event,minutes:30}];b.state.recovery=recovery(5);
 await a.run(false);
 await b.run(false);assert.equal(b.conflict,true);
 b.choice=["server","local"];
 await b.run(true);await a.run(false);
 assert.deepEqual(a.state.events,[{...event,minutes:20}]);
 assert.deepEqual(a.state.recovery,recovery(5));
 const change={id:"old",type:event.type,date:event.date,from:event.date,to:null};
 const state={...emptyState(),changes:[change]};
 assert.deepEqual(reconcile(state,emptyState(),state).payload,emptyState());
});
test("rollback or changed storage identity pauses synchronization",async t=>{
 const store=setup(t),phone=device(store);
 phone.state.events=[event];await phone.run(true);
 const first=structuredClone(phone.meta);
 phone.meta.instance=crypto.randomUUID();
 await phone.run(false);
 assert.match(phone.message,/Serverkopie gewijzigd/);
 phone.meta=first;phone.meta.base.revision=100;
 await phone.run(false);
 assert.match(phone.message,/Serverkopie gewijzigd/);
 assert.equal(store.read().revision,1);
});
test("editing one program concurrently cannot combine two regenerated schedules",()=>{
 const workout={id:"w1",name:"Benen",exercises:[{id:"s",exerciseId:"squat",name:"Squat",equipment:"Barbell",sets:2,reps:"8",kg:"55",ea:false,bodyweight:false,rest:60}]};
 const plan=day=>({...emptyState(),workouts:[workout],programs:[{
   id:"p",name:"Kracht",start:event.date,weeks:2,entries:[{workoutId:"w1",days:[day]}],overrides:{}
 }],events:[{id:"day"+day,type:"fitness",date:"2026-12-1"+day,programId:"p",workoutId:"w1"}]});
 const result=reconcile(plan(1),plan(2),plan(3),["server"]);
 assert.equal(result.conflicts[0].key,"all");
 assert.deepEqual(result.payload,plan(3));
});
test("a whole-version choice for double completion keeps only the selected snapshot",async t=>{
 const store=setup(t),a=device(store),b=device(store);
 a.state.events=[event];
 await a.run(true);await b.run(true);
 const session={...event,eventId:event.id};
 a.state.history=[{...session,id:"done-a"}];
 b.state.history=[{...session,id:"done-b"}];
 b.state.favorites=["b"];
 await a.run(false);await b.run(false);
 assert.equal(b.conflict,true);
 b.choice=["server"];
 await b.run(true);
 assert.deepEqual(a.state,b.state);
 assert.equal(store.read().payload.history.length,1);
});
