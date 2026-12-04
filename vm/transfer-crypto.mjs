// An explicitly selected SIWC registration, encrypted for one VM recipient.
// No OAuth data is printed, written in plaintext or exposed to the renderer.
import {createPublicKey,createPrivateKey,createHash,randomBytes,randomUUID,generateKeyPairSync,publicEncrypt,privateDecrypt,createCipheriv,createDecipheriv,constants} from "node:crypto";
const HOST=/^urn:uuid:[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const MAX=256*1024, LIFETIME=24*60*60*1000;
const fingerprint=key=>createHash("sha256").update(createPublicKey(key).export({format:"der",type:"spki"})).digest("hex");
function bytes(s,max,exact){
 if(typeof s!=="string"||s.length>Math.ceil(max/3)*4+4)throw Error("Ongeldig overdrachtsbestand.");
 const b=Buffer.from(s,"base64");
 if(!b.length||b.length>max||b.toString("base64")!==s||(exact&&b.length!==exact))throw Error("Ongeldig overdrachtsbestand.");
 return b;
}
export function validateRecipient(r){
 if(!r||r.version!==1||!HOST.test(r.hostId)||typeof r.publicKey!=="string"||r.publicKey.length>4096)throw Error("Ongeldige VM-ontvanger.");
 const key=createPublicKey(r.publicKey);
 if(key.asymmetricKeyType!=="rsa"||key.asymmetricKeyDetails.modulusLength!==3072||fingerprint(r.publicKey)!==r.fingerprint)throw Error("Ongeldige VM-sleutel.");
 return {version:1,hostId:r.hostId,publicKey:r.publicKey,fingerprint:r.fingerprint};
}
export function createRecipient(hostId){
 if(!HOST.test(hostId))throw Error("Ongeldige host-ID.");
 const {publicKey,privateKey}=generateKeyPairSync("rsa",{modulusLength:3072,publicKeyEncoding:{type:"spki",format:"pem"},privateKeyEncoding:{type:"pkcs8",format:"pem"}});
 return {recipient:{version:1,hostId,publicKey,fingerprint:fingerprint(publicKey)},privateKey};
}
export function selectRegistration(state){
 const p=state?.profiles?.find(x=>x.id===state.activeProfileId);
 if(state?.version!==2||!p||p.status!=="connected"||p.pendingRefresh||p.requiresNewRegistration||!p.scopes?.includes("chatgpt.tokens.use.direct")||!p.credentials?.accessToken||!p.credentials?.refreshToken||!p.profileIdToken||!p.subject)throw Error("Geen volledig geverifieerde actieve registratie met ChatGPT-planrechten.");
 return {version:2,activeProfileId:p.id,profiles:[p],pendingRegistrations:[]};
}
const header=(r,issuedAt)=>({version:1,hostId:r.hostId,fingerprint:r.fingerprint,issuedAt});
export function sealRegistration(state,recipient,now=Date.now()){
 const r=validateRecipient(recipient),h=header(r,now);
 const plain=Buffer.from(JSON.stringify(selectRegistration(state)),"utf8");
 if(plain.length>MAX)throw Error("Overdrachtsbestand te groot.");
 const key=randomBytes(32),iv=randomBytes(12);
 try{
  const c=createCipheriv("aes-256-gcm",key,iv);
  c.setAAD(Buffer.from(JSON.stringify(h)));
  const ciphertext=Buffer.concat([c.update(plain),c.final()]);
  return {...h,wrappedKey:publicEncrypt({key:r.publicKey,padding:constants.RSA_PKCS1_OAEP_PADDING,oaepHash:"sha256"},key).toString("base64"),iv:iv.toString("base64"),tag:c.getAuthTag().toString("base64"),ciphertext:ciphertext.toString("base64")};
 }finally{plain.fill(0);key.fill(0)}
}
export function openRegistration(envelope,recipient,privateKey,now=Date.now()){
 const r=validateRecipient(recipient);
 if(!envelope||envelope.version!==1||envelope.hostId!==r.hostId||envelope.fingerprint!==r.fingerprint||!Number.isSafeInteger(envelope.issuedAt)||envelope.issuedAt>now+5*60*1000||now-envelope.issuedAt>LIFETIME)throw Error("Overdracht hoort niet bij deze VM of is verlopen.");
 const pk=createPrivateKey(privateKey);
 if(createHash("sha256").update(createPublicKey(pk).export({type:"spki",format:"der"})).digest("hex")!==r.fingerprint)throw Error("VM-sleutel komt niet overeen.");
 const key=privateDecrypt({key:pk,padding:constants.RSA_PKCS1_OAEP_PADDING,oaepHash:"sha256"},bytes(envelope.wrappedKey,384,384));
 let plain;
 try{
  if(key.length!==32)throw Error("Ongeldige sleutel.");
  const d=createDecipheriv("aes-256-gcm",key,bytes(envelope.iv,12,12));
  d.setAAD(Buffer.from(JSON.stringify(header(r,envelope.issuedAt))));
  d.setAuthTag(bytes(envelope.tag,16,16));
  plain=Buffer.concat([d.update(bytes(envelope.ciphertext,MAX)),d.final()]);
  const state=JSON.parse(plain.toString("utf8"));
  if(state.profiles?.length!==1||state.pendingRegistrations?.length!==0)throw Error("Overdracht bevat meerdere registraties.");
  return selectRegistration(state);
 }finally{key.fill(0);plain?.fill(0)}
}
