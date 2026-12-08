import {spawnSync} from "node:child_process";
import {resolve,join} from "node:path";
import {homedir} from "node:os";
import {pathToFileURL} from "node:url";
import {readFileSync,existsSync} from "node:fs";
import {createHash} from "node:crypto";
export const PIN="0a36fefeb913055c8c7a1a29b63d82b96b2e841a";
export const LOCK_SHA256="740f0b50e20177b290c5357ff25226c631467ea192cd1560014bcbd8a4c0bf6b";
export function lockDigest(content){return createHash("sha256").update(String(content).replace(/\r\n/g,"\n"),"utf8").digest("hex")}
export function sourceApproved(head,status,digest){
 return head.trim()===PIN && [""," M package-lock.json","M  package-lock.json","MM package-lock.json"].includes(status.replace(/\r\n/g,"\n").replace(/\n$/,"")) && digest===LOCK_SHA256;
}
export function verifySdk(path,{desktop=false}={}){
 const git=args=>spawnSync("git",["-C",path,...args],{encoding:"utf8",timeout:10000});
 const head=git(["rev-parse","HEAD"]),clean=git(["status","--porcelain","--untracked-files=no"]);
 const lock=readFileSync(join(path,"package-lock.json"),"utf8");
 if(head.status!==0||clean.status!==0||!sourceApproved(head.stdout,clean.stdout,lockDigest(lock)))throw Error("DevKit source or security lockfile is not approved.");
 const packages=JSON.parse(lock).packages;
 const required=["jose","openai","proper-lockfile","graceful-fs","retry","signal-exit",...(desktop?["electron","@electron/get","@electron-internal/extract-zip"]:[])];
 for(const name of required){
  const key="node_modules/"+name;
  const actual=JSON.parse(readFileSync(join(path,key,"package.json"),"utf8"));
  if(actual.version!==packages[key]?.version)throw Error("Installed dependency does not match approved lockfile: "+name);
 }
 for(const name of ["undici","cross-spawn"]){
  if(existsSync(join(path,"node_modules",name,"package.json")))throw Error("Removed dependency still installed: "+name);
 }
 return path;
}
export async function loadSdk(){
 const path=verifySdk(resolve(process.env.FM_SIWC_DEVKIT||join(homedir(),"sign-in-with-chatgpt-devkit")),{desktop:process.platform==="win32"});
 const mod=await import(pathToFileURL(join(path,"packages/local/dist/index.js")).href);
 const {ConnectionStore}=await import(pathToFileURL(join(path,"packages/local/dist/storage.js")).href);
 return {...mod,ConnectionStore};
}
