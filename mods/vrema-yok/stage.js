// Layered native GPUI scene. Herdr drives orbit, drift, reel rotation and envelopes.
// No JS frame clock, background subprocess or external resources.
import {div, svg, image} from "gpui-kit";
import {h_flex, v_flex} from "gpui-base";
import {attention,following} from "./route.js";
import {agents, shared, setShared, run, settings, window} from "herdr";

export const asset=name=>"mods/vrema-yok/"+name+(name.startsWith("sky")?".png":".svg");
const scenes=/** @type {const} */ ([
  {name:"START OYE",accent:"#ff784d",light:"#ffc492",tint:"#351b14"},
  {name:"TIME2YOK",accent:"#88cee6",light:"#d3f5ff",tint:"#102a33"},
  {name:"LAST RAVE",accent:"#d6e458",light:"#f8fabc",tint:"#282c13"}
]);
export const scene=()=>[1,2].includes(Number(shared("vrema.yok.mix")))?Number(shared("vrema.yok.mix")):0;
export const colors=()=>scenes[scene()];
export const animate=()=>shared("vrema.yok.still")!==true;
const abs=(x,y)=>div().absolute().left(x).top(y);
const rect=(name,w,h)=>image(asset(name)).w(w).h(h).flex_none();
const row=()=>h_flex().items_center();
const mono=(s,c,n=11)=>div().font_family("Menlo").text_size(n).text_color(c).child(s);
const knob=(id,desc,fn)=>row().id(id).rounded(5).justify_center().h(28).w(28).cursor_pointer()
  .tooltip(desc).hover(st=>st.bg("#ffffff27")).on_mouse_down("left",(_,cx)=>cx.stop_propagation()).on_click(fn);

function transport(mix,still,height) {
  const bar=row().h(36).px(4).rounded(7).gap(2).bg("#0a0a0bed").border_1().border_color("#ffffff35");
  scenes.forEach((p,i)=>bar.child(knob("mix-"+i,p.name,()=>setShared("vrema.yok.mix",i))
    .child(row().size(20).rounded(10).justify_center().border_1().border_color(mix===i?p.accent:"#ffffff00")
      .child(div().size(mix===i?12:10).rounded(6).bg(p.accent)))));
  const resize=px=>run("layout.resize",{id:"stage",px});
  return bar.child(div().w(1).h(16).bg("#ffffff3a").mx(3))
    .child(knob("motion",still?"Play motion":"Pause motion",()=>setShared("vrema.yok.still",!still))
      .child(svg(asset(still?"play":"pause")).size(13).text_color("#f4f1ff")))
    .child(knob("compact",height<80?"Restore panorama":"Compact header",()=>resize(height<80?164:42))
      .child(svg(asset("bars")).size(14).text_color("#f4f1ff")))
    .child(knob("expand",height>215?"Restore panorama":"Expand panorama",()=>resize(height>215?164:342))
      .child(svg(asset(height>215?"shrink":"wide")).size(14).text_color("#f4f1ff")));
}

export function panorama(view) {
  const mix=scene(), c=scenes[mix], still=!animate();
  const w=view.w||1440,h=view.h||164, tiny=h<80, small=w<850;
  const activity=agents(), live=activity.filter(a=>a.status==="working").length;
  const factor=Math.max((w+90)/1800,h/402,.55), W=1800*factor,H=420*factor;
  const x=w/2-W/2,y=h/2-199*factor;
  const root=div().id("stage").relative().size_full().overflow_hidden().bg("#070707")
    .on_size_change((size,cx)=>{
      const z=Number(settings().zoom)||1;view.w=size.width/z;view.h=size.height/z;cx.notify();
    });
  const layer=(name,shift,period)=>abs(x,y).w(W).h(H)
    .when(!still && shift>0,el=>el.loop("left",{from:x-shift,to:x+shift,period}))
    .child(rect(name+mix,W,H));
  root.child(layer("sky",0,0));
  if(!tiny) {
    const D=278*factor;
    root.child(abs(w/2-D/2,y+196*factor-D/2).size(D)
      .child(svg(asset("orbit")).size(D).text_color(c.light)
        .when(!still,v=>v.spin(live?13600:44000))));
    for(const [i,[dx,dy,r]] of [[-160,-53,14],[191,-38,18],[-370,6,16],[256,2,9],[158,62,11],[-197,47,11]].entries()){
      root.child(abs(w/2+(dx-r/2)*factor,y+(196+dy-r/2)*factor).size(r*factor)
        .when(!still,el=>el.loop("opacity",{from:.18,to:.99,period:2000+i*670}))
        .child(svg(asset("twinkle")).size(r*factor).text_color("#fffde7")));
    }
    root.child(layer("far",14,live?8100:17000)).child(layer("near",38,live?6500:12400));
  }
  root.child(abs(0,(h-360)/2).child(rect("fade",500,360)))
      .child(abs(w-500,(h-360)/2).child(rect("shade",500,360)));
  const traffic=window()?.platform==="macos" && !window()?.fullscreen;
  const logoW=tiny?134:Math.min(324,Math.max(155,w*.215));
  const lx=tiny&&traffic?90:small?16:28;
  if(!small || !tiny || w>540) {
    root.child(abs(lx,(h-logoW*48/348)/2-(tiny?0:7)+(traffic&&!tiny?9:0))
      .child(rect("type",logoW,logoW*48/348)));
    if(!tiny) root.child(abs(lx+2,h/2+logoW*.066+(traffic?13:5)).child(row().gap(9)
      .child(div().size(6).rounded(3).bg(c.accent))
      .child(mono(small?"03":"V Y   /   0 3", "#fff8f2",10.5))
      .child(mono(" /  "+c.name,c.accent,10.5))));
  }
  const rx=small?10:26;
  if(!tiny && w>665) {
    const {status,rows}=attention(activity), wait=status==="blocked";
    const headline=rows.length?rows.length+" "+(status==="idle"?"ONLINE":status.toUpperCase()):"STANDBY";
    const jump=()=>{
      const now=attention(agents()).rows;
      if(now.length)run("agent.focus",{terminal:following(now,a=>a.focused).address});
    };
    const meter=row().h(25).gap(2);
    for(let i=0;i<18;i++){
      const max=5+Math.abs(Math.sin(i*.76)*Math.cos(i*.21))*18;
      meter.child(div().rounded(1).w(2.6).h(live?max:4).bg(i>14?c.light:c.accent)
        .when(!still,el=>el.loop("height",{from:3,to:live?max:3+max*.38,period:live?380+(i*233%520):1550+(i*373%1400)})));
    }
    root.child(div().absolute().right(rx+3).top(h/2-36).child(row().id("attention").gap(11).rounded(5)
      .when(rows.length>0,el=>el.cursor_pointer().tooltip("Go to next "+(status==="idle"?"agent":status+" agent"))
        .hover(st=>st.bg("#ffffff27")).on_mouse_down("left",(_,cx)=>cx.stop_propagation()).on_click(jump))
      .child(meter).child(mono(headline,wait?"#ff9b7c":"#f2efff",11))));
  }
  return root.child(div().absolute().right(rx).top(tiny?(h-36)/2:h/2+2).child(transport(mix,still,h)))
    .child(div().absolute().left(0).bottom(0).w_full().h(1).bg(`${c.accent}80`));
}

// With a Spotify track the label names it, a click plays or pauses, and the reels stop while it is paused.
export function tape(label,path,width,working,track,toggle) {
  const w=Math.max(160,width-24),sc=w/316, h=152*sc, turning=animate()&&(!track||track.playing);
  const root=div().relative().w_full().h(h).flex_none().overflow_hidden()
    .child(abs(0,0).child(rect("tape"+scene(),w,h)));
  for (const [i,x] of [77,239].entries()){
    const d=42*sc;
    root.child(abs((x-21)*sc,59*sc).size(d).child(svg(asset("reel")).size(d).text_color("#ede9da")
      .when(turning,el=>el.spin(working?2100+i*500:10200+i*1800))));
  }
  const line=(s,size,c)=>div().w_full().min_w(0).truncate().font_family("Geist").text_size(size).text_color(c).child(s);
  const face=v_flex().flex_1().min_w(0).justify_center();
  if(track) face.child(line(track.title,Math.min(16,14*sc),"#eeeae2").font_bold().line_height(1.2))
    .when(!!track.artist,el=>el.child(line(track.artist,Math.min(12.5,11*sc),colors().light).line_height(1.2)));
  else face.child(line(label,Math.min(18,15.75*sc),"#eeeae2").font_bold());
  root.child(abs(48*sc,11*sc).w(198*sc).h(34*sc).child(row().size_full().gap(6*sc)
    .when(!!track&&!track.playing,el=>el.child(svg(asset("play")).size(10*sc).flex_none().text_color(colors().accent)))
    .child(face)));
  if(!track) return root.tooltip(path||label);
  return root.id("tape").cursor_pointer().on_click(toggle)
    .tooltip([track.title,track.artist].filter(Boolean).join(" · ")+" · Click to "+(track.playing?"pause":"play"));
}
