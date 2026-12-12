// Staged single-owner snapshot persistence. No HTTP route or client integration yet.
// Requires Node 22.13+ (VM uses 24). Keep the DB outside the repository.
import {DatabaseSync} from "node:sqlite";
import {parseBackup, MAX_BACKUP_BYTES} from "../src/storage.mjs";
import {createHash} from "node:crypto";
import {openSync, closeSync, chmodSync, lstatSync} from "node:fs";
import {isAbsolute, dirname} from "node:path";
const fields=["version","custom","workouts","programs","events","history","active","favorites","recent","recovery"];
const bad=(code,message)=>Object.assign(Error(message),{code});
const revision=x=>Number.isSafeInteger(x)&&x>=0;
const mutation=x=>typeof x==="string"&&/^[a-zA-Z0-9_-]{16,128}$/.test(x);
export function trainingSnapshot(input){
 if(!input||typeof input!=="object"||Array.isArray(input)||Object.keys(input).some(k=>!fields.includes(k)))throw bad("INVALID","Unexpected snapshot fields; chat/profile/consent are local");
 const raw=JSON.stringify(input);
 if(Buffer.byteLength(raw)>MAX_BACKUP_BYTES)throw bad("INVALID","Snapshot too large");
 return parseBackup(raw);
}
function rowValue(row){return row?{revision:row.revision,payload:trainingSnapshot(JSON.parse(row.payload)),mutationId:row.mutation_id}:null}
export function openSyncStore(path){
 if(!isAbsolute(path))throw Error("Absolute private database path required");
 const parent=lstatSync(dirname(path));
 if(!parent.isDirectory()||(parent.mode&0o077)!==0)throw Error("Private directory (0700) required");
 try{const fd=openSync(path,"wx",0o600);closeSync(fd)}catch(e){if(e.code!=="EEXIST")throw e}
 const file=lstatSync(path);if(!file.isFile()||file.nlink!==1||(file.mode&0o077)!==0)throw Error("Private regular database file required");
 chmodSync(path,0o600);
 const db=new DatabaseSync(path);
 try{
  db.exec("PRAGMA busy_timeout=5000; PRAGMA journal_mode=DELETE; PRAGMA synchronous=FULL; CREATE TABLE IF NOT EXISTS snapshots (id INTEGER PRIMARY KEY CHECK(id IN (1,2)), revision INTEGER NOT NULL, mutation_id TEXT NOT NULL, digest TEXT NOT NULL, payload TEXT NOT NULL);");
  const read=db.prepare("SELECT revision, mutation_id, digest, payload FROM snapshots WHERE id=?");
  const upsert=db.prepare("INSERT INTO snapshots(id,revision,mutation_id,digest,payload) VALUES(?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET revision=excluded.revision, mutation_id=excluded.mutation_id,digest=excluded.digest,payload=excluded.payload");
  return Object.freeze({
   read(){return rowValue(read.get(1))},
   previous(){return rowValue(read.get(2))},
   write({expectedRevision,mutationId,payload}){
    if(!revision(expectedRevision)||!mutation(mutationId))throw bad("INVALID","Invalid revision or mutation");
    const validated=trainingSnapshot(payload),raw=JSON.stringify(validated);
    const digest=createHash("sha256").update(raw).digest("hex");
    db.exec("BEGIN IMMEDIATE");
    try{
     const current=read.get(1);
     if(current?.mutation_id===mutationId){
      if(current.digest!==digest||current.revision!==expectedRevision+1)throw bad("CONFLICT","Mutation reused with different content or revision");
      const result=rowValue(current);db.exec("COMMIT");return result;
     }
     if((current?.revision??0)!==expectedRevision||expectedRevision>=Number.MAX_SAFE_INTEGER)throw bad("CONFLICT","Newer data exists; no overwrite");
     if(current)upsert.run(2,current.revision,current.mutation_id,current.digest,current.payload);
     const next=expectedRevision+1;upsert.run(1,next,mutationId,digest,raw);
     db.exec("COMMIT");return {revision:next,payload:validated,mutationId};
    }catch(e){try{db.exec("ROLLBACK")}catch{}throw e}
   },
   close(){db.close()}
  });
 }catch(e){db.close();throw e}
}
