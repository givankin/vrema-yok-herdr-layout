// A setlist row is an area: {path, name, folders?: [{path,name}], id?}. Pure.
// path is its first folder. Older rows have only path and name, and are areas with one folder.
// id marks an area without a project of its own: path is just where its chats start, so only its name claims a space.
import { base, contains } from "./model.js";

export const rowId=p=>p.id||p.path;
export const foldersOf=p=>[p.path,...(p.folders||[]).map(f=>f.path)];
export const claims=p=>p.id?foldersOf(p).slice(1):foldersOf(p);
const same=x=>x;

// The area a local space belongs to. Its name decides, then its starting folder. Where its chats are now never matters.
// at lists the space's folder, then the main checkout when that folder is a linked worktree.
export function areaOf(space,rows,at,{real=same,home=""}={}){
  if(space.machine) return null;
  const inside=(folder,path)=>folder===home?path===home:contains(folder,path);
  const nearest=list=>{
    for(const path of at){
      const found=list.flatMap(p=>claims(p).map(real).filter(f=>inside(f,path)).map(f=>({p,f})))
        .sort((a,b)=>b.f.length-a.f.length)[0];
      if(found) return found.p;
    }
    return null;
  };
  const named=space.named?rows.filter(p=>p.name===space.name):[];
  return named.length?nearest(named)||named[0]:nearest(rows);
}

// Where a new session can start, and where it will: the pick, else the focused chat's folder, else the first one.
export function destination(area,{at=[],focus="",picked="",real=same}={}){
  const options=[...new Set(foldersOf(area).map(real))];
  const holds=path=>path&&options.some(f=>contains(f,path));
  const worktree=at[1]&&!holds(at[0])&&holds(at[1])?at[0]:null;
  if(worktree) options.unshift(worktree);
  const here=options.filter(f=>focus&&contains(f,focus)).sort((a,b)=>b.length-a.length)[0];
  return {options,path:options.includes(picked)?picked:here||options[0]};
}

// Gives an area one more folder. A row that already had it is folded in whole, so this also merges areas.
export function addFolder(rows,id,folder,real=same){
  const target=rows.find(p=>rowId(p)===id),wanted=real(folder.path);
  if(!target||claims(target).some(f=>real(f)===wanted)) return rows;
  const owner=rows.find(p=>claims(p).some(f=>real(f)===wanted));
  const whole=owner&&!owner.id&&real(owner.path)===wanted;
  const added=whole?[{path:owner.path,name:owner.name},...(owner.folders||[])]
    :[(owner?.folders||[]).find(f=>real(f.path)===wanted)||{path:folder.path,name:folder.name||base(folder.path)}];
  return rows.filter(p=>!(whole&&p===owner)).map(p=>p===target?{...p,folders:[...(p.folders||[]),...added]}
    :p===owner?without(p,x=>real(x.path)===wanted):p);
}
function without(p,gone){
  const {folders,...rest}=p,left=folders.filter(f=>!gone(f));
  return left.length?{...rest,folders:left}:rest;
}

// The reverse: the folder becomes its own area again, right below, under its old name.
export function splitFolder(rows,id,path){
  const at=rows.findIndex(p=>rowId(p)===id),folder=rows[at]?.folders?.find(f=>f.path===path);
  if(!folder) return rows;
  return [...rows.slice(0,at),without(rows[at],f=>f===folder),{path:folder.path,name:folder.name},...rows.slice(at+1)];
}

// An area with no project, such as Health. Its name must be unique, since only that claims a space.
export function blankArea(rows,path,now){
  let name="New area";
  for(let n=2;rows.some(p=>p.name===name);n++) name="New area "+n;
  return {id:"area-"+now.toString(36),path,name};
}
