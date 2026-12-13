import {mkdirSync} from "node:fs";
import {spawnSync} from "node:child_process";
import {homedir} from "node:os";
import {join} from "node:path";
import {loadSdk} from "./sdk.mjs";
import {vmEncryption} from "./credential-encryption.mjs";
import {createCoachHttp} from "./coach-http.mjs";
import {loadAppAssets} from "./app-assets.mjs";
const PORT=8787;
async function main(){
 if(process.platform!=="linux"||process.getuid()===0)throw Error("Run as ordinary VM user");
 const ts=spawnSync("tailscale",["status","--json"],{encoding:"utf8",timeout:10000,maxBuffer:2*1024*1024});
 if(ts.status!==0)throw Error("Tailscale unavailable");
 const state=JSON.parse(ts.stdout),self=state.Self,owner=state.User?.[String(self?.UserID)]?.LoginName,dns=self?.DNSName?.replace(/\.$/,"");
 if(state.BackendState!=="Running"||!owner||!dns||self.Tags?.length||!/^[a-z0-9][a-z0-9.-]+\.ts\.net$/i.test(dns))throw Error("Missing personal Tailscale identity or DNS");
 const origin="https://"+dns;
 let client=null;
 try{
  const encryption=vmEncryption();if(!encryption.isAvailable())throw Error("OS encryption unavailable");
  const sdk=await loadSdk();
  client=sdk.createChatGPT({appName:"Fitness Manager",appId:"fitness-manager",storageDir:join(homedir(),".config","fitness-manager-vm"),sendHostId:true,redirectPort:0,credentialEncryption:encryption,openBrowser(){throw Error("Local consent required")}});
 }catch{console.error("ChatGPT-runtime niet beschikbaar. Privéapp blijft beschikbaar; herstel de koppeling en herstart de service.")}
 // Local-only PWA does not require a live ChatGPT session. API checks sharing.
 let syncStore=null;
 const coachStores={};
 try {
  const {openSyncStore}=await import("./sync-store.mjs");
  const directory=join(homedir(),".local","share","fitness-manager");
  mkdirSync(directory,{recursive:true,mode:0o700});
  syncStore=openSyncStore(join(directory,"training.sqlite"),owner);
  const {coachDomain,coachScopes}=await import("../src/coach-sync.mjs");
  for(const scope of Object.keys(coachScopes)){
   try{coachStores[scope]=openSyncStore(join(directory,"coach-"+scope+".sqlite"),owner,coachDomain(scope).validate)}
   catch{console.error("Coachopslag niet beschikbaar voor "+scope)}
  }
 } catch {
  console.error("Privéopslag niet beschikbaar. Controleer Node en bestandsrechten.");
 }
 const server=createCoachHttp({client,owner,origin,syncStore,coachStores,appAssets:loadAppAssets()});
 server.once("close",()=>{syncStore?.close();for(const store of Object.values(coachStores))store.close()});
 server.on("error",()=>{console.error("Coachserver kon niet luisteren op lokale poort 8787.");process.exitCode=1});
 server.listen(PORT,"127.0.0.1",()=>console.log("COACH_READY: "+origin+" (via Tailscale Serve)"));
 for(const sig of ["SIGINT","SIGTERM"])process.once(sig,()=>{server.close();server.closeAllConnections()});
}
main().catch(()=>{console.error("Coachserver niet gestart. Controleer Tailscale, goedgekeurde DevKit en bestaande ChatGPT-sessie.");process.exitCode=1});
