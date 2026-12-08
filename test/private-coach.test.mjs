import test from "node:test";
import assert from "node:assert/strict";
import {createPrivateCoach} from "../src/private-coach.mjs";
import {loadAppAssets} from "../vm/app-assets.mjs";
import {assets} from "../scripts/assets.mjs";
import {readFileSync} from "node:fs";
const location=new URL("https://test.tailnet.ts.net/app/");
test("private transport only activates on private app path, never public preview or test page",()=>{
 for(const url of ["https://public.vercel.app/","https://public.vercel.app/app/","https://test.tailnet.ts.net/","http://test.tailnet.ts.net/app/"])assert.equal(createPrivateCoach(new URL(url)),null);
 assert.ok(createPrivateCoach(location));
});
test("status and models do not send training data; ask sends exact consent payload same origin",async()=>{
 const calls=[];const coach=createPrivateCoach(location,async(p,o)=>{calls.push([p,o]);return new Response(JSON.stringify(p==="/api/status"?{connected:true}:p==="/api/models"?{models:[{slug:"test",displayName:"Test"}]}:{text:'{"advice":"Rust","exercises":[]}'}))});
 assert.deepEqual(await coach.status(),{status:"connected",sharing:true});
 assert.equal((await coach.models())[0].slug,"test");
 assert.equal(calls.length,2);assert.ok(calls.every(([,o])=>!o.body));
 assert.equal(await coach.ask("test","synthetic"),'{"advice":"Rust","exercises":[]}');
 assert.equal(calls[2][0],"/api/coach");assert.equal(calls[2][1].redirect,"error");assert.equal(calls[2][1].credentials,"same-origin");
 assert.equal(calls[2][1].headers["X-FM-Request"],"coach-v1");assert.deepEqual(JSON.parse(calls[2][1].body),{model:"test",prompt:"synthetic",consent:true});
 await assert.rejects(coach.ask("test","x".repeat(100001)));assert.equal(calls.length,3);
});
test("offline and rejected requests fail visibly without exposing provider messages",async()=>{
 await assert.rejects(createPrivateCoach(location,async()=>{throw Error("secret")}).status(),/Tailscale/);
 await assert.rejects(createPrivateCoach(location,async()=>new Response("secret",{status:429})).ask("test","synthetic"),/gebruikslimiet/);
});
test("build allowlist and service worker include the private transport, no credentials or server files",()=>{
 assert.ok(assets.includes("src/private-coach.mjs"));
 assert.match(readFileSync(new URL("../sw.js",import.meta.url),"utf8"),/\.\/src\/private-coach\.mjs/);
 assert.ok(assets.every(p=>!p.startsWith("vm/")&&!p.startsWith("desktop/")&&!p.startsWith(".")&&!p.includes("..")));
 const map=loadAppAssets(new URL("../",import.meta.url));assert.equal(map.size,assets.length+1);assert.equal(map.get("/app/"),map.get("/app/index.html"));assert.equal(map.get("/app/src/private-coach.mjs").type,"text/javascript; charset=utf-8");
});
