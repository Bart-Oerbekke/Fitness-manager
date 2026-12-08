import test from "node:test";
import assert from "node:assert/strict";
import {sourceApproved,lockDigest,PIN,LOCK_SHA256} from "../vm/sdk.mjs";
test("only pinned source with the exact patched lock is allowed",()=>{
 assert.ok(sourceApproved(PIN+"\n"," M package-lock.json\n",LOCK_SHA256));
 assert.ok(sourceApproved(PIN," M package-lock.json\r\n",LOCK_SHA256));
 assert.ok(sourceApproved(PIN,"",LOCK_SHA256));
 assert.equal(sourceApproved(PIN," M package-lock.json\n M packages/local/src/index.ts\n",LOCK_SHA256),false);
 assert.equal(sourceApproved(PIN," M package.json\n",LOCK_SHA256),false);
 assert.equal(sourceApproved(PIN," M package-lock.json\n","wrong"),false);
 assert.equal(sourceApproved("wrong","",LOCK_SHA256),false);
 assert.equal(lockDigest("test\r\n"),lockDigest("test\n"));
});
