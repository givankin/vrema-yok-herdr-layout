import {reorder,rename,newSession,grokCommand,urgent,badge,nextSession,stops,isShared} from "./route.js";
import {asset,colors,tape,panorama,animate} from "./stage.js";
import { View, div, svg, image } from "gpui-kit";
import { h_flex, v_flex, ScrollHandle, InputState, Input } from "gpui-base";
import { checking, home, knownAgents, exec, agents, spaces, panes, focused, theme as herdrTheme, window, run, settings, shared, setShared, props, pickFolder, openOverlay, watchFolder, appHome, readTextFile, writeTextFile, setBadge } from "herdr";
import { sleeve, sleeveFile } from "./cover.js";
import { rowId, foldersOf, claims, areaOf, destination, addFolder, splitFolder, blankArea } from "./areas.js";
import { base, physical, identify, inspect, mainCheckout, watchRoots, relevant, refreshDue } from "./model.js";
import { sources, usageDue, current, near, describe } from "./usage.js";
import { shell, readArgs, toggleArgs, parseTrack, trackDue } from "./spotify.js";

const theme=()=>/** @type {Record<string, `#${string}`>} */({...herdrTheme(),accent:colors().accent,light:colors().light,tint:colors().tint,accent_foreground:"#100e18"});
const row=()=>h_flex().items_center().min_w(0);
const col=()=>v_flex().min_w(0);
const text=(s,c,size=13)=>div().min_w(0).truncate().text_size(size).text_color(c).child(String(s));
const mono=(s,c,size=11)=>text(s,c,size).font_family("Menlo");
const icon=(key,size=15)=>svg("mods/workspace-chrome/"+key+".svg").size(size).flex_none();
const hit=(el,id,tip,fn)=>el.id(id).cursor_pointer().tooltip(tip).hover(s=>s.bg(theme().hover)).on_click(fn);
const glyph=(key,id,tip,fn)=>hit(row().size(25).flex_none().justify_center().rounded(5).text_color(theme().muted).child(icon(key)),id,tip,fn);
const key="dubplate.setlist.v1";
const list=()=>{const saved=shared(key);return Array.isArray(saved)?saved:[];};
const index=n=>String(n+1).padStart(2,"0");
// The legend explains these once. "vrema.yok.legend" remembers that it was dismissed.
const legendKey="vrema.yok.legend";
// Spotify track on the cassette label. On unless this is false.
const spotifyKey="vrema.yok.spotify";
const spotifyOn=()=>shared(spotifyKey)!==false;
const statusIcon=(status,size=14)=>svg(asset(status==="working"?"reel":status)).size(size).flex_none()
  .text_color(theme()[status]||theme().dim)
  .when(status==="working"&&animate(),el=>el.spin(1800));
const spaceMenu=id=>openOverlay({mod:"menu",kind:"popup",width:200,height:260,props:{tab:"space",target:{id}}});
const meaning={blocked:"Blocked, needs your input",done:"Done, not looked at yet",working:"Working",idle:"Idle, waiting for a prompt"};
// Area folder to the folder it really is, filled on each full check. The saved path never changes.
const reals=new Map();
const real=path=>reals.get(path)||path;
const known=()=>list().flatMap(foldersOf).map(path=>({path:real(path)}));
const nameFor=path=>list().find(p=>!p.id&&real(p.path)===path)?.name || (path===home()?"Home":base(path));

// No terminal contents are read. Use only pane addresses and explicit working directories.
function session() {
  const all=spaces(), active=all.find(s=>s.active), focus=focused(), live=agents();
  const tabs=new Map(all.flatMap(s=>s.tabs.map(tab=>[tab.id,s])));
  const entries=panes().filter(p=>p.terminal && tabs.has(p.tab)).map(p=>{
    const s=tabs.get(p.tab);
    const tab=s.tabs.find(x=>x.id===p.tab);
    return {pane:p.pane,space:s.id,machine:s.machine,cwd:p.cwd||s.folder||"",tab:tab?.named?tab.name:null,
      title:p.name||p.program?.name||"Shell",active:focus?.pane===p.pane,agent:live.find(a=>a.address===p.terminal)};
  });
  return {all,active,focus,live,entries,cwd:active?.machine ? "" : focus?.cwd||active?.folder||""};
}

export default class VremaYok extends View {
  init(_props,cx) {
    this.stage=props()?.part==="stage";
    if(this.stage) return;

    this.scroll=ScrollHandle.new();
    this.roots=new Map();
    this.places=new Map(); // Space folder to [real folder, main checkout of a worktree].
    this.flash=0;this.token=0;this.last=0;
    this.watches=new Map();
    this.sleeves=new Map();
    this.width=340;
    this.usage=new Map();this.usageLast=0;
    this.track=null;this.trackLast=0;this.trackSeq=0;
    if(checking()) return;
    cx.timer.every(1000,cx=>{
      this.dock(badge(agents())); // Not on render: a window in the background rarely renders.
      const w=window();
      if(w?.visible && w?.active && refreshDue({now:Date.now(),last:this.last,dirty:this.dirty,busy:this.busy})) this.refresh(cx,true);
      if(w?.visible && w?.active) this.readUsage(cx);
      if(w?.visible && w?.platform==="macos") this.readTrack(cx);
    });
  }

  dock(value) {
    if(this.badge===value) return;
    this.badge=value;
    setBadge(value);
  }

  // Leaving the layout takes the badge along.
  async close() {
    if(!this.stage) this.dock(null);
  }

  toast(cx,value) {
    this.message=value;
    cx.notify();
    const seq=this.flash=(this.flash||0)+1;
    cx.timer.after(3200,cx=>{ if(seq===this.flash){this.message=null;cx.notify();} });
  }

  // Runs on every render, so adding a folder by any route draws its cover once.
  // An existing file is kept, which lets people replace it with their own SVG.
  covers(cx) {
    if(checking()) return;
    for(const id of list().map(rowId)) {
      if(this.sleeves.has(id)) continue;
      this.sleeves.set(id,null);
      cx.spawn(async cx=>{
        const file=sleeveFile(id), full=appHome()+"/"+file;
        try {
          if(await readTextFile(full)===null) {
            await exec("/bin/mkdir",["-p",appHome()+"/data/vrema-yok"]);
            await writeTextFile(full,sleeve(id),null);
          }
          this.sleeves.set(id,file);
          cx.notify();
        } catch {} // The spare cover stays.
      });
    }
  }

  // Asks each CLI for its own report. A failed read keeps the last one until it goes stale.
  readUsage(cx) {
    if(checking()||!usageDue({now:Date.now(),last:this.usageLast,busy:this.reading})) return;
    this.reading=true;this.usageLast=Date.now();
    cx.spawn(async cx=>{
      await Promise.all(sources.map(async({id,command,args,parse})=>{
        try {
          const {stdout}=await exec(command,args,{cwd:appHome(),timeout:20000});
          const found=parse(stdout,Date.now());
          if(found) {this.usage.set(id,{...found,at:Date.now()});cx.notify();}
        } catch {} // Not installed, signed out or offline.
      }));
      this.reading=false;
      cx.notify();
    });
  }

  readTrack(cx) {
    if(checking()||!spotifyOn()||this.width<290||!trackDue({now:Date.now(),last:this.trackLast,busy:this.trackBusy})) return;
    this.trackBusy=true;this.trackLast=Date.now();
    const seq=this.trackSeq;
    cx.spawn(async cx=>{
      let track=null;
      try {track=parseTrack((await exec(shell,readArgs,{cwd:appHome(),timeout:20000})).stdout);} catch {}
      this.trackBusy=false;
      if(seq!==this.trackSeq) return; // Clicked meanwhile, so this reading is old.
      if(JSON.stringify(track)===JSON.stringify(this.track)) return;
      this.track=track;
      cx.notify();
    });
  }

  // Shows the new state at once. The next reading corrects it if Spotify did not follow.
  playPause(cx) {
    if(!this.track) return;
    this.track={...this.track,playing:!this.track.playing};
    this.trackSeq++;this.trackLast=Date.now();
    cx.notify();
    cx.spawn(async ()=>{
      try {if((await exec(shell,toggleArgs,{cwd:appHome(),timeout:20000})).code) this.trackLast=0;}
      catch {this.trackLast=0;}
    });
  }

  watch(cx,data) {
    const wanted=watchRoots(data);
    for(const [root,entry] of this.watches) if(!wanted.includes(root)){
      this.watches.delete(root);
      entry.pending?.cancel();
    }
    for(const root of wanted) {
      if(this.watches.has(root)) continue;
      const entry={};
      this.watches.set(root,entry);
      cx.spawn(async ()=>{
        try {
          while(this.watches.get(root)===entry) {
            entry.pending=watchFolder(root);
            const paths=await entry.pending;
            if(!paths.length) break;
            if(this.watches.get(root)===entry && relevant(paths)) this.dirty=true;
          }
        } catch {}
        // Lost or reclaimed. The next refresh starts it again.
        if(this.watches.get(root)===entry) this.watches.delete(root);
      });
    }
  }

  // force rereads the active checkout. Other folders keep their identity until the setlist changes.
  refresh(cx,force=false) {
    if (checking()) return;
    const s=session(), folders=[...new Set(list().flatMap(foldersOf))];
    const starts=[...new Set(s.all.filter(x=>!x.machine).map(x=>x.folder).filter(Boolean))];
    const paths=[...new Set([s.cwd,...s.entries.filter(e=>!e.machine).map(e=>e.cwd)].filter(Boolean))];
    const projectKey=JSON.stringify(folders);
    if (this.projectKey!==projectKey) {this.projectKey=projectKey;this.recheck=force=true;}
    const sig=JSON.stringify([s.cwd, paths, starts, projectKey, s.focus?.pane, s.live.map(a=>[a.address,a.status])]);
    if (!force && this.sig===sig) return;
    this.sig=sig;
    if(this.cwd!==s.cwd) {this.data=null;this.error=null;this.cwd=s.cwd;this.details=false;}
    const all=this.recheck; // stays set until a full pass finishes, even if this one is superseded
    const token=this.token=(this.token||0)+1;
    this.busy=true;this.dirty=false;this.last=Date.now();
    cx.spawn(async cx=>{
      const roots=new Map();
      let error=null, data=null;
      if(all) await Promise.all(folders.map(async path=>{
        try {reals.set(path,await physical(exec,path));} catch {reals.delete(path);}
      }));
      if(token!==this.token) return;
      const projects=known(), places=new Map();
      const resolve=async path=>{
        try {roots.set(path,(!all && !(force && path===s.cwd) && this.roots.get(path)) || await identify(exec,path,projects));}
        catch(e){if(path===s.cwd) error=String(e.message||e);}
      };
      const place=async path=>{
        const old=!all&&this.places.get(path);
        if(old) {places.set(path,old);return;}
        try {
          const main=mainCheckout(await identify(exec,path,projects));
          places.set(path,[await physical(exec,path),...(main?[main]:[])]);
        } catch {} // Gone. Its saved path still counts.
      };
      const jobs=[...paths.map(p=>()=>resolve(p)),...starts.map(p=>()=>place(p))];
      for(let i=0;i<jobs.length;i+=4) {
        await Promise.all(jobs.slice(i,i+4).map(job=>job()));
        if(token!==this.token) return;
      }
      if(roots.has(s.cwd)) {
        try {data=await inspect(exec,roots.get(s.cwd));}
        catch(e){data=roots.get(s.cwd);error=String(e.message||e);}
      }
      if(token!==this.token) return;
      const seen=JSON.stringify([[...this.roots],[...this.places],this.data,this.error]);
      this.roots=roots;this.places=places;this.data=data;this.error=error;this.busy=false;this.recheck=false;
      this.watch(cx,data);
      if(all||seen!==JSON.stringify([[...roots],[...places],data,error])) cx.notify();
    });
  }

  locations(s) {
    return s.entries.map(e=>({...e,path:this.roots.get(e.cwd)?.path||e.cwd}));
  }

  at(space) {
    const folder=space.folder||home();
    return this.places.get(folder)||[folder];
  }

  // Space id to its area. Spaces on other machines and unclaimed ones are left out.
  areas(s) {
    const rows=list(), found=new Map();
    for(const space of s.all) {
      const p=areaOf(space,rows,this.at(space),{real,home:home()});
      if(p) found.set(space.id,p);
    }
    return found;
  }

  // Where New session goes. Outside any area it is the focused checkout.
  target(s,area) {
    if(!area) return this.data?{options:[this.data.path],path:this.data.path}:null;
    const picked=this.pick?.pane===s.focus?.pane?this.pick?.path:"";
    return destination(area,{at:this.at(s.active),focus:this.data?.path,picked,real});
  }

  launch(p,cx) {
    if(this.opening) return;
    const s=session(), areas=this.areas(s), id=rowId(p), mine=space=>areas.has(space)&&rowId(areas.get(space))===id;
    const match=nextSession(this.locations(s).filter(e=>mine(e.space)));
    if(match?.agent) return void run("agent.focus",{terminal:match.agent.address});
    if(match) return void run("pane.focus",{pane:match.pane});
    const space=s.all.find(x=>mine(x.id));
    if(space) return void run("space.select",{id:space.id});
    this.opening=true;
    cx.spawn(async cx=>{
      try {
        await physical(exec,p.path); // Fails when the folder is gone.
        run("space.new",{name:p.name,folder:p.path,machine:""});
      } catch { this.toast(cx,"Could not open "+p.name); }
      finally {this.opening=false;cx.notify();}
    });
  }

  pin(cx) {
    cx.spawn(async cx=>{
      try {
        const folder=await pickFolder({prompt:"Add an area"});
        if (!folder) return;
        const {path}=await identify(exec,folder,[]);
        if(list().flatMap(claims).some(p=>real(p)===path)) return this.toast(cx,"Already on your setlist");
        setShared(key,[...list(),{path,name:base(path)}]);
        this.manage=false;
        this.toast(cx,"Added "+base(path));
      } catch {this.toast(cx,"Could not add this folder");}
    });
  }

  // Picking a folder that another area has brings that area in.
  join(p,cx) {
    cx.spawn(async cx=>{
      try {
        const folder=await pickFolder({prompt:"Add a folder to "+p.name});
        if (!folder) return;
        const {path}=await identify(exec,folder,[]), rows=list();
        const next=addFolder(rows,rowId(p),{path,name:base(path)},real);
        if(next===rows) return this.toast(cx,"Already in "+p.name);
        setShared(key,next);
        this.toast(cx,"Added "+base(path)+" to "+p.name);
      } catch {this.toast(cx,"Could not add this folder");}
    });
  }

  blank(cx) {
    cx.spawn(async cx=>{
      try {
        const folder=await pickFolder({prompt:"Folder where its chats start"});
        if (!folder) return;
        const area=blankArea(list(),await physical(exec,folder),Date.now());
        setShared(key,[...list(),area]);
        this.startRename(area,cx);
      } catch {this.toast(cx,"Could not use this folder");}
    });
  }

  start(target,cx){
    if(this.starting||checking()||this.opening)return;
    const s=session(), path=this.target(s,this.areas(s).get(s.active?.id))?.path;
    if(!path) return;
    this.starting=true;
    cx.spawn(async cx=>{
      try{await newSession(target,path,session,knownAgents,run,()=>grokCommand(exec,home()));}
      catch(e){this.toast(cx,e.message||"Unable to start session");}
      finally{this.starting=false;cx.notify();}
    });
  }

  // Two hairlines along the bottom of an agent's button: 5 hours over week. An unknown limit leaves its line out.
  meters(t,r){
    const line=x=>row().w_full().h(2).rounded(1).when(!!x,el=>el.bg(t.input)
      .child(row().h(2).rounded(1).w(x.used+"%").bg(near(x)?t.blocked:t.muted)));
    return col().absolute().left(8).right(8).bottom(5).gap(2).child(line(r.short)).child(line(r.week));
  }

  controls(t,s,area,{options,path}){
    const now=Date.now();
    const action=(id,title,logo)=>{
      const used=current(this.usage.get(id),now),open="Open "+title+" in "+path;
      return row().id("new-"+id).relative().flex_1().h(38).pb(6).justify_center().rounded(5)
      .cursor_pointer().tooltip(used?describe(open,used,now):open)
      .border_1().border_color(t.input).bg(t.surface)
      .hover(st=>st.bg(t.raised).border_color(t.accent)).active(st=>st.bg(t.tint))
      .on_click((_,cx)=>this.start(id,cx))
      .child(logo)
      .when(!!used,el=>el.child(this.meters(t,used)));
    };
    return col().flex_none().gap(6).px(12).pt(8).pb(4).border_t_1().border_color(t.border)
      .child(row().gap(9).child(mono("NEW SESSION",t.accent)).child(text(area?.name||nameFor(path),t.muted,12).flex_1().tooltip(path)))
      .when(options.length>1,el=>el.child(row().flex_wrap().gap(4).children(options.map((f,i)=>
        hit(row().h(22).max_w(150).px(7).rounded(4).border_1().border_color(f===path?t.accent:t.input).bg(f===path?t.tint:t.chrome)
          .child(text(base(f),f===path?t.foreground:t.muted,12)),"folder-"+i,"Start in "+f,
          (_,cx)=>{this.pick={pane:s.focus?.pane,path:f};cx.notify();})))))
      .child(row().gap(5).children([
        action("claude","Claude",svg("icons/claude.svg").size(18).flex_none().text_color(t.accent)),
        action("codex","Codex",image("icons/codex.svg").size(18).flex_none()),
        action("agy","agy",image("icons/antigravity.svg").size(18).flex_none()),
        action("grok","Grok",svg("icons/grok.svg").size(18).flex_none().text_color(t.foreground)),
        action("shell","Shell",icon("terminal",17))]));
  }

  legend(t){
    const entry=(status,label)=>row().w("50%").h(21).gap(7).tooltip(meaning[status]).id("legend-"+status)
      .child(statusIcon(status)).child(text(label,t.foreground,12));
    return col().flex_none().mx(12).mb(8).px(10).py(7).gap(3).rounded(5).bg(t.surface).border_1().border_color(t.input)
      .child(row().h(22).child(mono("AGENT STATUS",t.accent).flex_1())
        .child(hit(row().h(22).px(7).rounded(4).child(text("Got it",t.foreground,12).font_medium()),"legend-close",
          "Hide. The ? next to Setlist brings it back",()=>setShared(legendKey,true))))
      .child(row().child(entry("blocked","Needs your input")).child(entry("done","Done, not seen")))
      .child(row().child(entry("working","Working")).child(entry("idle","Ready for a prompt")));
  }

  git(t,data,s,folder){
    const dirty=data.files.length;
    const detail=data.head?data.head.slice(0,7)+"  "+data.subject:"No commits";
    return col().flex_none().gap(4).px(12).py(3)
      .child(row().gap(5)
        .child(hit(row().flex_1().rounded(4).px(4).gap(6).h(25),"git",detail,(_,cx)=>{this.details=!this.details;cx.notify();})
          .child(icon(this.details?"chevron-down":"chevron-right",12))
          .child(icon("git-branch",13).text_color(t.accent))
          .child(mono((folder?folder+" · ":"")+data.branch,t.foreground).flex_1())
          .child(text(dirty?dirty+" changed":"Clean",dirty?t.accent:t.working,12)))
        .child(glyph("git-branch","tree","New worktree",()=>openOverlay({mod:"worktree",kind:"dialog",width:440,height:260,
          props:{space:s.active.id,folder:data.path,action:"new"}}))))
      .when(!!this.details,v=>v.child(col().gap(3).px(5)
        .child(mono(detail,t.muted).tooltip(detail))
        .children(data.files.slice(0,8).map(f=>mono(f.code+"  "+f.path,t.foreground).tooltip(f.path)))
        .when(dirty>8,c=>c.child(text("+"+(dirty-8)+" more",t.dim,12)))));
  }

  // Spaces outside every area: other folders and other machines. Usually nothing.
  elsewhere(t,s,locations,areas,rail){
    const spaces=s.all.filter(space=>!areas.has(space.id));
    if(!spaces.length) return null;
    return col().gap(2).flex_none()
      .child(row().h(29).child(mono(rail?"ELSE":"E L S E W H E R E",t.accent)))
      .children(spaces.map((space,i)=>{
        const name=(space.machine?space.machine+" / ":"")+space.name;
        return col().flex_none().gap(1)
          .when(!rail,el=>el.child(hit(row().px(6).h(24).rounded(4).child(text(name,t.foreground,12).font_semibold().flex_1()),
            "other-"+space.id,(space.folder||name)+" · Rename the space to an area's name to move it there",()=>run("space.select",{id:space.id}))
            .on_mouse_down("right",()=>spaceMenu(space.id))))
          .children(locations.filter(e=>e.space===space.id).map((e,j)=>{
            const agent=e.agent, label=agent?.pane_name||agent?.program.name||e.title;
            const desc=e.tab?label+" · "+e.tab:label;
            const status=agent?.status;
            return hit(row().h(26).gap(6).pl(rail?3:15).pr(5).rounded(4).bg(e.active?t.selected:t.chrome),
              "session-"+e.pane,name+" · "+desc+(status?" · "+meaning[status]:""),()=>agent?run("agent.focus",{terminal:agent.address}):run("pane.focus",{pane:e.pane}))
              .on_mouse_down("right",()=>spaceMenu(space.id))
              .child(status?statusIcon(status):icon("terminal",14).text_color(t.dim))
              .child(text(rail?index(i)+"."+String(j+1):desc,e.active?t.foreground:t.muted,12).flex_1());
          }));
      }));
  }

  // Shown in edit mode only. The track itself is on the cassette.
  spotifySwitch(t){
    const on=spotifyOn();
    return row().h(26).gap(2).flex_none()
      .child(text(on?"Spotify track on the cassette":"Project name on the cassette",t.muted,12).flex_1().px(6))
      .child(glyph(on?"minus":"plus","spotify-toggle",on?"Show the project name instead":"Show the Spotify track instead",(_,cx)=>{
        this.track=null;this.trackSeq++;this.trackLast=0;
        setShared(spotifyKey,!on);
        cx.notify();
      }));
  }

  startRename(p,cx){
    this.saveName(cx);
    const input=InputState.new({value:p.name});
    input.set_selected_range({start:0,end:p.name.length});
    input.on("submit",(_,cx)=>this.saveName(cx));
    this.renaming={id:rowId(p),input};
    input.focus();
    cx.notify();
  }

  saveName(cx){
    const edit=this.renaming;
    if(!edit)return;
    this.renaming=null;
    const rows=list(),old=rows.find(p=>rowId(p)===edit.id);
    if(!old) return cx.notify();
    const next=rename(rows,edit.id,edit.input.value(),old.id?old.name:base(old.path)),name=next.find(p=>rowId(p)===edit.id).name;
    if(next!==rows&&rows.some(p=>p!==old&&p.name===name)) return this.toast(cx,"Another area is called "+name);
    if(next!==rows){
      // Its spaces take the new name along, since the name ties them to the area.
      const s=session(),areas=this.areas(s);
      setShared(key,next);
      for(const x of s.all) if(x.named&&x.name===old.name&&areas.has(x.id)&&rowId(areas.get(x.id))===edit.id) run("space.rename",{id:x.id,name});
    }
    cx.notify();
  }

  // A plain row while its name is edited: no drag, no launch.
  nameRow(t,p,i){
    return row().gap(2).h(32).flex_none()
      .child(row().id("rename-"+rowId(p)).flex_1().h(32).gap(8).px(6)
        .on_key_down((e,cx)=>{if(e.key==="escape"){this.renaming=null;cx.stop_propagation();cx.notify();}})
        .child(mono(index(i),t.accent))
        .child(image(this.sleeves.get(rowId(p))||asset("spare")).size(24).rounded(3).flex_none())
        .child(Input.new(this.renaming.input).flex_1().min_w(0).h(26).px(6).rounded(4).border_1().border_color(t.accent)
          .bg(t.background).text_size(13).text_color(t.foreground)))
      .child(glyph("check","rename-save",p.id?"Save name. Esc cancels":"Save name. Blank restores the folder name, Esc cancels",(_,cx)=>this.saveName(cx)));
  }

  clearDrag(cx){
    if(!this.drag)return;
    this.drag=null;this.over=null;cx.notify();
  }

  // In edit mode, the extra folders of an area.
  extras(t,p){
    return (p.folders||[]).map((f,i)=>row().h(24).pl(40).gap(6).flex_none()
      .child(icon("folder",12).text_color(t.dim)).child(text(base(f.path),t.muted,12).flex_1().tooltip(f.path))
      .child(glyph("minus","split-"+rowId(p)+i,"Make "+f.name+" its own area again",()=>setShared(key,splitFolder(list(),rowId(p),f.path)))));
  }

  setlist(t,rail,locations,areas,current){
    const projects=list(),from=projects.findIndex(p=>rowId(p)===this.drag);
    return col().flex_none().gap(1)
      .child(row().h(30).gap(3).child(mono(rail?"SET":"S E T L I S T",t.accent).flex_1())
        .when(!rail,el=>el.child(hit(row().size(25).flex_none().justify_center().rounded(5).text_color(t.muted)
          .child(svg(asset("help")).size(14)),"legend-toggle","What the status icons mean",()=>setShared(legendKey,shared(legendKey)!==true)))
          .child(glyph(this.manage?"check":"square-pen","manage","Edit setlist",(_,cx)=>{this.saveName(cx);this.manage=!this.manage;cx.notify();}))
          .child(glyph("folder-plus","pin","Add an area from a project folder",(_,cx)=>this.pin(cx)))))
      .children(projects.map((p,i)=>{
        const id=rowId(p),active=!!current&&rowId(current)===id,edit=this.manage&&!rail;
        if(edit&&this.renaming?.id===id)return this.nameRow(t,p,i);
        const here=locations.filter(e=>areas.has(e.space)&&rowId(areas.get(e.space))===id);
        const status=urgent(here.map(e=>e.agent)),menu=here.find(e=>e.active)||here[0],count=stops(here).length;
        return row().gap(2).h(32).flex_none()
          .child(row().id("pin-"+id).relative().flex_1().h(32).gap(8).px(6).rounded(4).cursor_pointer()
            .bg(active?t.tint:t.chrome).hover(st=>st.bg(t.hover)).tooltip(foldersOf(p).join(", ")+(status?" · "+meaning[status]:"")+(count>1?" · "+count+" sessions, click to cycle":"")+" · Drag to reorder")
            .when(!!menu,c=>c.on_mouse_down("right",()=>spaceMenu(menu.space)))
            .on_mouse_down("left",(_,cx)=>{this.drag=id;this.over=id;cx.notify();})
            .on_mouse_move((e,cx)=>{
              if(!this.drag)return;
              if(e.pressed_button!=="left")return this.clearDrag(cx);
              if(this.over!==id){this.over=id;cx.notify();}
            })
            .on_mouse_up("left",(_,cx)=>{
              const source=this.drag;
              this.clearDrag(cx);
              if(!source)return;
              if(source!==id)setShared(key,reorder(list(),source,id));
              else if(!edit)this.launch(p,cx);
            })
            .when(this.drag===id,c=>c.opacity(.5))
            .when(from>=0&&from!==i&&id===this.over,c=>c.child(div().absolute().left(1).right(1).h(2).bg(t.accent)
              .when(from<i,v=>v.bottom(0)).when(from>i,v=>v.top(0))))
            .child(mono(index(i),active?t.accent:t.dim))
            .when(!rail,c=>c.child(image(this.sleeves.get(rowId(p))||asset("spare")).size(24).rounded(3).flex_none())
              .child(text(p.name,active?t.foreground:t.muted,13).flex_1().font_medium()))
            .when(!rail&&!edit&&isShared(here),c=>c.child(mono("SHARED",t.blocked).flex_none().tooltip("Multiple agents have work in progress here")))
            .when(!rail&&!edit&&count>1,c=>c.child(mono("×"+count,t.muted).flex_none()))
            .when(!!status,c=>c.child(statusIcon(status)))
            .when(!rail,c=>c
              .when(active,e=>e.child(svg(asset("play")).size(10).text_color(t.accent)))))
          .when(edit,el=>el.child(glyph("square-pen","name-"+i,"Rename the area and its spaces",(_,cx)=>this.startRename(p,cx)))
            .when(i>0,c=>c.child(glyph("layers","up-"+i,"Move up",()=>setShared(key,reorder(list(),id,rowId(projects[i-1]))))))
            .child(glyph("folder-plus","join-"+i,"Add a folder, or another area by its folder",(_,cx)=>this.join(p,cx)))
            .child(glyph("minus","unpin-"+i,"Remove from the setlist only",()=>setShared(key,list().filter(x=>rowId(x)!==id)))));
      }).flatMap((el,i)=>this.manage&&!rail?[el,...this.extras(t,projects[i])]:[el]))
      .when(!!this.manage&&!rail,el=>el.child(hit(row().h(28).px(6).gap(7).rounded(4).child(icon("plus",13)).child(text("Area without a project",t.muted,12)),
        "blank","Name anything, such as Health or Writing, and choose where its chats start",(_,cx)=>this.blank(cx))))
      .when(!projects.length&&!rail,el=>el.child(hit(row().h(32).px(6).rounded(4).child(text("Add your first project folder",t.foreground,12)),
        "first","Choose a local folder",(_,cx)=>this.pin(cx))));
  }

  render(cx){
    if(this.stage)return panorama(this);
    this.refresh(cx);
    this.covers(cx);
    const t=theme(),s=session(),data=this.data,rail=this.width<290,locations=this.locations(s);
    const areas=this.areas(s),area=areas.get(s.active?.id),target=s.active?.machine?null:this.target(s,area);
    const others=this.elsewhere(t,s,locations,areas,rail);
    const aside=data&&area&&(area.id||area.folders?.length||real(area.path)!==data.path)?base(data.path):"";
    return col().id("vrema-yok").size_full().bg(t.chrome).text_color(t.muted)
      .on_size_change((size,cx)=>{this.width=size.width/(Number(settings().zoom)||1);cx.notify();})
      .on_mouse_up("left",(_,cx)=>this.clearDrag(cx))
      .when(!!this.drag,c=>c.on_window_mouse_move((e,cx)=>{if(e.pressed_button!=="left")this.clearDrag(cx);}))
      .child(col().id("tracks").flex_1().min_h(0).px(rail?8:12).py(3).gap(7)
        .overflow_y_scrollbar().mode("hover").track_scroll(this.scroll)
        .when(!rail,c=>c.child(tape(area?.name||(data?nameFor(data.path):s.active?.name)||"Vremå Yok",data?.path,this.width,s.active?.status==="working",
          spotifyOn()?this.track:null,(_,cx)=>this.playPause(cx))))
        .when(!rail&&!!this.manage&&window()?.platform==="macos",c=>c.child(this.spotifySwitch(t)))
        .child(this.setlist(t,rail,locations,areas,area))
        .when(!!others,c=>c.child(others)))
      .when(!rail,c=>c
        .when(shared(legendKey)!==true,el=>el.child(this.legend(t)))
        .when(!!target,el=>el.child(this.controls(t,s,area,target)))
        .when(!!data?.git&&!!data?.files,el=>el.child(this.git(t,data,s,aside)))
        .when(!!this.message||!!this.error||!!s.active?.machine,el=>el.child(text(this.message||this.error||"Select a local area",t.accent,12).px(12).py(4))));
  }
}
