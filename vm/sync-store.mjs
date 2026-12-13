import {validateTraining} from "../src/sync-data.mjs";
import {DatabaseSync} from "node:sqlite";
import {createHash,randomUUID} from "node:crypto";
import {openSync, closeSync, chmodSync, lstatSync} from "node:fs";
import {isAbsolute, dirname} from "node:path";
const bad=(code,message)=>Object.assign(Error(message),{code});
const revision=x=>Number.isSafeInteger(x)&&x>=0;
const mutation=x=>typeof x==="string"&&/^[a-zA-Z0-9_-]{16,128}$/.test(x);
export function trainingSnapshot(input) {
 try { return validateTraining(input); }
 catch { throw bad("INVALID","Ongeldige trainingsgegevens"); }
}
const hash = data => createHash("sha256").update(data).digest("hex");
function rowValue(row,validate) {
 if (!row) return null;
 if (hash(row.payload) !== row.digest) throw bad("CORRUPT","Opslagcontrole mislukt");
 return {revision:row.revision,payload:validate(JSON.parse(row.payload)),mutationId:row.mutation_id};
}
export function openSyncStore(path,owner="local",validator=trainingSnapshot){
 const validate=input=>{try{return validator(input)}catch{throw bad("INVALID","Ongeldige gegevens")}};
 if(!isAbsolute(path))throw Error("Absolute private database path required");
 const owned=stat=>typeof process.getuid!=="function"||stat.uid===process.getuid();
 const parent=lstatSync(dirname(path));
 if(!owned(parent)||!parent.isDirectory()||(parent.mode&0o077)!==0)throw Error("Private directory (0700) required");
 try{const fd=openSync(path,"wx",0o600);closeSync(fd)}catch(e){if(e.code!=="EEXIST")throw e}
 const file=lstatSync(path);if(!owned(file)||!file.isFile()||file.nlink!==1||(file.mode&0o077)!==0)throw Error("Private regular database file required");
 chmodSync(path,0o600);
 const db=new DatabaseSync(path);
 try{
  db.exec("PRAGMA busy_timeout=5000; PRAGMA journal_mode=DELETE; PRAGMA synchronous=FULL; CREATE TABLE IF NOT EXISTS snapshots (id INTEGER PRIMARY KEY CHECK(id IN (1,2)), revision INTEGER NOT NULL, mutation_id TEXT NOT NULL, digest TEXT NOT NULL, payload TEXT NOT NULL);");
  db.exec(`
   CREATE TABLE IF NOT EXISTS receipts (mutation_id TEXT PRIMARY KEY, revision INTEGER UNIQUE, digest TEXT);
   CREATE TABLE IF NOT EXISTS identity (id INTEGER PRIMARY KEY CHECK(id=1), instance TEXT, owner TEXT);
   INSERT OR IGNORE INTO receipts SELECT mutation_id, revision, digest FROM snapshots;
  `);
  db.prepare("INSERT OR IGNORE INTO identity VALUES(1,?,?)").run(randomUUID(),hash(owner));
  const identity = db.prepare("SELECT instance,owner FROM identity").get();
  if (identity.owner !== hash(owner)) throw Error("Onbekende eigenaar");
  const receipt=db.prepare("SELECT revision,digest FROM receipts WHERE mutation_id=?");
  const read=db.prepare("SELECT revision, mutation_id, digest, payload FROM snapshots WHERE id=?");
  const upsert=db.prepare("INSERT INTO snapshots(id,revision,mutation_id,digest,payload) VALUES(?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET revision=excluded.revision, mutation_id=excluded.mutation_id,digest=excluded.digest,payload=excluded.payload");
  return Object.freeze({
   instance:identity.instance,
   accepted(id){return receipt.get(id)?.revision ?? null},
   read(){return rowValue(read.get(1),validate)},
   previous(){return rowValue(read.get(2),validate)},
   write({expectedRevision,mutationId,payload}){
    if(!revision(expectedRevision)||!mutation(mutationId))throw bad("INVALID","Invalid revision or mutation");
    const validated=validate(payload),raw=JSON.stringify(validated);
    const digest=hash(raw);
    db.exec("BEGIN IMMEDIATE");
    try{
     const current=read.get(1);
     const past=receipt.get(mutationId);
     if(past && current?.mutation_id!==mutationId) throw bad("CONFLICT","Already processed");
     if(current?.mutation_id===mutationId){
      if(current.digest!==digest||current.revision!==expectedRevision+1)throw bad("CONFLICT","Mutation reused with different content or revision");
      const result=rowValue(current,validate);db.exec("COMMIT");return result;
     }
     if((current?.revision??0)!==expectedRevision||expectedRevision>=Number.MAX_SAFE_INTEGER)throw bad("CONFLICT","Newer data exists; no overwrite");
     if(current)rowValue(current,validate);
     db.prepare("INSERT INTO receipts VALUES(?,?,?)").run(mutationId,expectedRevision+1,digest);
     if(current)upsert.run(2,current.revision,current.mutation_id,current.digest,current.payload);
     const next=expectedRevision+1;upsert.run(1,next,mutationId,digest,raw);
     db.exec("COMMIT");return {revision:next,payload:validated,mutationId};
    }catch(e){try{db.exec("ROLLBACK")}catch{}throw e}
   },
   close(){db.close()}
  });
 }catch(e){db.close();throw e}
}
