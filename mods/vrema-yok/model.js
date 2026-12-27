// Pure data and Git adapter. Checkout identity is the physical working tree, never the branch.
export const base = path => path.split("/").filter(Boolean).pop() || "/";
export const contains = (root,path) => root === path || path.startsWith(root+"/");
export const nearest = (projects,path) => projects.filter(p=>contains(p.path,path))
  .sort((a,b)=>b.path.length-a.path.length)[0];

const gitArgs = ["--no-optional-locks","-c","core.fsmonitor=false","-c","core.untrackedCache=false"];
const git = (exec,cwd,...args)=>exec("git",[...gitArgs,...args],{cwd, timeout:5500});
const strip = s => s.replace(/\r?\n$/,"");

// A saved project can be a symlink, such as one left behind by a rename.
export async function physical(exec,path) {
  const out = await exec("/bin/pwd",["-P"],{cwd:path,timeout:3000});
  if (out.code) throw new Error("Folder unavailable");
  return strip(out.stdout);
}

export async function identify(exec,path,projects) {
  const cwd = await physical(exec,path);
  let root;
  try { root = await git(exec,cwd,"rev-parse","--show-toplevel","--absolute-git-dir"); }
  catch { throw new Error("Git unavailable"); }
  if (!root.code) {
    const out=strip(root.stdout), cut=out.lastIndexOf("\n");
    return {path:out.slice(0,cut),git:true,gitDir:out.slice(cut+1)};
  }
  if (!/not a git repository/i.test(root.stderr)) throw new Error("Cannot inspect checkout");
  return {path:nearest(projects,cwd)?.path || cwd,git:false};
}

// The main checkout of a linked worktree, or null.
export const mainCheckout=identity=>/^(.+)\/\.git\/worktrees\/[^/]+$/.exec(identity.gitDir||"")?.[1]||null;

// A linked worktree keeps its HEAD and index outside the checkout.
export const watchRoots = data => !data?.git ? [] :
  contains(data.path,data.gitDir) ? [data.path] : [data.path,data.gitDir];

// Dependency installs, object writes and lock files never change what the Git row shows by themselves.
const noise = /\/node_modules(\/|$)|\/\.git\/(objects(\/|$)|.*\.lock$)/;
export const relevant = paths => paths.some(p=>!noise.test(p));

// Changes settle into at most one read every 3 seconds. The 30 second poll covers a lost watch.
export const refreshDue = ({now,last,dirty,busy}) => !busy && now-last >= (dirty ? 3000 : 30000);

export function parseStatus(output) {
  const rows = output.split("\0"), files=[];
  for (let i=0;i<rows.length;i++) {
    if (!rows[i]) continue;
    const code=rows[i].slice(0,2), path=rows[i].slice(3);
    files.push({code,path});
    if (/[RC]/.test(code)) i++; // porcelain v1 -z lists destination before source
  }
  return files;
}

export async function inspect(exec,identity) {
  if (!identity.git) return {...identity,files:[]};
  const g=(...args)=>git(exec,identity.path,...args);
  const [status,branch,log] = await Promise.all([
    g("status","--porcelain=v1","-z","--untracked-files=normal","--ignore-submodules=dirty"),
    g("symbolic-ref","--quiet","--short","HEAD"),
    g("log","-1","--format=%H%x00%s","--no-show-signature")
  ]);
  if (status.code) throw new Error("Git status unavailable");
  if (log.code && (branch.code || !/does not have any commits/i.test(log.stderr))) throw new Error("Cannot read HEAD");
  const [head,subject]=strip(log.stdout).split("\0");
  return {...identity,head,subject,branch:branch.code ? "detached" : strip(branch.stdout),files:parseStatus(status.stdout)};
}
