import test from "node:test";
import assert from "node:assert/strict";
import {duplicateRound,insertSessionSet,nextTrainingSet,snapshot} from "../src/core.mjs";
const block=()=>[{id:"a",sets:2,supersetNext:true,setTargets:[{kg:"30"},{kg:"35"}]},{id:"b",sets:2,warmupCount:1}];
test("duplicating a round preserves block counts, copies targets and rejects unequal sets",()=>{
 const list=block();
 assert.ok(duplicateRound(list,0,0));
 assert.deepEqual(list.map(e=>e.sets),[3,3]);
 list[0].setTargets[1].kg="40";
 assert.equal(list[0].setTargets[0].kg,"30");
 assert.equal(list[0].setTargets[2].kg,"35");
 list[0].sets=4;
 assert.equal(duplicateRound(list,1,1),false);
 assert.equal(list[1].sets,3);
});
test("next set prioritizes warm-up then paired rounds and repeats require fresh confirmation",()=>{
 const list=snapshot({exercises:block()});
 assert.deepEqual(nextTrainingSet(list),{index:1,set:0});
 list[1].logs[0].done=true;
 assert.deepEqual(nextTrainingSet(list),{index:0,set:0});
 Object.assign(list[0].logs[0],{done:true,reps:"7",kg:"34"});
 assert.equal(insertSessionSet(list[0],true),false);
 assert.equal(insertSessionSet(list[0],false),true);
 assert.deepEqual(list[0].logs.at(-1),{reps:"7",kg:"34",done:false,extra:true});
 assert.deepEqual(nextTrainingSet(list),{index:1,set:1});
 assert.ok(insertSessionSet(list[1],true));
 assert.equal(list[1].logs[1].warmup,true);
});
