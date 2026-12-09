import { mkdir, copyFile, rm, readFile, mkdtemp, rename, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { assets } from './assets.mjs';
import {createHash} from 'node:crypto';

const root = fileURLToPath(new URL('../', import.meta.url));
const output = resolve(root, 'dist');

const sw=await readFile(resolve(root,"sw.js"),"utf8");
const manifest=JSON.parse(sw.match(/const ASSETS=(\[[^\n]+\]);/)[1]).map(a=>a.replace(/^\.\//,""));
const expected=assets.filter(a=>a!=="sw.js");
if(new Set(manifest).size!==manifest.length||manifest.length!==expected.length||expected.some(a=>!manifest.includes(a)))throw Error("Build and offline asset lists differ");
const stage=await mkdtemp(resolve(root,".fm-build-")),previous=stage+"-previous";
let total=0,images=0,hadPrevious=false;
const media={},shellHash=createHash("sha256");
try{
 for(const asset of assets){
  const dest=resolve(stage,asset);
  await mkdir(dirname(dest),{recursive:true});
  await copyFile(resolve(root,asset),dest);
  const data=await readFile(dest),bytes=data.length;total+=bytes;
  shellHash.update(asset+"\0"+bytes+"\0").update(data);
  if(asset.endsWith(".png")){images+=bytes;media["./"+asset]=createHash("sha256").update(data).digest("hex")}
 }
 // Content-derived cache identity prevents two different built shells sharing a cache.
 const generated=sw.replace(/const CACHE="([^"]+)";/,(_,name)=>'const CACHE="'+name+"-"+shellHash.digest("hex").slice(0,24)+'";').replace("const MEDIA_SHA256={};","const MEDIA_SHA256="+JSON.stringify(media)+";");
 if(generated===sw||!Object.keys(media).length)throw Error("Generated cache identity or media fingerprints missing");
 await writeFile(resolve(stage,"sw.js"),generated);
 total+=Buffer.byteLength(generated)-Buffer.byteLength(sw);
 try{await rename(output,previous);hadPrevious=true}catch(e){if(e.code!=="ENOENT")throw e}
 try{await rename(stage,output)}catch(e){if(hadPrevious)await rename(previous,output);throw e}
 if(hadPrevious)await rm(previous,{recursive:true,force:true});
 console.log("Static preview prepared: "+assets.length+" files in dist/");
 console.log("FM_BUILD_METRICS "+JSON.stringify({assets:assets.length,totalBytes:total,imageBytes:images,nonImageBytes:total-images}));
}finally{await rm(stage,{recursive:true,force:true})}
