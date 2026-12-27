import { rowId } from "./areas.js";
export function reorder(rows,from,to){
  const a=rows.findIndex(p=>rowId(p)===from), b=rows.findIndex(p=>rowId(p)===to);
  if(a<0||b<0||a===b)return rows;
  const result=rows.slice();
  result.splice(b,0,result.splice(a,1)[0]);
  return result;
}

// A blank name goes back to the fallback, usually the folder name.
export function rename(rows,id,name,fallback){
  const clean=name.replace(/\s+/g," ").trim().slice(0,80)||fallback;
  return rows.some(p=>rowId(p)===id&&p.name!==clean)?rows.map(p=>rowId(p)===id?{...p,name:clean}:p):rows;
}

// Same urgency order as Herdr. Within a status, whoever has waited longest comes first.
const urgency=["blocked","done","working","idle"];
const rank=a=>{const n=urgency.indexOf(a?.status);return n<0?urgency.length:n;};
const since=a=>a?.since??Number.MAX_SAFE_INTEGER;
const byUrgency=(a,b)=>rank(a)-rank(b)||since(a)-since(b);

export const urgent=agents=>agents.filter(Boolean).sort(byUrgency)[0]?.status||null;

// The agents the header headline counts and jumps through.
export function attention(agents){
  const status=urgent(agents);
  return {status,rows:agents.filter(a=>a.status===status).sort(byUrgency)};
}

// The Dock badge: how many agents wait for an answer, or null for no badge.
export const badge=agents=>String(agents.filter(a=>a.status==="blocked").length||"")||null;

// From outside, take the first row. From one of the rows, step to the next and wrap.
export const following=(rows,current)=>rows[(rows.findIndex(current)+1)%rows.length];

// What clicks on a project cycle through: its agents, or its shells when it has none. Entries carry {agent, active}.
export function stops(entries){
  const withAgent=entries.filter(e=>e.agent).sort((a,b)=>byUrgency(a.agent,b.agent));
  return withAgent.length?withAgent:entries;
}
export const nextSession=entries=>following(stops(entries),e=>e.active);

// Two busy agents in one checkout can trip over each other. An area may span several, so compare by checkout.
export const isShared=entries=>{
  const busy=entries.filter(e=>["working","blocked"].includes(e.agent?.status)).map(e=>e.path);
  return new Set(busy).size<busy.length;
};

const named=p=>p.run?.[0]?.split("/").pop();

// Herdr caches installed:false even when grok is on disk. Probe the binary itself.
export async function grokCommand(exec,homeDir){
  for(const cmd of ["grok",homeDir+"/.local/bin/grok"]){
    try{if((await exec(cmd,["--help"],{timeout:4000})).code===0)return [cmd];}
    catch{}
  }
  return null;
}

export async function newSession(target,path,session,knownAgents,run,available){
  const first=session(),space=first.active;
  if(!space||space.machine||!path||!first.cwd)throw new Error("Select a local area");
  const args={space:space.id,folder:path,focus:true};
  if(target!=="shell"){
    if(!["claude","codex","agy","grok"].includes(target))throw new Error("Unknown agent");
    const programs=await knownAgents();
    const found=programs.find(p=>p.installed&&!p.shell&&named(p)===target);
    if(found)args.argv=[...found.run];
    else if(target==="grok"){
      const argv=available?await available():null;
      if(!argv?.length)throw new Error("grok unavailable in Herdr");
      args.argv=[...argv];
    } else throw new Error(target+" unavailable in Herdr");
  }
  const now=session();
  if(now.active?.id!==space.id||now.active?.machine||first.focus?.pane!==now.focus?.pane||first.cwd!==now.cwd)
    throw new Error("Project changed · try again");
  run("tab.new",args);
}
