import {reorder,rename,groupSessions,newSession,grokCommand,urgent,badge,nextSession,stops,isShared} from "./route.js";
import {asset,colors,tape,panorama,animate} from "./stage.js";
import { View, div, svg, image } from "gpui-kit";
import { h_flex, v_flex, ScrollHandle, InputState, Input } from "gpui-base";
import { checking, home, knownAgents, exec, agents, spaces, panes, focused, theme as herdrTheme, window, run, settings, shared, setShared, props, pickFolder, openOverlay, watchFolder, appHome, readTextFile, writeTextFile, setBadge } from "herdr";
import { sleeve, sleeveFile } from "./cover.js";
import { base, physical, identify, inspect, watchRoots, relevant, refreshDue } from "./model.js";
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
// Setlist path to the folder it really is, filled on each full check. The saved path never changes.
const reals=new Map();
const real=p=>reals.get(p.path)||p.path;
const nameFor=path=>list().find(p=>real(p)===path)?.name || (path===home()?"Home":base(path));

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
    for(const {path} of list()) {
      if(this.sleeves.has(path)) continue;
      this.sleeves.set(path,null);
      cx.spawn(async cx=>{
        const file=sleeveFile(path), full=appHome()+"/"+file;
        try {
          if(await readTextFile(full)===null) {
            await exec("/bin/mkdir",["-p",appHome()+"/data/vrema-yok"]);
            await writeTextFile(full,sleeve(path),null);
          }
          this.sleeves.set(path,file);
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
    const s=session(), projects=list();
    const paths=[...new Set([s.cwd,...s.entries.filter(e=>!e.machine).map(e=>e.cwd)].filter(Boolean))];
    const projectKey=JSON.stringify(projects.map(p=>p.path));
    if (this.projectKey!==projectKey) {this.projectKey=projectKey;this.recheck=force=true;}
    const sig=JSON.stringify([s.cwd, paths, projectKey, s.focus?.pane, s.live.map(a=>[a.address,a.status])]);
    if (!force && this.sig===sig) return;
    this.sig=sig;
    if(this.cwd!==s.cwd) {this.data=null;this.error=null;this.cwd=s.cwd;this.details=false;}
    const all=this.recheck; // stays set until a full pass finishes, even if this one is superseded
    const token=this.token=(this.token||0)+1;
    this.busy=true;this.dirty=false;this.last=Date.now();
    cx.spawn(async cx=>{
      const roots=new Map();
      let error=null, data=null;
      if(all) await Promise.all(projects.map(async p=>{
        try {reals.set(p.path,await physical(exec,p.path));} catch {reals.delete(p.path);}
      }));
      if(token!==this.token) return;
      const known=projects.map(p=>({...p,path:real(p)}));
      const resolve=async path=>{
        try {roots.set(path,(!all && !(force && path===s.cwd) && this.roots.get(path)) || await identify(exec,path,known));}
        catch(e){if(path===s.cwd) error=String(e.message||e);}
      };
      for(let i=0;i<paths.length;i+=4) {
        await Promise.all(paths.slice(i,i+4).map(resolve));
        if(token!==this.token) return;
      }
      if(roots.has(s.cwd)) {
        try {data=await inspect(exec,roots.get(s.cwd));}
        catch(e){data=roots.get(s.cwd);error=String(e.message||e);}
      }
      if(token!==this.token) return;
      const seen=JSON.stringify([[...this.roots],this.data,this.error]);
      this.roots=roots;this.data=data;this.error=error;this.busy=false;this.recheck=false;
      this.watch(cx,data);
      if(all||seen!==JSON.stringify([[...roots],data,error])) cx.notify();
    });
  }

  locations(s) {
    return s.entries.map(e=>({...e,path:this.roots.get(e.cwd)?.path||e.cwd}));
  }

  launch(p,cx) {
    if(this.opening) return;
    this.opening=true;
    cx.spawn(async cx=>{
      try {
        const target=await identify(exec,p.path,list());
        const s=session();
        const existing=this.locations(s);
        for(const e of existing) {
          if (!e.machine && e.cwd && !this.roots.has(e.cwd)) {
            try {e.path=(await identify(exec,e.cwd,list())).path;} catch {}
          }
        }
        const match=nextSession(existing.filter(e=>!e.machine && (e.path===target.path || e.cwd===p.path)));
        if(match?.agent) run("agent.focus",{terminal:match.agent.address});
        else if(match) run("pane.focus",{pane:match.pane});
        else run("space.new",{name:p.name,folder:p.path,machine:""});
      } catch { this.toast(cx,"Could not open "+p.name); }
      finally {this.opening=false;cx.notify();}
    });
  }

  pin(cx) {
    cx.spawn(async cx=>{
      try {
        const folder=await pickFolder({prompt:"Add to setlist"});
        if (!folder) return;
        const {path}=await identify(exec,folder,[]);
        if(list().some(p=>p.path===path||real(p)===path)) return this.toast(cx,"Already on your setlist");
        setShared(key,[...list(),{path,name:base(path)}]);
        this.manage=false;
        this.toast(cx,"Added "+base(path));
      } catch {this.toast(cx,"Could not add this folder");}
    });
  }

  start(target,cx){
    if(this.starting||checking()||!this.data||this.opening)return;
    const path=this.data.path;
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

  controls(t,data){
    const now=Date.now();
    const action=(id,title,logo)=>{
      const used=current(this.usage.get(id),now),open="Open "+title+" in "+data.path;
      return row().id("new-"+id).relative().flex_1().h(38).pb(6).justify_center().rounded(5)
      .cursor_pointer().tooltip(used?describe(open,used,now):open)
      .border_1().border_color(t.input).bg(t.surface)
      .hover(st=>st.bg(t.raised).border_color(t.accent)).active(st=>st.bg(t.tint))
      .on_click((_,cx)=>this.start(id,cx))
      .child(logo)
      .when(!!used,el=>el.child(this.meters(t,used)));
    };
    return col().flex_none().gap(6).px(12).pt(8).pb(4).border_t_1().border_color(t.border)
      .child(row().gap(9).child(mono("NEW SESSION",t.accent)).child(text(nameFor(data.path),t.muted,12).flex_1().tooltip(data.path)))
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

  git(t,data,s){
    const dirty=data.files.length;
    const detail=data.head?data.head.slice(0,7)+"  "+data.subject:"No commits";
    return col().flex_none().gap(4).px(12).py(3)
      .child(row().gap(5)
        .child(hit(row().flex_1().rounded(4).px(4).gap(6).h(25),"git",detail,(_,cx)=>{this.details=!this.details;cx.notify();})
          .child(icon(this.details?"chevron-down":"chevron-right",12))
          .child(icon("git-branch",13).text_color(t.accent))
          .child(mono(data.branch,t.foreground).flex_1())
          .child(text(dirty?dirty+" changed":"Clean",dirty?t.accent:t.working,12)))
        .child(glyph("git-branch","tree","New worktree",()=>openOverlay({mod:"worktree",kind:"dialog",width:440,height:260,
          props:{space:s.active.id,folder:data.path,action:"new"}}))))
      .when(!!this.details,v=>v.child(col().gap(3).px(5)
        .child(mono(detail,t.muted).tooltip(detail))
        .children(data.files.slice(0,8).map(f=>mono(f.code+"  "+f.path,t.foreground).tooltip(f.path)))
        .when(dirty>8,c=>c.child(text("+"+(dirty-8)+" more",t.dim,12)))));
  }

  // Sessions no setlist row leads to: other folders, other machines and empty spaces. Usually nothing.
  elsewhere(t,s,locations,rail){
    const roots=list().map(real);
    const listed=e=>!e.machine&&roots.some(r=>e.path===r||!this.roots.has(e.cwd)&&e.cwd.startsWith(r+"/"));
    const groups=groupSessions(locations.filter(e=>!listed(e)));
    const empty=s.all.filter(space=>!locations.some(l=>l.space===space.id));
    if(!groups.length&&!empty.length) return null;
    return col().gap(2).flex_none()
      .child(row().h(29).child(mono(rail?"ELSE":"E L S E W H E R E",t.accent)))
      .children(groups.map((g,i)=>{
        const name=g.path?(g.machine?g.machine+" / "+base(g.path):nameFor(g.path)):"Sessions";
        return col().flex_none().gap(1)
          .when(!rail,el=>el.child(row().px(6).h(24).child(text(name,t.foreground,12).font_semibold().flex_1().tooltip(g.path||name))))
          .children(g.rows.map((e,j)=>{
            const agent=e.agent, label=agent?.pane_name||agent?.program.name||e.title;
            const desc=e.tab?label+" · "+e.tab:label;
            const status=agent?.status;
            return hit(row().h(26).gap(6).pl(rail?3:15).pr(5).rounded(4).bg(e.active?t.selected:t.chrome),
              "session-"+e.pane,name+" · "+desc+(status?" · "+meaning[status]:""),()=>agent?run("agent.focus",{terminal:agent.address}):run("pane.focus",{pane:e.pane}))
              .on_mouse_down("right",()=>spaceMenu(e.space))
              .child(status?statusIcon(status):icon("terminal",14).text_color(t.dim))
              .child(text(rail?index(i)+"."+String(j+1):desc,e.active?t.foreground:t.muted,12).flex_1());
          }));
      }))
      .children(empty.map(space=>
        hit(row().h(26).px(6).rounded(4).child(text(space.name,t.muted,12)),"other-"+space.id,space.name,()=>run("space.select",{id:space.id}))
          .on_mouse_down("right",()=>spaceMenu(space.id))));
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
    this.renaming={path:p.path,input};
    input.focus();
    cx.notify();
  }

  saveName(cx){
    const edit=this.renaming;
    if(!edit)return;
    this.renaming=null;
    const rows=list(),next=rename(rows,edit.path,edit.input.value(),base(edit.path));
    if(next!==rows)setShared(key,next);
    cx.notify();
  }

  // A plain row while its name is edited: no drag, no launch.
  nameRow(t,p,i){
    return row().gap(2).h(32).flex_none()
      .child(row().id("rename-"+p.path).flex_1().h(32).gap(8).px(6)
        .on_key_down((e,cx)=>{if(e.key==="escape"){this.renaming=null;cx.stop_propagation();cx.notify();}})
        .child(mono(index(i),t.accent))
        .child(image(this.sleeves.get(p.path)||asset("spare")).size(24).rounded(3).flex_none())
        .child(Input.new(this.renaming.input).flex_1().min_w(0).h(26).px(6).rounded(4).border_1().border_color(t.accent)
          .bg(t.background).text_size(13).text_color(t.foreground)))
      .child(glyph("check","rename-save","Save name. Blank restores the folder name, Esc cancels",(_,cx)=>this.saveName(cx)));
  }

  clearDrag(cx){
    if(!this.drag)return;
    this.drag=null;this.over=null;cx.notify();
  }

  setlist(t,rail,locations){
    const projects=list(),from=projects.findIndex(p=>p.path===this.drag);
    return col().flex_none().gap(1)
      .child(row().h(30).gap(3).child(mono(rail?"SET":"S E T L I S T",t.accent).flex_1())
        .when(!rail,el=>el.child(hit(row().size(25).flex_none().justify_center().rounded(5).text_color(t.muted)
          .child(svg(asset("help")).size(14)),"legend-toggle","What the status icons mean",()=>setShared(legendKey,shared(legendKey)!==true)))
          .child(glyph(this.manage?"check":"square-pen","manage","Edit setlist",(_,cx)=>{this.saveName(cx);this.manage=!this.manage;cx.notify();}))
          .child(glyph("folder-plus","pin","Add a project folder",(_,cx)=>this.pin(cx)))))
      .children(projects.map((p,i)=>{
        const active=real(p)===this.data?.path,edit=this.manage&&!rail;
        if(edit&&this.renaming?.path===p.path)return this.nameRow(t,p,i);
        const here=locations.filter(e=>!e.machine&&e.path===real(p));
        const status=urgent(here.map(e=>e.agent)),menu=here.find(e=>e.active)||here[0],count=stops(here).length;
        return row().gap(2).h(32).flex_none()
          .child(row().id("pin-"+p.path).relative().flex_1().h(32).gap(8).px(6).rounded(4).cursor_pointer()
            .bg(active?t.tint:t.chrome).hover(st=>st.bg(t.hover)).tooltip(p.path+(status?" · "+meaning[status]:"")+(count>1?" · "+count+" sessions, click to cycle":"")+" · Drag to reorder")
            .when(!!menu,c=>c.on_mouse_down("right",()=>spaceMenu(menu.space)))
            .on_mouse_down("left",(_,cx)=>{this.drag=p.path;this.over=p.path;cx.notify();})
            .on_mouse_move((e,cx)=>{
              if(!this.drag)return;
              if(e.pressed_button!=="left")return this.clearDrag(cx);
              if(this.over!==p.path){this.over=p.path;cx.notify();}
            })
            .on_mouse_up("left",(_,cx)=>{
              const source=this.drag;
              this.clearDrag(cx);
              if(!source)return;
              if(source!==p.path)setShared(key,reorder(list(),source,p.path));
              else if(!edit)this.launch(p,cx);
            })
            .when(this.drag===p.path,c=>c.opacity(.5))
            .when(from>=0&&from!==i&&p.path===this.over,c=>c.child(div().absolute().left(1).right(1).h(2).bg(t.accent)
              .when(from<i,v=>v.bottom(0)).when(from>i,v=>v.top(0))))
            .child(mono(index(i),active?t.accent:t.dim))
            .when(!rail,c=>c.child(image(this.sleeves.get(p.path)||asset("spare")).size(24).rounded(3).flex_none())
              .child(text(p.name,active?t.foreground:t.muted,13).flex_1().font_medium()))
            .when(!rail&&isShared(here),c=>c.child(mono("SHARED",t.blocked).flex_none().tooltip("Multiple agents have work in progress here")))
            .when(!rail&&count>1,c=>c.child(mono("×"+count,t.muted).flex_none()))
            .when(!!status,c=>c.child(statusIcon(status)))
            .when(!rail,c=>c
              .when(active,e=>e.child(svg(asset("play")).size(10).text_color(t.accent)))))
          .when(edit,el=>el.child(glyph("square-pen","name-"+i,"Rename in the setlist only",(_,cx)=>this.startRename(p,cx)))
            .when(i>0,c=>c.child(glyph("layers","up-"+i,"Move up",()=>setShared(key,reorder(list(),p.path,projects[i-1].path)))))
            .child(glyph("minus","unpin-"+i,"Remove shortcut only",()=>setShared(key,list().filter(x=>x.path!==p.path)))));
      }))
      .when(!projects.length&&!rail,el=>el.child(hit(row().h(32).px(6).rounded(4).child(text("Add your first project folder",t.foreground,12)),
        "first","Choose a local folder",(_,cx)=>this.pin(cx))));
  }

  render(cx){
    if(this.stage)return panorama(this);
    this.refresh(cx);
    this.covers(cx);
    const t=theme(),s=session(),data=this.data,rail=this.width<290,locations=this.locations(s);
    const others=this.elsewhere(t,s,locations,rail);
    return col().id("vrema-yok").size_full().bg(t.chrome).text_color(t.muted)
      .on_size_change((size,cx)=>{this.width=size.width/(Number(settings().zoom)||1);cx.notify();})
      .on_mouse_up("left",(_,cx)=>this.clearDrag(cx))
      .when(!!this.drag,c=>c.on_window_mouse_move((e,cx)=>{if(e.pressed_button!=="left")this.clearDrag(cx);}))
      .child(col().id("tracks").flex_1().min_h(0).px(rail?8:12).py(3).gap(7)
        .overflow_y_scrollbar().mode("hover").track_scroll(this.scroll)
        .when(!rail,c=>c.child(tape(data?nameFor(data.path):s.active?.name||"Vremå Yok",data?.path,this.width,s.active?.status==="working",
          spotifyOn()?this.track:null,(_,cx)=>this.playPause(cx))))
        .when(!rail&&!!this.manage&&window()?.platform==="macos",c=>c.child(this.spotifySwitch(t)))
        .child(this.setlist(t,rail,locations))
        .when(!!others,c=>c.child(others)))
      .when(!rail,c=>c
        .when(shared(legendKey)!==true,el=>el.child(this.legend(t)))
        .when(!!data,el=>el.child(this.controls(t,data)))
        .when(!!data?.git&&!!data?.files,el=>el.child(this.git(t,data,s)))
        .when(!!this.message||!!this.error||!!s.active?.machine,el=>el.child(text(this.message||this.error||"Select a local project",t.accent,12).px(12).py(4))));
  }
}
