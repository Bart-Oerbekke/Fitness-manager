import test from "node:test";
import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import {createRecipient,sealRegistration,openRegistration,selectRegistration,validateRecipient} from "../vm/transfer-crypto.mjs";
import {vmEncryption} from "../vm/credential-encryption.mjs";
const host="urn:uuid:"+randomUUID(),{recipient,privateKey}=createRecipient(host);
const profile={id:"synthetic",status:"connected",version:1,clientId:"synthetic_client",label:"test",subject:"synthetic-subject",savedAt:new Date().toISOString(),scopes:["chatgpt.tokens.use.direct"],credentials:{accessToken:"FAKE-ACCESS-TEST",refreshToken:"FAKE-REFRESH-TEST",expiresAt:Date.now()+60000},profileIdToken:"FAKE-ID-TEST"};
const state={version:2,activeProfileId:"synthetic",profiles:[profile,{...profile,id:"other",label:"other"}],pendingRegistrations:[]};
test("encrypted VM transfer round trip selects only one registration",()=>{
 const bundle=sealRegistration(state,recipient);
 assert.doesNotMatch(JSON.stringify(bundle),/FAKE-|synthetic_client|synthetic-subject/);
 assert.deepEqual(openRegistration(bundle,recipient,privateKey),selectRegistration(state));
 assert.equal(openRegistration(bundle,recipient,privateKey).profiles.length,1);
});
test("reject wrong recipient, altered ciphertext, expiry and denied permission",()=>{
 const now=Date.now(),bundle=sealRegistration(state,recipient,now);
 assert.throws(()=>openRegistration({...bundle,hostId:"urn:uuid:"+randomUUID()},recipient,privateKey));
 assert.throws(()=>openRegistration(bundle,recipient,privateKey,now+25*60*60*1000));
 const bytes=Buffer.from(bundle.ciphertext,"base64");bytes[0]^=1;
 assert.throws(()=>openRegistration({...bundle,ciphertext:bytes.toString("base64")},recipient,privateKey));
 assert.throws(()=>validateRecipient({...recipient,fingerprint:"0".repeat(64)}));
 assert.throws(()=>sealRegistration({...state,profiles:[{...profile,scopes:[]}]},recipient));
 assert.throws(()=>sealRegistration({...state,profiles:[{...profile,pendingRefresh:{}}]},recipient));
});
test("OS provider fails closed without systemd or with unsuccessful roundtrip",()=>{
 const fail=vmEncryption("test",()=>({status:1,stdout:Buffer.alloc(0)}));
 assert.equal(fail.isAvailable(),false);assert.throws(()=>fail.encrypt("synthetic"));
 const calls=[];
 const mock=vmEncryption("test",(_cmd,args,opt)=>{calls.push(args);return {status:0,stdout:Buffer.from(opt.input)}});
 assert.equal(mock.isAvailable(),true);
 assert.ok(calls[0].includes("--with-key=host"));assert.ok(calls[0].includes("--user"));
});
