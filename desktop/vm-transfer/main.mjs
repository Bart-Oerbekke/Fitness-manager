import {app,dialog,safeStorage,shell} from "electron";
import {readFile,writeFile,mkdir,mkdtemp,rm,stat} from "node:fs/promises";
import {join} from "node:path";
import {loadSdk} from "../../vm/sdk.mjs";
import {validateRecipient,sealRegistration} from "../../vm/transfer-crypto.mjs";
app.setName("Fitness Manager VM Transfer");
async function main(){
 if(process.platform!=="win32"||!safeStorage.isEncryptionAvailable())throw Error("Windows DPAPI is vereist.");
 const sdk=await loadSdk();
 const selected=await dialog.showOpenDialog({title:"Kies het publieke ontvangerbestand van je eigen VM",properties:["openFile"],filters:[{name:"VM recipient",extensions:["json"]}]});
 if(selected.canceled)return;
 const path=selected.filePaths[0];if((await stat(path)).size>8192)throw Error("Ontvangerbestand te groot.");
 const recipient=validateRecipient(JSON.parse(await readFile(path,"utf8")));
 const consent=await dialog.showMessageBox({type:"warning",title:"Controleer jouw VM",message:"Vergelijk deze volledige SHA-256 vingerafdruk met die in je eigen SSH-terminal.",detail:recipient.fingerprint+"\n\nNa toestemming log je in via OpenAI. Alleen de geselecteerde registratie wordt versleuteld voor deze VM. Gebruik de overgedragen sessie daarna uitsluitend op de VM.",buttons:["Annuleren","Vingerafdruk klopt, verder"],defaultId:0,cancelId:0});
 if(consent.response!==1)return;
 const out=await dialog.showSaveDialog({title:"Bewaar het versleutelde transportbestand buiten GitHub",defaultPath:join(app.getPath("downloads"),"fitness-manager-vm-transfer.json"),filters:[{name:"Encrypted transfer",extensions:["json"]}]});
 if(out.canceled||!out.filePath)return;
 const parent=join(app.getPath("userData"),"staging");
 await mkdir(parent,{recursive:true});const dir=await mkdtemp(join(parent,"login-"));
 const encryption={id:"fitness-manager-electron-safe-storage-v1",isAvailable:()=>safeStorage.isEncryptionAvailable(),encrypt:s=>safeStorage.encryptString(s),decrypt:b=>safeStorage.decryptString(Buffer.from(b))};
 const store=new sdk.ConnectionStore(dir,encryption);
 const client=sdk.createChatGPT({appName:"Fitness Manager",appId:"fitness-manager",storageDir:dir,credentialEncryption:encryption,redirectPort:0,sendHostId:true,openBrowser:async url=>{const u=new URL(url);if(u.origin!=="https://auth.openai.com")throw Error("Ongeldige aanmeldbestemming.");await shell.openExternal(u.href)}});
 const session=await client.signIn();
 if(session.status!=="connected"||!session.sharing)throw Error("Aanmelding of toestemming niet voltooid.");
 const confirm=await dialog.showMessageBox({type:"question",title:"Verplaats de geselecteerde sessie",message:"Account: "+(session.identity?.email||session.identity?.name||"verbonden account"),detail:"De sessie wordt uitsluitend voor de bevestigde VM versleuteld. Na succesvolle export wordt deze tijdelijke lokale opslag verwijderd zonder de OpenAI-registratie in te trekken.",buttons:["Annuleren","Versleuteld exporteren"],defaultId:0,cancelId:0});
 if(confirm.response!==1){await client.disconnect();await rm(dir,{recursive:true,force:true});return}
 const envelope=await store.withLock(async()=>sealRegistration(await store.read(),recipient));
 await writeFile(out.filePath,JSON.stringify(envelope),{flag:"wx"});
 // Do not call disconnect/revoke after transfer. Only the VM owns later refreshes.
 await rm(dir,{recursive:true,force:true});
 await dialog.showMessageBox({type:"info",title:"Versleutelde export gereed",message:"Bewaar het bestand privé en upload het via jouw eigen SSH-verbinding naar de VM.",detail:"Nooit in GitHub of chat plaatsen. Verwijder het na succesvolle import. De VM moet nog live worden getest."});
}
if(!app.requestSingleInstanceLock()){app.quit()}else{app.whenReady().then(main).then(()=>app.quit()).catch(async()=>{await dialog.showMessageBox({type:"error",message:"Overdracht niet voltooid.",detail:"Controleer de DevKit-versie, de accounttoestemming en of het gekozen exportbestand nog niet bestaat. Er wordt geen token getoond. Gebruik een nieuwe exportnaam en trek eventueel een verlaten registratie in via ChatGPT-instellingen."});app.exit(1)})}
