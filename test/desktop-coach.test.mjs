import test from "node:test";
import assert from "node:assert/strict";
import {createCoachService} from "../desktop/coach-service.mjs";
function mock(sharing=true){
 const calls=[];let s={status:"connected",sharing,identity:{email:"example@test.invalid"},accessToken:"secret"};
 return {calls,client:{getSession:async()=>s,signIn:async()=>s,cancelSignIn(){},disconnect:async()=>{s={status:"disconnected",sharing:false}},listModels:async()=>[{slug:"test-model",displayName:"Test model",token:"secret"}],streamResponse:async opt=>{calls.push(opt);return {text:'{"advice":"Herstel","exercises":[]}'}}}};
}
test("desktop adapter exposes no credentials and uses explicit model catalog",async()=>{
 const {calls,client}=mock(),service=createCoachService(client);
 assert.deepEqual(await service.status(),{status:"connected",sharing:true,identity:{email:"example@test.invalid",name:""}});
 assert.deepEqual(await service.models(),[{slug:"test-model",displayName:"Test model"}]);
 const answer=await service.ask("test-model","synthetic training prompt");assert.match(answer,/Herstel/);
 assert.equal(calls.length,1);assert.deepEqual(calls[0].input,[{role:"user",content:"synthetic training prompt"}]);
 await assert.rejects(service.ask("unknown","test"),/niet beschikbaar/);assert.equal(calls.length,1);
});
test("no plan permission means no inference, no fallback",async()=>{
 const {client,calls}=mock(false),service=createCoachService(client);
 await assert.rejects(service.ask("test-model","test"),/Verbind/);await assert.rejects(service.models(),/Verbind/);assert.equal(calls.length,0);
});
test("invalid inputs and empty responses fail without returning a proposal",async()=>{
 const {client,calls}=mock(),service=createCoachService(client);
 await assert.rejects(service.ask("test-model",""),/Ongeldige/);await assert.rejects(service.ask("test-model","x".repeat(100001)),/Ongeldige/);
 assert.equal(calls.length,0);client.streamResponse=async()=>({text:""});await assert.rejects(service.ask("test-model","test"),/leeg/);
});
test("concurrent requests are rejected and disconnect disables inference",async()=>{
 const {client}=mock();let release;client.streamResponse=()=>new Promise(r=>{release=r});
 const service=createCoachService(client),pending=service.ask("test-model","test");
 await assert.rejects(service.ask("test-model","second"),/al een/);while(!release)await new Promise(r=>setImmediate(r));release({text:"advice"});await pending;
 await service.disconnect();await assert.rejects(service.ask("test-model","test"),/Verbind/);
});
