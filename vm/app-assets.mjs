import {readFileSync,existsSync} from "node:fs";
import {assets} from "../scripts/assets.mjs";
const types={html:"text/html; charset=utf-8",mjs:"text/javascript; charset=utf-8",js:"text/javascript; charset=utf-8",css:"text/css; charset=utf-8",svg:"image/svg+xml",png:"image/png",md:"text/plain; charset=utf-8",webmanifest:"application/manifest+json"};
// Load only explicitly built public app-shell assets. No request-derived filesystem paths.
export function loadAppAssets(root=new URL("../dist/",import.meta.url)){
 if(!existsSync(new URL("index.html",root)))return new Map();
 const map=new Map(assets.map(path=>["/app/"+path,{data:readFileSync(new URL(path,root)),type:types[path.split(".").at(-1)]}]));
 map.set("/app/",map.get("/app/index.html"));return map;
}
