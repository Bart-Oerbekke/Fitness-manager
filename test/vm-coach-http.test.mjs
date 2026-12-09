import test from "node:test";
import assert from "node:assert/strict";
import {once} from "node:events";
import {createCoachHttp} from "../vm/coach-http.mjs";
const owner="synthetic@example.test",origin="https://test.tailnet.ts.net";
async function fixture(t){
 let requests=0,clock=100000000,release;
 const client={getSession:async()=>({status:"connected",sharing:true,identity:{email:"secret"}}),listModels:async()=>[{slug:"test",displayName:"Test"}],streamResponse:async()=>{requests++;if(release)await release.promise;return{text:"synthetic answer"}}};
 const server=createCoachHttp({client,owner,origin,now:()=>clock,appAssets:new Map([["/app/",{data:Buffer.from("<html>private app</html>"),type:"text/html; charset=utf-8"}],["/app/sw.js",{data:Buffer.from("/* worker */"),type:"text/javascript; charset=utf-8"}]])});
 server.listen(0,"127.0.0.1");await once(server,"listening");
 t.after(()=>{server.closeAllConnections();server.close()});
 const root="http://127.0.0.1:"+server.address().port;
 const get=(p,h={})=>fetch(root+p,{headers:{"tailscale-user-login":owner,...h}});
 const post=(x,h={})=>fetch(root+"/api/coach",{method:"POST",headers:{"tailscale-user-login":owner,origin,"content-type":"application/json","x-fm-request":"coach-v1",...h},body:JSON.stringify(x)});
 return {get,post,root,count:()=>requests,advance:()=>{clock+=6000},hold:()=>{let resolve;const promise=new Promise(r=>resolve=r);release={promise};return ()=>{release=null;resolve()}}};
}
const valid={model:"test",consent:true,prompt:"test"};
test("owner only, no CORS, no public or other-user access, no account identity leakage",async t=>{
 const f=await fixture(t);
 assert.equal((await fetch(f.root+"/api/status")).status,403);
 assert.equal((await f.get("/api/status",{"tailscale-user-login":"other"})).status,403);
 const r=await f.get("/api/status");assert.deepEqual(await r.json(),{version:"0.2.0",connected:true});
 assert.equal(r.headers.get("access-control-allow-origin"),null);assert.equal(r.headers.get("cache-control"),"no-store");
 assert.equal((await f.get("/",{origin:"https://other.example"})).status,403);
 assert.equal((await f.get("/.config/fitness-manager-vm/chatgpt-auth.json")).status,404);
 assert.equal((await f.get("/")).status,200);
});
test("request requires same origin, custom header, consent and whitelisted model",async t=>{
 const f=await fixture(t);
 for(const [x,h,s] of [[valid,{origin:"https://other.example"},403],[valid,{origin:""},403],[valid,{"x-fm-request":""},403],[{...valid,consent:false},{},400],[{...valid,model:"unknown"},{},400],[{...valid,prompt:"x".repeat(100001)},{},400],[{...valid,extra:true},{},400]])assert.equal((await f.post(x,h)).status,s);
 assert.equal(f.count(),0);
 const r=await f.post(valid);assert.equal(r.status,200);assert.deepEqual(await r.json(),{text:"synthetic answer"});assert.equal(f.count(),1);
 assert.equal((await f.post(valid)).status,429);
 for(let i=1;i<20;i++){f.advance();assert.equal((await f.post(valid)).status,200)}
 f.advance();assert.equal((await f.post(valid)).status,429);assert.equal(f.count(),20);
});
test("only one inference at a time",async t=>{
 const f=await fixture(t),release=f.hold();
 const first=f.post(valid);
 try{for(let i=0;i<100&&!f.count();i++)await new Promise(r=>setTimeout(r,5));assert.equal(f.count(),1);assert.equal((await f.post(valid)).status,429)}finally{release()}
 assert.equal((await first).status,200);
});

test("private app assets have the same owner boundary and no arbitrary files",async t=>{
 const f=await fixture(t);
 assert.equal((await fetch(f.root+"/app/")).status,403);
 assert.equal((await f.get("/app/",{"tailscale-user-login":"other"})).status,403);
 assert.equal((await f.get("/app/",{"sec-fetch-site":"cross-site"})).status,403);
 const r=await f.get("/app/");assert.equal(r.status,200);assert.equal(await r.text(),"<html>private app</html>");assert.match(r.headers.get("content-security-policy"),/worker-src 'self'/);
 assert.equal((await f.get("/app/sw.js")).status,200);
 for(const p of ["/app/.git/config","/app/vm/coach-server.mjs","/app/%2e%2e/vm/setup.mjs","/app/src/private-coach.mjs?arbitrary"])assert.equal((await f.get(p)).status,404);
});

test("private app remains available without SDK or a connected session; API stays closed",async()=>{
 for(const client of [null,{getSession:async()=>{throw Error("secret")}}]){
  const server=createCoachHttp({client,owner,origin,appAssets:new Map([["/app/",{data:Buffer.from("private offline shell"),type:"text/html; charset=utf-8"}]])});
  server.listen(0,"127.0.0.1");await once(server,"listening");
  try{
   const url="http://127.0.0.1:"+server.address().port,headers={"tailscale-user-login":owner};
   assert.equal((await fetch(url+"/app/")).status,403);
   assert.equal(await (await fetch(url+"/app/",{headers})).text(),"private offline shell");
   assert.deepEqual(await (await fetch(url+"/api/status",{headers})).json(),{version:"0.2.0",connected:false});
   assert.equal((await fetch(url+"/api/models",{headers})).status,503);
   assert.equal((await fetch(url+"/api/coach",{method:"POST",headers:{...headers,origin,"content-type":"application/json","x-fm-request":"coach-v1"},body:JSON.stringify(valid)})).status,503);
  }finally{server.closeAllConnections();server.close()}
 }
});
