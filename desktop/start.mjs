import {spawnSync} from "node:child_process";
import {existsSync} from "node:fs";
import {resolve,join} from "node:path";
import {fileURLToPath} from "node:url";
const root=fileURLToPath(new URL("../",import.meta.url));
const sdk=resolve(process.argv[2]||join(root,"..","sign-in-with-chatgpt-devkit"));
const pinned="0a36fefeb913055c8c7a1a29b63d82b96b2e841a";
const git=spawnSync("git",["-C",sdk,"rev-parse","HEAD"],{encoding:"utf8"});
const clean=spawnSync("git",["-C",sdk,"status","--porcelain","--untracked-files=no"],{encoding:"utf8"});
if(git.status!==0||git.stdout.trim()!==pinned||clean.status!==0||clean.stdout.trim()){console.error("Gebruik de ongewijzigde, vastgezette DevKit-versie uit desktop/README.md.");process.exit(1)}
const cli=join(sdk,"node_modules","electron","cli.js");
if(!existsSync(cli)||!existsSync(join(sdk,"packages/local/dist/index.js"))){console.error("Installeer en bouw eerst de DevKit volgens desktop/README.md.");process.exit(1)}
const build=spawnSync(process.execPath,[join(root,"scripts/build.mjs")],{cwd:root,stdio:"inherit"});if(build.status!==0)process.exit(1);
const env={...process.env,FM_SIWC_DEVKIT:sdk};delete env.NODE_OPTIONS;delete env.ELECTRON_RUN_AS_NODE;
const run=spawnSync(process.execPath,[cli,join(root,"desktop")],{cwd:root,env,stdio:"inherit"});process.exit(run.status??1);
