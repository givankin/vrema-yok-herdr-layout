// Sync only the files managed by this project. Back up changed files first.
import {mkdir, readFile, readdir, copyFile, rename} from "node:fs/promises";
import {join,dirname} from "node:path";
import {homedir} from "node:os";
import {fileURLToPath} from "node:url";
const root=fileURLToPath(new URL(".",import.meta.url));
const home=process.env.HERDR_APP_HOME||join(homedir(),".config/herdr-app");
const backup=join(home,"backups","vrema-yok-"+Date.now());
const mod="mods/vrema-yok";
const files=(await readdir(join(root,mod))).filter(n=>/\.(js|png|svg)$/.test(n)&&n!=="main.js").map(n=>mod+"/"+n);
files.push(mod+"/mod.json",mod+"/main.js","layouts/vrema-yok.json");
let changes=0;
for(const file of files){
 const src=join(root,file),dest=join(home,file);
 const old=await readFile(dest).catch(e=>{if(e.code!=="ENOENT")throw e;});
 if(old?.equals(await readFile(src)))continue;
 console.log(file);
 changes++;
 if(!process.argv.includes("--apply"))continue;
 if(old){
  const b=join(backup,file);
  await mkdir(dirname(b),{recursive:true});
  await copyFile(dest,b);
 }
 await mkdir(dirname(dest),{recursive:true});
 const temp=dest+"."+process.pid+".tmp";
 await copyFile(src,temp);
 await rename(temp,dest);
}
if(!changes)console.log("Installed files match.");
else console.log(process.argv.includes("--apply")?"Updated. Previous files, if any, saved under "+backup:"Preview only. Use --apply to install.");
