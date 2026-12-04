import {spawnSync} from "node:child_process";
import {resolve,join} from "node:path";
import {homedir} from "node:os";
import {pathToFileURL} from "node:url";
export const PIN="0a36fefeb913055c8c7a1a29b63d82b96b2e841a";
export async function loadSdk(){
 const path=resolve(process.env.FM_SIWC_DEVKIT||join(homedir(),"sign-in-with-chatgpt-devkit"));
 const git=args=>spawnSync("git",["-C",path,...args],{encoding:"utf8",timeout:10000});
 const head=git(["rev-parse","HEAD"]),clean=git(["status","--porcelain","--untracked-files=no"]);
 if(head.status!==0||head.stdout.trim()!==PIN||clean.status!==0||clean.stdout.trim())throw Error("De officiële DevKit moet op de vastgezette, ongewijzigde versie staan.");
 const mod=await import(pathToFileURL(join(path,"packages/local/dist/index.js")).href);
 // ConnectionStore is an internal API of this exact pinned version, not a public compatibility promise.
 const {ConnectionStore}=await import(pathToFileURL(join(path,"packages/local/dist/storage.js")).href);
 return {...mod,ConnectionStore};
}
