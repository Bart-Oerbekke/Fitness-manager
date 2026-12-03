import {app,BrowserWindow,protocol,session,ipcMain,safeStorage,shell,net} from "electron";
import {join,resolve,relative,isAbsolute} from "node:path";
import {fileURLToPath,pathToFileURL} from "node:url";
import {stat} from "node:fs/promises";
import {createCoachService} from "./coach-service.mjs";
const SCHEME="fitness-manager";
const HOME=SCHEME+"://app/index.html";
const dist=fileURLToPath(new URL("../dist/",import.meta.url));
const preload=fileURLToPath(new URL("./preload.cjs",import.meta.url));
app.setName("Fitness Manager");
protocol.registerSchemesAsPrivileged([{scheme:SCHEME,privileges:{standard:true,secure:true,supportFetchAPI:true,corsEnabled:true}}]);
if(!app.requestSingleInstanceLock()){app.quit()}else{
 let win,client;
 app.on("second-instance",()=>{if(win){if(win.isMinimized())win.restore();win.focus()}});
 app.on("window-all-closed",()=>app.quit());
 app.whenReady().then(start).catch(()=>{console.error("Fitness Manager desktop kon niet starten. Controleer de installatie-instructies.");app.exit(1)});
 async function start(){
  const sdkDir=process.env.FM_SIWC_DEVKIT;
  if(!sdkDir||!isAbsolute(sdkDir))throw Error("Stel FM_SIWC_DEVKIT in via desktop/start.mjs.");
  const sdk=await import(pathToFileURL(join(sdkDir,"packages/local/dist/index.js")).href);
  const available=()=>safeStorage.isEncryptionAvailable()&&(process.platform!=="linux"||["gnome_libsecret","kwallet","kwallet5","kwallet6"].includes(safeStorage.getSelectedStorageBackend()));
  const requireEncryption=()=>{if(!available())throw Error("Veilige OS-opslag is niet beschikbaar.")};
  client=sdk.createChatGPT({
   appName:"Fitness Manager",appId:"fitness-manager",sendHostId:true,redirectPort:0,
   storageDir:join(app.getPath("userData"),"chatgpt"),
   credentialEncryption:{id:"fitness-manager-electron-safe-storage-v1",isAvailable:available,
    encrypt(value){requireEncryption();return safeStorage.encryptString(value)},
    decrypt(value){requireEncryption();return safeStorage.decryptString(Buffer.from(value))}},
   openBrowser:async url=>{const target=new URL(url);if(target.origin!=="https://auth.openai.com")throw Error("Ongeldige aanmeldbestemming.");await shell.openExternal(target.href)}
  });
  const service=createCoachService(client);
  const csp="default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self'; font-src 'self'; object-src 'none'; base-uri 'none'; frame-src 'none'; form-action 'none'";
  // Only serve the built static app; no local credentials or arbitrary filesystem access.
  protocol.handle(SCHEME,async request=>{
   try{
    const url=new URL(request.url);
    if(url.hostname!=="app"||url.port||url.username||url.password||request.method!=="GET")return new Response("",{status:403});
    const pathname=decodeURIComponent(url.pathname),file=resolve(dist,"."+pathname),rel=relative(dist,file);
    if(!rel||rel.startsWith("..")||isAbsolute(rel))return new Response("",{status:404});
    const info=await stat(file);if(!info.isFile())return new Response("",{status:404});
    const upstream=await net.fetch(pathToFileURL(file).href);
    const headers=new Headers(upstream.headers);headers.set("Content-Security-Policy",csp);headers.set("X-Content-Type-Options","nosniff");
    if(file.endsWith(".mjs"))headers.set("Content-Type","text/javascript; charset=utf-8");
    return new Response(upstream.body,{status:upstream.status,headers});
   }catch{return new Response("",{status:404})}
  });
  session.defaultSession.setPermissionRequestHandler((_wc,_perm,callback)=>callback(false));
  session.defaultSession.setPermissionCheckHandler(()=>false);
  win=new BrowserWindow({width:460,height:860,minWidth:340,minHeight:520,webPreferences:{preload,contextIsolation:true,sandbox:true,nodeIntegration:false,webSecurity:true,devTools:false}});
  const allowedSender=e=>e.sender===win.webContents&&e.senderFrame===win.webContents.mainFrame&&e.senderFrame.url===HOME;
  const handle=(name,fn)=>ipcMain.handle("fm-coach:"+name,async(e,...args)=>{
   if(!allowedSender(e))return {ok:false,error:"Niet-toegestane aanroep."};
   try{return {ok:true,value:await fn(...args)}}catch(err){
    // No raw provider error, stack, token, prompt or response is logged or sent.
    const code=typeof err?.code==="string"&&/^[a-z0-9_]{1,80}$/.test(err.code)?err.code:"";
    return {ok:false,error:"ChatGPT-actie mislukt. Controleer je verbinding, toestemming en gebruikslimiet."+(code?" ("+code+")":"")};
   }
  });
  handle("status",()=>service.status());handle("connect",()=>service.connect());handle("reconsent",()=>service.reconsent());
  handle("cancel",()=>service.cancel());handle("disconnect",()=>service.disconnect());handle("models",()=>service.models());
  handle("ask",(model,prompt)=>service.ask(model,prompt));
  handle("usage",()=>shell.openExternal("https://chatgpt.com/settings/usage"));
  win.webContents.on("will-navigate",(e,url)=>{if(url!==HOME)e.preventDefault()});
  win.webContents.on("will-redirect",e=>e.preventDefault());
  win.webContents.on("will-attach-webview",e=>e.preventDefault());
  win.webContents.setWindowOpenHandler(({url})=>{
   try{const u=new URL(url);if(u.protocol==="https:"&&["chatgpt.com","www.youtube.com","youtu.be"].includes(u.hostname))void shell.openExternal(u.href)}catch{}
   return {action:"deny"};
  });
  await win.loadURL(HOME);
 }
}
