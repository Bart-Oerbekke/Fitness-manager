import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {activeThread,appendReply,coachChatPrompt,emptyCoachProfile,filterThreads,newThread,workspace} from "../src/coach-chat.mjs";
import {applyCoachUpdate,coachDomain} from "../src/coach-sync.mjs";
import {adviceMarkup} from "../src/coach-view.mjs";
import {emptyState,parseBackup} from "../src/storage.mjs";
import {createSyncClient} from "../src/sync-client.mjs";
import {trainingOnly} from "../src/sync-data.mjs";
import {openSyncStore} from "../vm/sync-store.mjs";

const turn=id=>({id,question:"Vraag "+id,advice:"Advies "+id,workout:null,savedWorkoutId:null});
const state=()=>({...emptyState(),coachChat:workspace({profile:emptyCoachProfile(),turns:[turn("oud")]})});
const domain=coachDomain("threads");

test("dev.11.3 history survives export, new answers and archive. Only selected advice crosses chats",()=>{
 const db=state(),space=db.coachChat;
 for(let i=1;i<=35;i++)appendReply(space,turn("bericht"+i));
 assert.deepEqual(parseBackup(JSON.stringify(db)),db);
 const prompt=()=>JSON.parse(coachChatPrompt(db,"2026-12-13","Hoe verder?").split("\n").at(-1));
 assert.equal(activeThread(space).turns.length,36);
 assert.deepEqual(prompt().conversation.map(x=>x.question),[30,31,32,33,34,35].map(i=>"Vraag bericht"+i));
 activeThread(space).archived=true;
 assert.equal(filterThreads(space,"ADVIES BERICHT2",true).length,1);
 assert.equal(filterThreads(space,"ADVIES BERICHT2",false).length,0);
 newThread(space,"nieuw",{thread:"oud",turn:"bericht4"});
 assert.equal(prompt().earlierAdvice.advice,"Advies bericht4");
 assert.deepEqual(prompt().conversation,[]);
 appendReply(space,turn("nieuw1"));
 assert.equal(prompt().earlierAdvice,undefined);
 assert.ok(!JSON.stringify(prompt()).includes("bericht4"));
});

test("strict sync boundaries omit drafts, empty conversations, consent, model and account",()=>{
 const db=state(),space=db.coachChat;
 space.profile.goal="bewijs-profiel";
 newThread(space,"nieuw",{thread:"oud",turn:"oud"});
 space.drafts[0].text="lokaal";
 const projected=domain.project(db);
 assert.deepEqual(projected,{threads:[space.threads[1]]});
 assert.deepEqual(coachDomain("profile").project(db),{profile:space.profile});
 assert.deepEqual(trainingOnly(db),emptyState());
 for(const key of ["token","consent","drafts","model","account"]){
  const invalid=structuredClone(projected);
  invalid.threads[0].turns[0][key]="private";
  assert.throws(()=>domain.validate(invalid));
  assert.throws(()=>domain.validate({...projected,[key]:false}));
  assert.throws(()=>coachDomain("profile").validate({profile:{...space.profile,[key]:"private"}}));
 }
 assert.throws(()=>domain.validate({threads:[space.threads[0]]}));
 assert.throws(()=>domain.validate({threads:[...projected.threads,...projected.threads]}));
 assert.throws(()=>coachDomain("training"));
 const after=applyCoachUpdate(db,"threads",domain.empty());
 assert.equal(after.coachChat.drafts[0].text,"lokaal");
 assert.throws(()=>coachChatPrompt(after,"2026-12-13","Mijn vraag"),/niet meer beschikbaar/);
});

test("merges independent offline conversations and protects local text on remote deletion",()=>{
 const db=state(),base=domain.project(db),remote=state();
 newThread(db.coachChat,"laptop");appendReply(db.coachChat,turn("a"));
 newThread(remote.coachChat,"iphone");appendReply(remote.coachChat,turn("b"));
 const result=domain.merge(base,domain.project(db),domain.project(remote));
 assert.equal(result.conflicts.length,0);
 assert.deepEqual(result.payload.threads.map(t=>t.id).sort(),["iphone","laptop","oud"]);
 db.coachChat.drafts.push({id:"oud",text:"bewaar mij",source:null});
 const after=applyCoachUpdate(db,"threads",domain.empty());
 assert.equal(after.coachChat.threads[0].id,"oud");
 assert.deepEqual(domain.project(after),domain.empty());
 assert.deepEqual(parseBackup(JSON.stringify(after)),after);
 const profile=coachDomain("profile");
 const a=profile.project(db),b=profile.project(remote);
 a.profile.goal="Snelheid";b.profile.goal="Duur";
 assert.equal(profile.merge(profile.empty(),a,b).conflicts.length,1);
 assert.deepEqual(profile.merge(profile.empty(),a,b,["server"]).payload,b);
});

test("coach SQLite receipt survives a lost response, two offline writers require review",async t=>{
 const dir=mkdtempSync(join(tmpdir(),"fm-chat-"));
 const store=openSyncStore(join(dir,"threads.sqlite"),"synthetic",domain.validate);
 t.after(()=>{store.close();rmSync(dir,{recursive:true})});
 const device=()=>{
  const data={state:state(),revision:0,ready:true,meta:null};
  const client=createSyncClient({domain,read:()=>data,
   commit:async(expected,meta,payload)=>{
    assert.equal(expected,data.revision);
    data.state=applyCoachUpdate(data.state,"threads",payload);data.meta=meta;
    return ++data.revision;
   },
   review:async({initial})=>initial?"merge":["server"],
   status:message=>data.status=message,
   request:async(meta,write)=>{
    if(write){
     store.write(meta.pending);
     if(data.drop){data.drop=false;throw Error("offline")}
    }
    return {instance:store.instance,head:store.read(),accepted:meta?.pending?store.accepted(meta.pending.mutationId):null};
   }});
  return {data,run:client.run};
 };
 const a=device(),b=device();
 await a.run();assert.equal(store.read(),null);
 await a.run(true);a.data.drop=true;await a.run();
 assert.ok(a.data.meta.pending);
 await a.run();assert.equal(store.read().revision,1);assert.equal(a.data.meta.pending,null);
 await b.run(true);
 activeThread(a.data.state.coachChat).title="Laptop";
 activeThread(b.data.state.coachChat).title="Telefoon";
 await a.run();await b.run();
 assert.match(b.data.status,/Conflict/);
 assert.equal(activeThread(b.data.state.coachChat).title,"Telefoon");
 assert.equal(store.read().payload.threads[0].title,"Laptop");
 await b.run(true);assert.equal(activeThread(b.data.state.coachChat).title,"Laptop");
 assert.equal(store.previous().revision,1);
});

test("untrusted response text cannot create HTML or executable links",()=>{
 const html=adviceMarkup("**Kracht**\n\n- <img onerror=alert()>\n- [link](javascript:alert())",s=>s.replaceAll("<","&lt;"));
 assert.match(html,/<strong>Kracht<\/strong>/);
 assert.match(html,/<ul><li>&lt;img/);
 assert.doesNotMatch(html,/<img|<a /);
});
