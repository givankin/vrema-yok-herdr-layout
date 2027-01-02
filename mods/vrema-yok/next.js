// Where each project is and what comes next, from a small text file that agents or people write. Pure.
// One line per folder: "- /folder | ISO time | where we are | next step". Other lines are ignored.
export const nextFile="data/vrema-yok/next.md";

export function parseNext(text) {
  return String(text||"").split("\n").flatMap(line=>{
    const parts=line.startsWith("- /")?line.slice(2).split(" | "):[];
    const at=Date.parse(parts[1]||"");
    if(parts.length!==4||!Number.isFinite(at)||!parts[3].trim()) return [];
    return [{path:parts[0],at,where:parts[2].trim(),next:parts[3].trim()}];
  });
}

const inside=(path,root)=>path===root||path.startsWith(root.replace(/\/$/,"")+"/");

// The newest note for a folder or anything in it. A note belongs to its deepest project, so a project
// inside another one keeps its own.
export function noteFor(notes,roots,all) {
  const own=roots.filter(Boolean);
  return notes.filter(n=>own.some(r=>inside(n.path,r)&&!all.some(o=>!own.includes(o)&&o.length>r.length&&inside(n.path,o))))
    .sort((a,b)=>b.at-a.at)[0]||null;
}

// The latest commits, newest first: [{at, subject}].
export const logArgs=["log","-6","--no-show-signature","--format=%ct%x1f%s"];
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
