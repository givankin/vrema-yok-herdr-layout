import test from "node:test";
import assert from "node:assert/strict";
import {execFile} from "node:child_process";
import {promisify} from "node:util";
import {mkdtemp, mkdir, writeFile, rm, symlink, readFile} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {parseStatus, physical, identify, inspect, watchRoots, relevant, refreshDue} from "./mods/vrema-yok/model.js";
import {parseClaude,parseCodex,parseAgy,parseGrok,resetTime,usageDue,current,near,describe} from "./mods/vrema-yok/usage.js";
import {nextFiles,parseNext,noteFor,notesFor,parseMaybe,dueLabel,parseLog,chatTitle,age} from "./mods/vrema-yok/next.js";
import {parseTrack,trackDue,readArgs,toggleArgs} from "./mods/vrema-yok/spotify.js";

async function exec(cmd,args,options){
  try{return {code:0,...await promisify(execFile)(cmd,args,options)};}
  catch(e){if(typeof e.code!=="number") throw e; return e;}
}
test("layout, mod and every local asset are present",async()=>{
  const layout=JSON.parse(await readFile(new URL("./layouts/vrema-yok.json",import.meta.url)));
  const mod=JSON.parse(await readFile(new URL("./mods/vrema-yok/mod.json",import.meta.url)));
  assert.equal(mod.place,"none");
  const ids=new Set();
  function walk(n){assert(!ids.has(n.id));ids.add(n.id);n.children?.forEach(walk);}
  walk(layout);
  for(const id of ["deck","sidebar","main","panel","panel-body","files","changes"]) assert(ids.has(id));
  for(const path of [layout.preview,"mods/vrema-yok/reel.svg","mods/vrema-yok/main.js"])await readFile(new URL(path,import.meta.url));
});
test("status handles renamed and multiline filenames",()=>{
  assert.deepEqual(parseStatus("R  new name\0old name\0?? line\nbreak\0"),[{code:"R ",path:"new name"},{code:"??",path:"line\nbreak"}]);
});
test("real Git, aliased checkout, subfolder, detached worktree, plain project and initial commit",async t=>{
  const root=await mkdtemp(join(tmpdir(),"vrema-"));
  t.after(()=>rm(root,{force:true,recursive:true}));
  const repo=join(root,"album"), plain=join(root,"game"), alias=join(root,"alias"), work=join(root,"mix");
  await mkdir(repo);await mkdir(plain);await mkdir(join(plain,"js"));await symlink(repo,alias);
  const g=async (...args)=>promisify(execFile)("git",args,{cwd:repo});
  await g("init","-b","main");
  const id=path=>identify(exec,path,[]);
  const a=await id(repo);assert.equal((await id(alias)).path,a.path);
  assert.equal(await physical(exec,alias),a.path);await assert.rejects(physical(exec,join(root,"gone")));
  assert.equal((await inspect(exec,a)).head,"");
  await writeFile(join(repo,"track 1"),"one");await g("add",".");
  await g("-c","user.name=Tester","-c","user.email=test@example.invalid","-c","commit.gpgsign=false","commit","-m","Take one");
  await g("worktree","add","--detach",work);
  const b=await id(work);assert.notEqual(a.path,b.path);assert.equal((await inspect(exec,b)).branch,"detached");
  assert.deepEqual(watchRoots(a),[a.path]);
  assert.deepEqual(watchRoots(b),[b.path,join(a.path,".git","worktrees","mix")]);
  await writeFile(join(repo,"track 1"),"two");
  const data=await inspect(exec,a);assert.equal(data.files.length,1);assert.equal(data.subject,"Take one");
  const p=await id(plain);assert(!p.git);assert.deepEqual(watchRoots(p),[]);
  assert.deepEqual(await identify(exec,join(plain,"js"),[p]),p);
});
test("all three animated scenes and project artwork are bundled",async()=>{
 const assets=["reel","orbit","pause","play","bars","wide","shrink","shade","fade","type","twinkle","spare","blocked","done","idle","help"];
 for(let i=0;i<3;i++){
   for(const a of ["tape","near","far"])assets.push(a+i);
   const img=await readFile(new URL("./mods/vrema-yok/sky"+i+".png",import.meta.url));
   assert.equal(img.readUInt32BE(16),2700);
 }
 for(const svg of assets)assert((await readFile(new URL("./mods/vrema-yok/"+svg+".svg",import.meta.url),"utf8")).startsWith("<svg"));
});

import {newSession,grokCommand,reorder,rename,urgent,attention,badge,following,nextSession,stops,isShared} from "./mods/vrema-yok/route.js";
test("drag up, down, or outside without mutating saved rows",()=>{
 const rows=["a","b","c"].map(path=>({path}));
 assert.deepEqual(reorder(rows,"c","a"),[rows[2],rows[0],rows[1]]);
 assert.deepEqual(reorder(rows,"a","c"),[rows[1],rows[2],rows[0]]);
 assert.equal(reorder(rows,"a","missing"),rows);
 assert.equal(rows[0].path,"a");
});
const state=()=>({active:{id:"s"},cwd:"/project path/src",focus:{pane:"p"}});
const programs=async()=>["claude","codex","agy","grok"].map(id=>({installed:true,run:[id]}));
for(const target of ["shell","claude","codex","agy","grok"])test(target+" opens a fresh tab without injecting any text",async()=>{
 const calls=[];
 await newSession(target,"/project path",state,programs,(...args)=>calls.push(args));
 assert.deepEqual(calls,[["tab.new",{space:"s",folder:"/project path",focus:true,...(target==="shell"?{}:{argv:[target]})}]]);
});
test("missing agents, remote machines and focus changes cancel launch",async()=>{
 let count=0,i=0;
 for(const [session,known] of [[state,async()=>[]],[()=>({...state(),active:{machine:"other"}}),programs],[()=>i++?{...state(),cwd:"elsewhere"}:state(),programs]])
 await assert.rejects(newSession("codex","/p",session,known,()=>count++));
 assert.equal(count,0);
});
test("Grok launches when Herdr reports it missing but the binary is present",async()=>{
 const calls=[], cached=async()=>[{installed:false,run:["grok"]}];
 await newSession("grok","/project path",state,cached,(...args)=>calls.push(args),async()=>["grok"]);
 assert.deepEqual(calls,[["tab.new",{space:"s",folder:"/project path",focus:true,argv:["grok"]}]]);
 await assert.rejects(newSession("grok","/p",state,cached,()=>calls.push("no"),async()=>null));
 assert.equal(calls.length,1);
});
test("grokCommand finds PATH grok, then ~/.local/bin/grok",async()=>{
 const help=async cmd=>({code:cmd==="grok"||cmd==="/home/u/.local/bin/grok"?0:1});
 assert.deepEqual(await grokCommand(help,"/home/u"),["grok"]);
 assert.deepEqual(await grokCommand(async cmd=>{if(cmd==="grok")throw new Error("missing");return help(cmd);},"/home/u"),["/home/u/.local/bin/grok"]);
 assert.equal(await grokCommand(async()=>{throw new Error("missing");},"/home/u"),null);
});
test("urgency ranks blocked, done, working, idle and then the longest wait",()=>{
 const a=(id,status,since)=>({id,status,since});
 const list=[a(1,"idle",1),a(2,"working",1),a(3,"blocked",null),a(4,"blocked",9),a(5,"blocked",5),a(6,"done",1)];
 const saved=[...list];
 assert.equal(urgent(list),"blocked");
 assert.equal(urgent([undefined,list[1],list[5]]),"done");
 assert.equal(urgent([undefined]),null);
 assert.deepEqual(attention(list).rows.map(x=>x.id),[5,4,3]);
 assert.deepEqual(attention([]),{status:null,rows:[]});
 assert.equal(badge([{status:"blocked"},{status:"done"},{status:"blocked"}]),"2");
 assert.equal(badge([{status:"working"}]),null);assert.equal(badge([]),null);
 assert.deepEqual(list,saved);
});
test("project clicks start at the most urgent agent, then cycle",()=>{
 const e=(pane,status,active=false)=>({pane,active,agent:status&&{status,since:pane}});
 const from=active=>nextSession([e(1,null,active===1),e(2,"working",active===2),e(3,"blocked",active===3),e(4,"idle",active===4)]).pane;
 assert.deepEqual([0,1,3,2,4].map(from),[3,3,2,4,3]);
 assert.equal(nextSession([e(1,null,true),e(2,null)]).pane,2);
 assert.equal(nextSession([]),undefined);
 assert.deepEqual([stops([e(1,"idle"),e(2,null)]),stops([e(1,null),e(2,null)]),stops([])].map(r=>r.length),[1,2,0]);
 assert.equal(following([1],x=>x===1),1);
});
test("a checkout is shared when working and blocked agents overlap",()=>{
 const rows=(...s)=>s.map(status=>({path:"/a",agent:status&&{status}}));
 assert(!isShared([{path:"/a",agent:{status:"working"}},{path:"/b",agent:{status:"working"}}]));
 assert(isShared(rows("working","blocked")));
 assert(!isShared(rows("working","idle","done",null)));
});
test("file changes trigger throttled reads and ignore dependency and lock noise",()=>{
 for(const path of ["/p","/p/a.js","/p/.git/index","/p/.git/logs/HEAD","/p/yarn.lock","/p/.git/worktrees/x/HEAD"])assert(relevant([path]),path);
 assert(!relevant(["/p/node_modules","/p/node_modules/a/b.js","/p/.git/objects/ab/cd","/p/.git/index.lock","/p/.git/worktrees/x/index.lock"]));
 assert(relevant(["/p/node_modules/a","/p/a.js"]));
 const due=(ago,dirty,busy=false)=>refreshDue({now:50000,last:50000-ago,dirty,busy});
 assert.deepEqual([due(2999,true),due(3000,true),due(3000,false),due(30000,false),due(30000,true,true)],[false,true,false,true,false]);
});

import {sleeve,sleeveFile,motif} from "./mods/vrema-yok/cover.js";
test("added folders get a stable cover with a safe file name",()=>{
 assert.equal(sleeve("/p/camera"),sleeve("/p/camera"));
 assert.deepEqual(["/p/camera","/p/webcam-wall","/p/website","/p/photo-board","/p/My Synth","/p/cli-tools","/p/brain"].map(motif),["aperture","aperture","globe","wall","levels","prompt","brain"]);
 assert.notEqual(sleeveFile("/a/app"),sleeveFile("/b/app"));
 const seen=new Set();
 for(const path of ["/","/p/Ünïcode ☃","/p/日本","/p/a\"<b>&/../x",...Array.from({length:300},(_,i)=>"/p/x"+i)]){
  assert.match(sleeveFile(path),/^data\/vrema-yok\/[a-z0-9-]+\.svg$/);
  const svg=sleeve(path);
  assert(svg.startsWith("<svg")&&svg.endsWith("</svg>"));
  assert(!/undefined|NaN/.test(svg));
  seen.add(motif(path));
 }
 assert.equal(seen.size,6);
});

test("text stays readable on every sidebar surface and scene",async()=>{
 const {colors:c}=JSON.parse(await readFile(new URL("./layouts/vrema-yok.json",import.meta.url)));
 const stage=await readFile(new URL("./mods/vrema-yok/stage.js",import.meta.url),"utf8");
 const scenes=[...stage.matchAll(/accent:"(#\w+)",light:"#\w+",tint:"(#\w+)"/g)];
 assert.equal(scenes.length,3);
 const light=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4)
  .reduce((sum,v,i)=>sum+v*[.2126,.7152,.0722][i],0);
 const ratio=(a,b)=>{const [x,y]=[light(a),light(b)].sort((m,n)=>n-m);return (x+.05)/(y+.05);};
 const check=(name,bg,min)=>assert(ratio(c[name]||name,c[bg]||bg)>=min,name+" on "+bg+" "+ratio(c[name]||name,c[bg]||bg).toFixed(1));
 for(const name of ["foreground","muted","dim","working","done","blocked","idle"])check(name,"chrome",7);
 for(const name of ["foreground","muted"])for(const bg of ["selected","surface","raised"])check(name,bg,7);
 for(const [,accent,tint] of scenes){
  check(accent,"chrome",7);check(accent,tint,4.5);
  for(const name of ["foreground","muted"])check(name,tint,7);
  for(const name of ["working","done","blocked","idle"])check(name,tint,4.5);
 }
});

test("rename changes one name, tidies spaces and falls back to the folder",()=>{
 const rows=[{path:"/a",name:"a"},{path:"/b",name:"B side",extra:1}];
 assert.deepEqual(rename(rows,"/b","  Vremå \n Yok ","b"),[rows[0],{path:"/b",name:"Vremå Yok",extra:1}]);
 assert.equal(rename(rows,"/b","   ","b")[1].name,"b");
 assert.equal(rename(rows,"/b","B side","b"),rows);
 assert.equal(rename(rows,"/gone","x","gone"),rows);
 assert.equal(rows[1].name,"B side");
});

test("usage reports are parsed, and unknown shapes give nothing",()=>{
  const now=new Date(2030,11,30,12).getTime();
  const claude=parseClaude(JSON.stringify({result:"Intro\n\nCurrent session: 12% used · 1h of 5h · resets Dec 30 at 3:05pm (Etc/UTC)\nCurrent week (all models): 81% used · resets Jan 2 at 12am (Etc/UTC)\nCurrent week (Example): 4% used\n\n  63%  Something else"}),now);
  assert.deepEqual(claude,{short:{used:12,reset:new Date(2030,11,30,15,5).getTime()},week:{used:81,reset:new Date(2031,0,2).getTime()},
    more:[{name:"Example week",used:4,reset:null}]});
  assert.equal(resetTime("resets soon",now),null);
  assert.equal(parseClaude(JSON.stringify({result:"You are using an API key"}),now),null);

  const codex=limits=>parseCodex('{"id":1,"result":{}}\nnot json\n'+JSON.stringify({id:2,result:{rateLimits:limits}}));
  assert.deepEqual(codex({primary:{usedPercent:7.4,windowDurationMins:300,resetsAt:2000},secondary:{usedPercent:62,windowDurationMins:10080,resetsAt:null}}),
    {short:{used:7,reset:2000000},week:{used:62,reset:null},more:[]});
  assert.equal(codex({primary:{usedPercent:9,windowDurationMins:10080,resetsAt:1},secondary:null}).short,null);
  assert.equal(codex({primary:null,secondary:null}),null);

  const bucket=(id,window,remaining_fraction,reset_time)=>({id,window,remaining_fraction,reset_time});
  const agy=parseAgy(JSON.stringify({command:{data:{groups:[
    {name:"Other",buckets:[bucket("x-5h","5h",.5)]},
    {name:"Gemini Models",buckets:[bucket("gemini-weekly","weekly",.953,"2030-01-02T00:00:00Z"),bucket("gemini-5h","5h",1)]}]}}}));
  assert.deepEqual(agy,{short:{used:0,reset:null},week:{used:5,reset:Date.UTC(2030,0,2)},more:[{name:"Other 5h",used:50,reset:null}]});
  for(const parse of [parseClaude,parseCodex,parseAgy])for(const bad of ["","oops","null","{}"])assert.equal(parse(bad,now),null);
});

test("Grok reports only a weekly limit",()=>{
  const report={status:"ok",period:"weekly",usedPercent:41.6,resetsAt:"2030-01-02T03:04:05Z"};
  assert.deepEqual(parseGrok(JSON.stringify(report)),{short:null,week:{used:42,reset:Date.UTC(2030,0,2,3,4,5)},more:[]});
  for(const bad of [{...report,period:"monthly"},{...report,status:"error"},{...report,usedPercent:null}]) assert.equal(parseGrok(JSON.stringify(bad)),null);
  assert.equal(parseGrok("not json"),null);
});

test("usage is reread slowly and never shown past its reset",()=>{
  assert.equal(usageDue({now:300000,last:0,busy:false}),true);
  assert.equal(usageDue({now:299999,last:0,busy:false}),false);
  assert.equal(usageDue({now:900000,last:0,busy:true}),false);
  const entry={short:{used:90,reset:1000},week:{used:40,reset:null},more:[],at:0};
  assert.equal(current(entry,999).short.used,90);
  assert.equal(current(entry,1000).short,null);
  assert.equal(current({...entry,week:null},1000),null);
  assert.equal(current(entry,1800001),null);
  assert.equal(near({used:80}),true);
  assert.equal(near({used:79}),false);
  assert.equal(describe("Codex",current(entry,1000),1000),"Codex\nWeek: 40% used");
});

test("Spotify track is parsed, and nothing playing gives nothing",()=>{
  const s="\x1f";
  assert.deepEqual(parseTrack("playing"+s+"Song | One"+s+"Band\n"),{playing:true,title:"Song | One",artist:"Band"});
  assert.deepEqual(parseTrack("paused"+s+"Episode"+s+"\n"),{playing:false,title:"Episode",artist:""});
  for(const bad of ["","\n",undefined,"stopped"+s+"a"+s+"b","playing"+s+s+"b","oops"])assert.equal(parseTrack(bad),null);
  for(const args of [readArgs,toggleArgs])assert(args[1].startsWith("/usr/bin/pgrep -xq Spotify || exit 0;"));
  assert.deepEqual([trackDue({now:5000,last:0}),trackDue({now:4999,last:0}),trackDue({now:9000,last:0,busy:true})],[true,false,false]);
});

import {sync,rowId,coverKey,spaceOf} from "./mods/vrema-yok/setlist.js";
const space=(id,name,folder,extra={})=>({id,name,named:true,folder,machine:null,...extra});
test("old rows adopt the space of their name, and every other space gets a row",()=>{
  const rows=[{path:"/r",name:"Research"},{path:"/b",name:"brain"},{path:"/old",name:"Dandy",extra:1}],before=JSON.stringify(rows);
  const spaces=[space("s1","Research","/r"),space("s2","Research","/r"),space("s3","Dandy","/d"),space("s4","box","/x",{machine:"vps"})];
  const next=sync(rows,spaces);
  assert.deepEqual(next,[{path:"/r",name:"Research",space:"s1"},{path:"/b",name:"brain"},{path:"/d",name:"Dandy",extra:1,space:"s3",cover:"/old"},
    {path:"/r",name:"Research",space:"s2"},{path:"/x",name:"box",space:"s4",machine:"vps"}]);
  assert.equal(sync(next,spaces),next);
  assert.equal(new Set(next.map(rowId)).size,next.length);
  assert.equal(coverKey(next[2]),"/old");assert.equal(coverKey(next[0]),"/r");
  assert.equal(JSON.stringify(rows),before);
});
test("closed spaces keep their row, and reopening reuses it",()=>{
  const open=sync([],[space("s1","A","/a"),space("s2","B","/b")]);
  assert.equal(sync(open,[]),open);
  assert.equal(spaceOf(open[0],[]),undefined);
  assert.equal(sync(open,[space("s2","B","/b")]),open);
  assert.deepEqual(sync(open,[space("s2","B","/b"),space("s9","A","/a")]).map(rowId),["s9","s2"]);
  assert.deepEqual(sync(open,[space("s1","Renamed","/a")]).map(p=>p.name),["Renamed","B"]);
  assert.deepEqual(sync(open,[space("s8","A","/z",{machine:"vps"})]).map(rowId),["s1","s2","s8"]);
  const unnamed=folder=>sync([{path:"/p/a",name:"a"}],[space("s7","a",folder,{named:false})]).length;
  assert.deepEqual([unnamed("/p/a"),unnamed("/q/a")],[1,2]);
});
test("rows of the same folder move and rename separately",()=>{
  const rows=sync([],[space("s1","R","/r"),space("s2","R","/r")]);
  assert.deepEqual(reorder(rows,"s2","s1").map(rowId),["s2","s1"]);
  assert.deepEqual(rename(rows,"s2","Two","r").map(p=>p.name),["R","Two"]);
});

test("next notes: only well-formed lines, newest per project, nested projects keep their own",()=>{
  const at="2030-01-02T10:00:00.000Z",old="2030-01-01T10:00:00.000Z";
  const notes=parseNext(["# Title","- /a | "+old+" | made it | test it","- /a/sub | "+at+" | deeper | go on","- /ab | "+at+" | other | wait",
    "- /a | nope | x | y","- /a | "+at+" | only three","- relative | "+at+" | x | y"].join("\n"));
  assert.equal(notes.length,3);assert.deepEqual(parseNext(null),[]);
  assert.equal(noteFor(notes,["/a"],["/a"]).where,"deeper");
  assert.equal(noteFor(notes,["/a"],["/a","/a/sub"]).where,"made it");
  assert.equal(noteFor(notes,["/link","/ab"],["/a","/ab"]).where,"other");
  assert.equal(noteFor(notes,["/none"],["/none"]),null);
});
test("next panel: optional date and loose ideas",()=>{
  const at="2030-01-02T10:00:00.000Z";
  assert.deepEqual(parseNext(`- /a | ${at} | x | y | 2030-01-31\n- /b | ${at} | x | y | soon\n- /c | ${at} | x | y`).map(n=>n.due),["2030-01-31",null,null]);
  const now=new Date(2030,0,30,23,30).getTime(),label=d=>dueLabel(d,now).label;
  assert.deepEqual(["2030-01-30","2030-01-31","2030-02-03","2030-01-29"].map(label),["Today","Tomorrow","Sun 3 Feb","Was Tue 29 Jan"]);
  assert(dueLabel("2030-01-29",now).late&&!dueLabel("2030-01-30",now).late);
  const {title,ideas}=parseMaybe("# Не сделать ли\n- /a | one\n- /b | two\n- /a/sub | three\n- /a | bad | line");
  assert.equal(title,"Не сделать ли");assert.deepEqual(notesFor(ideas,["/a"],["/a","/b"]).map(x=>x.idea),["one","three"]);
  assert.deepEqual(parseMaybe(null),{title:"Maybe",ideas:[]});
  assert.equal(nextFiles.length,2);assert.equal(parseMaybe("# One\n- /a | x\n\n# Two\n- /b | y").title,"One");
});
test("next panel: latest commits and ages",()=>{
  assert.deepEqual(parseLog("20\x1fSecond: a|b\n10\x1fFirst\n\nnoise"),[{at:20000,subject:"Second: a|b"},{at:10000,subject:"First"}]);
  assert.deepEqual(parseLog(undefined),[]);
  assert.deepEqual(["✳ Inbox sorting","Плёнка","~/code","",undefined].map(chatTitle),["Inbox sorting","Плёнка","","",""]);
  assert.deepEqual([0,59,60,1439,1440*3].map(m=>age(0,m*60000)),["now","59m","1h","23h","3d"]);
});
