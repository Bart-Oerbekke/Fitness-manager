const {contextBridge,ipcRenderer}=require("electron");
const call=async(name,...args)=>{const r=await ipcRenderer.invoke("fm-coach:"+name,...args);if(!r?.ok)throw Error(r?.error||"Lokale ChatGPT-runtime niet beschikbaar.");return r.value};
contextBridge.exposeInMainWorld("fmCoach",Object.freeze({
 status:()=>call("status"),connect:()=>call("connect"),reconsent:()=>call("reconsent"),
 cancel:()=>call("cancel"),disconnect:()=>call("disconnect"),models:()=>call("models"),
 ask:(model,prompt)=>call("ask",model,prompt),usage:()=>call("usage")
}));
