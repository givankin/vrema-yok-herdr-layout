// Pure parsing of each CLI's own usage report. A shape it does not recognise gives null, never a guess.
// A reading is {short,week,more}: the 5-hour and weekly limits, then narrower limits for the tooltip.
// A limit is {used,reset}: percent used, and the reset time in ms or null.
const everyMs=300000, staleMs=1800000;

// Codex answers over stdio and quits when its input closes, so the input stays open while it asks the server.
const ask=['{"id":1,"method":"initialize","params":{"clientInfo":{"name":"vrema-yok","version":"1"}}}',
  '{"method":"initialized"}','{"id":2,"method":"account/rateLimits/read"}'];
export const sources=[
  {id:"claude",name:"Claude",command:"claude",args:["-p","/usage","--output-format","json","--no-session-persistence","--safe-mode"],parse:parseClaude},
  {id:"codex",name:"Codex",command:"/bin/sh",args:["-c",`{ printf '%s\\n' "$@"; sleep 8; } | codex app-server 2>/dev/null`,"sh",...ask],parse:parseCodex},
  {id:"agy",name:"agy",command:"agy",args:["usage","--json"],parse:parseAgy},
  {id:"grok",name:"Grok",command:"grok",args:["usage","--json"],parse:parseGrok}];

const json=s=>{try{return JSON.parse(s);}catch{return null;}};
const limit=(used,reset)=>typeof used==="number"&&Number.isFinite(used)
  ?{used:Math.min(100,Math.max(0,Math.round(used))),reset:Number.isFinite(reset)?reset:null}:null;
const reading=(short,week,more=[])=>short||week?{short,week,more}:null;

const months=["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
// "Dec 24 at 10:40pm", in the machine's own time zone and without a year.
export function resetTime(s,now){
  const m=/\b([A-Z][a-z]{2}) (\d{1,2}) at (\d{1,2})(?::(\d{2}))?(am|pm)/.exec(s||"");
  if(!m||!months.includes(m[1]))return null;
  const at=year=>new Date(year,months.indexOf(m[1]),+m[2],+m[3]%12+(m[5]==="pm"?12:0),+(m[4]||0)).getTime();
  const year=new Date(now).getFullYear(),time=at(year);
  return now-time>180*86400000?at(year+1):time;
}

export function parseClaude(stdout,now){
  const report=json(stdout)?.result;
  if(typeof report!=="string")return null;
  let short=null,week=null;
  const more=[];
  for(const line of report.split("\n")){
    const m=/^Current (session|week)(?: \(([^)]+)\))?: (\d+(?:\.\d+)?)% used(.*)$/.exec(line);
    if(!m)continue;
    const value=limit(+m[3],resetTime(m[4],now));
    if(m[1]==="session")short=value;
    else if(!m[2]||m[2]==="all models")week=value;
    else more.push({name:m[2]+" week",...value});
  }
  return reading(short,week,more);
}

export function parseCodex(stdout){
  const limits=stdout.split("\n").map(json).find(m=>m?.id===2)?.result?.rateLimits;
  const find=minutes=>{
    const w=[limits?.primary,limits?.secondary].find(w=>w?.windowDurationMins===minutes);
    return w?limit(w.usedPercent,w.resetsAt?w.resetsAt*1000:null):null;
  };
  return reading(find(300),find(10080));
}

// agy reports what is left, per model group. Its own Gemini models lead, the other group goes in the tooltip.
export function parseAgy(stdout){
  const groups=json(stdout)?.command?.data?.groups;
  if(!Array.isArray(groups))return null;
  const find=(group,window)=>{
    const b=group?.buckets?.find(b=>b.window===window);
    return typeof b?.remaining_fraction==="number"?limit(100-b.remaining_fraction*100,Date.parse(b.reset_time||"")):null;
  };
  const own=groups.find(g=>g.buckets?.some(b=>String(b.id).startsWith("gemini")));
  return reading(find(own,"5h"),find(own,"weekly"),groups.filter(g=>g!==own).flatMap(g=>
    [["5h","5h"],["weekly","week"]].map(([window,label])=>({name:g.name+" "+label,...find(g,window)})).filter(x=>"used" in x)));
}

// Grok has one plan limit and names its period.
export function parseGrok(stdout){
  const r=json(stdout);
  return r?.status==="ok"&&r.period==="weekly"?reading(null,limit(r.usedPercent,Date.parse(r.resetsAt||""))):null;
}

export const usageDue=({now,last,busy})=>!busy&&now-last>=everyMs;

// Drops what can no longer be true: limits that have reset since, and readings that kept failing to refresh.
export function current(entry,now){
  if(!entry||now-entry.at>staleMs)return null;
  const live=x=>x&&!(x.reset!==null&&x.reset<=now)?x:null;
  return reading(live(entry.short),live(entry.week),entry.more.filter(live));
}

export const near=x=>!!x&&x.used>=80;

export function resetLabel(reset,now){
  if(reset===null)return "";
  const d=new Date(reset),soon=reset-now<86400000;
  const time=String(d.getHours()).padStart(2,"0")+":"+String(d.getMinutes()).padStart(2,"0");
  return ", resets "+(soon?"":months[d.getMonth()]+" "+d.getDate()+" ")+time;
}

export function describe(name,r,now){
  const line=(label,x)=>x?[label+" "+x.used+"% used"+resetLabel(x.reset,now)]:[];
  return [name,...line("5 hours:",r.short),...line("Week:",r.week),...r.more.flatMap(x=>line(x.name+":",x))].join("\n");
}
