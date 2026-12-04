import {spawnSync} from "node:child_process";
// Debian 13 systemd user-scoped host-key protection. Never fall back to null-key/plaintext.
export function vmEncryption(name="fitness-manager-chatgpt",runner=spawnSync){
 if(!/^[a-z0-9-]{1,60}$/.test(name))throw Error("Ongeldige credentialnaam.");
 function run(command,input){
  const args=["--user","--name="+name,"--quiet",...(command==="encrypt"?["--with-key=host"]:[]),command,"-","-"];
  const r=runner("systemd-creds",args,{input,encoding:null,maxBuffer:2*1024*1024,timeout:15000,windowsHide:true});
  if(r.status!==0||!Buffer.isBuffer(r.stdout)||!r.stdout.length)throw Error("OS-credentialversleuteling niet beschikbaar.");
  return r.stdout;
 }
 let verified=false;
 return {id:"fitness-manager-systemd-user-v1",isAvailable(){
  if(verified)return true;
  try{const test=Buffer.from("fitness-manager-preflight");verified=run("decrypt",run("encrypt",test)).equals(test)}catch{return false}
  return verified;
 },encrypt(s){return run("encrypt",Buffer.from(s,"utf8"))},decrypt(b){const out=run("decrypt",b);try{return out.toString("utf8")}finally{out.fill(0)}}};
}
