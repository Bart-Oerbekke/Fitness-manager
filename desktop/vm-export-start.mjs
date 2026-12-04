import {spawnSync} from "node:child_process";
import {resolve,join} from "node:path";
import {fileURLToPath} from "node:url";
import {loadSdk} from "../vm/sdk.mjs";
const root=fileURLToPath(new URL("../",import.meta.url));
const sdk=resolve(process.argv[2]||join(root,"..","sign-in-with-chatgpt-devkit"));
process.env.FM_SIWC_DEVKIT=sdk;
try{await loadSdk()}catch{console.error("Installeer/bouw de gepinde DevKit volgens desktop/README.md.");process.exit(1)}
const env={...process.env};delete env.NODE_OPTIONS;delete env.ELECTRON_RUN_AS_NODE;
const r=spawnSync(process.execPath,[join(sdk,"node_modules","electron","cli.js"),join(root,"desktop","vm-transfer")],{env,stdio:"inherit"});process.exit(r.status??1);
