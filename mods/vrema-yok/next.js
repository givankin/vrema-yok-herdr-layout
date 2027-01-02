// Where each project is and what comes next, from a small text file that agents or people write. Pure.
// One line per folder: "- /folder | ISO time | where we are | next step | 2030-01-31". The date is optional. Other lines are ignored.
// Loose ideas are in a second file, "- /folder | idea", and its "# Title" names the section.
// Each kind can be split in two files, so notes on private projects can live somewhere else.
export const nextFiles=["data/vrema-yok/next.md","data/vrema-yok/next.private.md"], maybeFiles=["data/vrema-yok/maybe.md","data/vrema-yok/maybe.private.md"];

export function parseNext(text) {
  return String(text||"").split("\n").flatMap(line=>{
    const parts=line.startsWith("- /")?line.slice(2).split(" | "):[];
    const at=Date.parse(parts[1]||"");
    if(parts.length<4||parts.length>5||!Number.isFinite(at)||!parts[3].trim()) return [];
    return [{path:parts[0],at,where:parts[2].trim(),next:parts[3].trim(),due:/^\d{4}-\d\d-\d\d$/.test((parts[4]||"").trim())?parts[4].trim():null}];
  });
}

export function parseMaybe(text) {
  const lines=String(text||"").split("\n");
  return {title:lines.find(l=>l.startsWith("# "))?.slice(2).trim()||"Maybe",ideas:lines.flatMap(line=>{
    const parts=line.startsWith("- /")?line.slice(2).split(" | "):[];
    return parts.length===2&&parts[1].trim()?[{path:parts[0],idea:parts[1].trim()}]:[];
  })};
}

const days=["Sun","Mon","Tue","Wed","Thu","Fri","Sat"],months=["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
// "Sun 31 Jan", and whether that day has passed. Calendar days in the machine's own time zone.
export function dueLabel(due,now) {
  const [y,m,d]=due.split("-").map(Number),day=new Date(y,m-1,d),n=new Date(now);
  const gap=Math.round((day-new Date(n.getFullYear(),n.getMonth(),n.getDate()))/86400000);
  const date=days[day.getDay()]+" "+d+" "+months[m-1];
  return {late:gap<0,label:gap===0?"Today":gap===1?"Tomorrow":gap<0?"Was "+date:date};
}

const inside=(path,root)=>path===root||path.startsWith(root.replace(/\/$/,"")+"/");

// The notes for a folder or anything in it, in file order. A note belongs to its deepest project, so a project
// inside another one keeps its own.
export function notesFor(notes,roots,all) {
  const own=roots.filter(Boolean);
  return notes.filter(n=>own.some(r=>inside(n.path,r)&&!all.some(o=>!own.includes(o)&&o.length>r.length&&inside(n.path,o))));
}
export const noteFor=(...args)=>notesFor(...args).sort((a,b)=>b.at-a.at)[0]||null;

// The latest commits, newest first: [{at, subject}].
export const logArgs=["log","-4","--no-show-signature","--format=%ct%x1f%s"];
export function parseLog(stdout) {
  return String(stdout||"").split("\n").flatMap(line=>{
    const [at,subject]=line.split("\x1f");
    return subject&&Number(at)?[{at:at*1000,subject}]:[];
  });
}

export function age(at,now) {
  const m=Math.max(0,Math.floor((now-at)/60000));
  return m<1?"now":m<60?m+"m":m<1440?Math.floor(m/60)+"h":Math.floor(m/1440)+"d";
}

// What an agent calls its chat, without the status sign it puts in front. A path or nothing readable gives "".
export function chatTitle(title) {
  const clean=String(title||"").replace(/^[^\p{L}\p{N}~/]+/u,"").trim();
  return /^[~/]/.test(clean)?"":clean;
}
