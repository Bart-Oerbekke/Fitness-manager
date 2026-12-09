import { mkdir, copyFile, rm, readFile, stat, mkdtemp, rename } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { assets } from './assets.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const output = resolve(root, 'dist');

const sw=await readFile(resolve(root,"sw.js"),"utf8");
const manifest=JSON.parse(sw.match(/const ASSETS=(\[[^\n]+\]);/)[1]).map(a=>a.replace(/^\.\//,""));
const expected=assets.filter(a=>a!=="sw.js");
if(new Set(manifest).size!==manifest.length||manifest.length!==expected.length||expected.some(a=>!manifest.includes(a)))throw Error("Build and offline asset lists differ");
const stage=await mkdtemp(resolve(root,".fm-build-")),previous=stage+"-previous";
let total=0,images=0,hadPrevious=false;
try{
 for(const asset of assets){
  const dest=resolve(stage,asset);
  await mkdir(dirname(dest),{recursive:true});
  await copyFile(resolve(root,asset),dest);
  const bytes=(await stat(dest)).size;total+=bytes;if(asset.endsWith(".png"))images+=bytes;
 }
 try{await rename(output,previous);hadPrevious=true}catch(e){if(e.code!=="ENOENT")throw e}
 try{await rename(stage,output)}catch(e){if(hadPrevious)await rename(previous,output);throw e}
 if(hadPrevious)await rm(previous,{recursive:true,force:true});
 console.log("Static preview prepared: "+assets.length+" files in dist/");
 console.log("FM_BUILD_METRICS "+JSON.stringify({assets:assets.length,totalBytes:total,imageBytes:images,nonImageBytes:total-images}));
}finally{await rm(stage,{recursive:true,force:true})}
