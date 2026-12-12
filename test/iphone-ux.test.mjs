import test from "node:test";
import assert from "node:assert/strict";
import {isKeyboardOpen,motionDuration,feedback,activeSetSummary,revealFocusedField} from "../src/iphone-ux.mjs";
test("keyboard detection does not treat pinch zoom or browser chrome as typing",()=>{
 const v={layoutHeight:844,visualHeight:490,editing:true};
 assert.equal(isKeyboardOpen(v),true);assert.equal(isKeyboardOpen({...v,editing:false}),false);assert.equal(isKeyboardOpen({...v,scale:2}),false);assert.equal(isKeyboardOpen({...v,visualHeight:790}),false);
});
test("active summary excludes skipped exercises without mutating training",()=>{
 const x={exercises:[{logs:[{done:true},{done:false}]},{skipped:true,logs:[{done:true}]}]},before=JSON.stringify(x);
 assert.deepEqual(activeSetSummary(x),{done:1,total:2});assert.equal(JSON.stringify(x),before);assert.deepEqual(activeSetSummary(null),{done:0,total:0});
});
test("feedback is best effort; reveal only obscured fields",()=>{
 let count=0;feedback(n=>{assert.equal(n,8);count++});feedback(null);feedback(()=>{throw Error("unsupported")});assert.equal(count,1);
 const el={isConnected:true,getBoundingClientRect:()=>({top:100,bottom:600}),scrollIntoView:()=>count++};
 revealFocusedField(el,{offsetTop:0,height:500});assert.equal(count,2);revealFocusedField(el,{offsetTop:0,height:800});assert.equal(count,2);assert.ok(motionDuration("tab")<motionDuration("back"));
});
