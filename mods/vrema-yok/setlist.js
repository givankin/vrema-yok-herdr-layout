// The setlist is Herdr's spaces, plus the ones that were closed. Pure.
// A row is {path, name, space?, machine?, cover?}: the starting folder, the name, the id of its space while or since
// it was open, the machine for a remote one, and the path its cover was drawn for when that is not path.
// Rows saved before spaces were tracked have only path and name, and wait for a space of that name.
const start=space=>space.folder||"";
const machine=x=>x.machine||null;

export const rowId=p=>p.space||p.path;
export const coverKey=p=>p.cover||p.path||p.name;
export const spaceOf=(p,spaces)=>p.space?spaces.find(s=>s.id===p.space):undefined;

function follow(p,space){
  const path=start(space);
  if(p.space===space.id&&p.name===space.name&&p.path===path&&machine(p)===machine(space)) return p;
  const {machine:_,...rest}=p,key=coverKey(p);
  return {...rest,path,name:space.name,space:space.id,...(machine(space)?{machine:space.machine}:{}),...(key!==path?{cover:key}:{})};
}

// Every open space gets exactly one row. Returns the same array when nothing changed.
export function sync(rows,spaces){
  const open=new Map(spaces.map(s=>[s.id,s])),taken=new Set();
  let result=rows.map(p=>{
    const space=!taken.has(p.space)&&open.get(p.space);
    if(!space) return p;
    taken.add(space.id);
    return follow(p,space);
  });
  for(const space of spaces){
    if(taken.has(space.id)) continue;
    taken.add(space.id);
    // A closed row of that name reopens. An unnamed space is called after a folder, so that must match too.
    const at=result.findIndex(p=>!open.has(p.space)&&p.name===space.name&&machine(p)===machine(space)&&(space.named||p.path===start(space)));
    if(at<0) result=[...result,follow({path:start(space)},space)];
    else result[at]=follow(result[at],space);
  }
  return result.length===rows.length&&result.every((p,i)=>p===rows[i])?rows:result;
}
