import {mkdir,lstat,readFile,writeFile,rm,chmod} from "node:fs/promises";
import {homedir} from "node:os";
import {join,resolve} from "node:path";
import {loadSdk} from "./sdk.mjs";
import {vmEncryption} from "./credential-encryption.mjs";
import {createRecipient,validateRecipient,openRegistration} from "./transfer-crypto.mjs";
const home=homedir(),dir=join(home,".config","fitness-manager-vm"),publicFile=join(home,"fitness-manager-vm-recipient.json"),keyFile=join(dir,"transfer-key.cred");
async function exists(path){try{await lstat(path);return true}catch(e){if(e.code==="ENOENT")return false;throw e}}
async function json(path,max=512*1024){
 const s=await lstat(path);if(!s.isFile()||s.isSymbolicLink()||s.size>max)throw Error("Ongeldig bestand.");
 return JSON.parse(await readFile(path,"utf8"));
}
async function main(){
 if(process.platform!=="linux"||process.getuid()===0)throw Error("Gebruik je gewone Linux-gebruiker, niet root.");
 if(Number(process.versions.node.split(".")[0])<22)throw Error("Activeer Node.js 24.");
 const encryption=vmEncryption(),transferEncryption=vmEncryption("fitness-manager-vm-transfer");
 if(!encryption.isAvailable()||!transferEncryption.isAvailable())throw Error("Geblokkeerd: systemd user-credentialversleuteling werkt niet.");
 const sdk=await loadSdk();
 await mkdir(dir,{recursive:true,mode:0o700});
 const stat=await lstat(dir);if(!stat.isDirectory()||stat.isSymbolicLink()||stat.uid!==process.getuid())throw Error("Onveilige opslagmap.");
 await chmod(dir,0o700);
 const store=new sdk.ConnectionStore(dir,encryption);
 const client=sdk.createChatGPT({appName:"Fitness Manager",appId:"fitness-manager",storageDir:dir,sendHostId:true,redirectPort:0,credentialEncryption:encryption,openBrowser(){throw Error("Aanmelden gebeurt uitsluitend lokaal op de laptop.")}});
 const cmd=process.argv[2]||"check";
 if(cmd==="check"){console.log("VM_READY: Node "+process.version+"; DevKit en OS-versleuteling OK");return}
 if(cmd==="prepare"){
  await store.withLock(async()=>{
   if(await store.read())throw Error("Er bestaat al een registratie; niet overschrijven.");
   const hostId=await store.getHostId();
   const pubExists=await exists(publicFile),keyExists=await exists(keyFile);
   if(pubExists||keyExists){
    if(!pubExists||!keyExists)throw Error("Onvolledige eerdere voorbereiding; stop en laat de bestanden controleren.");
    const r=validateRecipient(await json(publicFile,8192));if(r.hostId!==hostId)throw Error("Bestaande ontvanger hoort niet bij deze VM.");
    console.log("Recipient: "+publicFile+"\nSHA256: "+r.fingerprint);return;
   }
   const {recipient,privateKey}=createRecipient(hostId);
   await writeFile(keyFile,transferEncryption.encrypt(privateKey),{flag:"wx",mode:0o600});
   await writeFile(publicFile,JSON.stringify(recipient,null,2),{flag:"wx",mode:0o600});
   console.log("Recipient: "+publicFile+"\nSHA256: "+recipient.fingerprint);
  });return;
 }
 if(cmd==="import"){
  if(!process.argv[3])throw Error("Geef het versleutelde overdrachtsbestand mee.");
  const source=resolve(process.argv[3]);
  await store.withLock(async()=>{
   if(await store.read())throw Error("Er bestaat al een registratie; niet overschrijven.");
   const hostId=await store.getHostId(),r=validateRecipient(await json(publicFile,8192));
   if(r.hostId!==hostId)throw Error("Verkeerde host-ID.");
   const keyInfo=await lstat(keyFile);if(!keyInfo.isFile()||keyInfo.isSymbolicLink()||keyInfo.uid!==process.getuid()||(keyInfo.mode&0o077)!==0||keyInfo.size>16384)throw Error("Onveilige overdrachtsleutel.");
   const key=transferEncryption.decrypt(await readFile(keyFile));
   const state=openRegistration(await json(source),r,key);
   await store.write(state);
  });
  const session=await client.getSession();
  if(session.status!=="connected"||!session.sharing)throw Error("Geïmporteerde registratie niet bruikbaar.");
  await rm(keyFile); // One-time VM recipient: not the actual account credentials.
  await rm(publicFile);
  console.log("CONNECTED: ChatGPT-planrechten aanwezig. Verwijder het versleutelde transportbestand nadat de test is geslaagd.");return;
 }
 if(cmd==="models"){
  const s=await client.getSession();
  if(s.status!=="connected"||!s.sharing)throw Error("Nog geen ChatGPT-planverbinding.");
  const models=await client.listModels({signal:AbortSignal.timeout(30000)});
  console.log("MODELS_OK: "+models.length+" beschikbare modellen");return;
 }
 if(cmd==="test"){
  const s=await client.getSession();if(s.status!=="connected"||!s.sharing)throw Error("Nog geen ChatGPT-planverbinding.");
  const models=await client.listModels({signal:AbortSignal.timeout(30000)});
  if(!models.length)throw Error("Geen model beschikbaar.");
  const model=process.argv[3]||models[0].slug;
  if(!models.some(m=>m.slug===model))throw Error("Model niet beschikbaar.");
  const r=await client.streamResponse({model,input:"Antwoord uitsluitend met: AI-verbinding werkt.",signal:AbortSignal.timeout(60000)});
  console.log("INFERENCE_OK: "+String(r.text).slice(0,200));return;
 }
 throw Error("Gebruik check, prepare, import, models of test.");
}
main().catch(e=>{const code=typeof e?.code==="string"&&/^[a-z0-9_]{1,80}$/i.test(e.code)?e.code:"";console.error("VM-actie mislukt. Controleer installatie, veilige opslag of registratie."+(code?" ("+code+")":""));process.exitCode=1});
