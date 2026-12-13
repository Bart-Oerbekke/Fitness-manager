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
