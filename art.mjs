// Vector plates for the native GPUI scene. Coordinates in design pixels.
import { writeFileSync } from "node:fs";
const out=(n,w,h,content)=>writeFileSync(new URL("./mods/vrema-yok/"+n+".svg",import.meta.url),
  '<svg xmlns="http://www.w3.org/2000/svg" width="'+w*2+'" height="'+h*2+'" viewBox="0 0 '+w+' '+h+'">'+content+'</svg>');
const palettes=[
 ["#ff7549","#84311a","#ffb67a","#411812","#201011","#ffe4c4"],
 ["#87c8de","#264861","#d4ffff","#102c36","#121621","#d9f7ff"],
 ["#d6e553","#606423","#f8fabb","#303110","#131409","#ffffdf"]
];
const pi=Math.PI, {sin,cos,exp,pow,sqrt}=Math, q=x=>+x.toFixed(1);
const arr=(n,f)=>Array.from({length:n},(_,i)=>f(i)).join("");
const path=(d,fill,attrs="")=>'<path d="'+d+'" fill="'+fill+'" '+attrs+'/>';
const circle=(x,y,r,c,attr="")=>'<circle cx="'+q(x)+'" cy="'+q(y)+'" r="'+q(r)+'" fill="'+c+'" '+attr+'/>';
const stroke=(c,w=1,o=1)=>'stroke="'+c+'" stroke-width="'+w+'" opacity="'+o+'"';
const line=(d,c,w=1,o=1)=>path(d,"none",stroke(c,w,o));
const box=(x,y,w,h,c,r=0)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+r+'" fill="'+c+'"/>';
const stops=(...colors)=>colors.map((c,i)=>'<stop offset="'+(i/(colors.length-1))+'" stop-color="'+c+'"/>').join("");
const grad=(id,colors,dir='x1="0" x2="0" y1="0" y2="1"')=>'<linearGradient id="'+id+'" '+dir+'>'+stops(...colors)+'</linearGradient>';
const rad=(id,colors)=>'<radialGradient id="'+id+'">'+stops(...colors)+'</radialGradient>';
let seed=44421; const rnd=()=>((seed=(1664525*seed+1013904223)>>>0)/4294967296);
const polar=(r,a)=>q(r*cos(a))+" "+q(r*sin(a));
const sparkle=(x,y,r,c)=>'<g transform="translate('+x+' '+y+') scale('+r+')">'+path("M0 -1 Q.027 -.05 .72 0 Q.027 .05 0 1 Q-.027 .05 -.72 0 Q-.027 -.05 0 -1",c)+'</g>';
out("reel",64,64,circle(32,32,30,"none",stroke("#fff",2))+circle(32,32,20,"none",stroke("#fff",4))+
  arr(6,i=>'<g transform="rotate('+60*i+' 32 32)">'+box(29,11,6,10,"white",1)+circle(32,6.5,1.5,"white")+'</g>'));
out("play",16,16,path("M3 1L15 8 3 15Z","#fff"));
out("pause",16,16,path("M3 2h3v12H3zM10 2h3v12h-3z","#fff"));
out("wide",16,16,line("M1 6V1H6M10 1H15V6M15 10V15H10M6 15H1V10","white",1.8));
out("shrink",16,16,line("M1 6H6V1M10 1V6H15M15 10H10V15M6 15V10H1","white",1.8));
// Agent status masks. Each has its own silhouette, so color is never the only cue. Working uses the reel.
const cut=d=>path(d,"#fff",'fill-rule="evenodd"');
out("blocked",16,16,cut("M8 1L15.6 14.8H.4ZM7 5.6H9V10H7ZM7 11.2H9V13.1H7Z"));
out("done",16,16,cut("M8 .8A7.2 7.2 0 1 1 8 15.2A7.2 7.2 0 1 1 8 .8ZM3.8 8.2L6.9 11.4L12.3 5.9L10.9 4.5L6.9 8.6L5.2 6.8Z"));
out("idle",16,16,cut("M6.2 1.2A7 7 0 1 0 14.8 9.8A5.9 5.9 0 0 1 6.2 1.2Z"));
out("help",16,16,circle(8,8,6.8,"none",stroke("#fff",1.4))+line("M5.8 6.3A2.2 2.2 0 1 1 8.9 8.3Q8 8.8 8 9.7","#fff",1.4)+circle(8,11.8,.9,"#fff"));
// Hand-lettered stencil. Å is part of the wordmark.
const letters=[
'M0 9H10L16 38L22 9H32L22 48H10Z',
'M0 48V9H26L32 15V29L26 34L33 48H22L15 34H10V48ZM10 17V26H22V17Z',
'M0 9H30V17H10V24H26V32H10V40H30V48H0Z',
'M0 48V9H12L20 27L28 9H40V48H30V26L22 43H18L10 26V48Z',
'M0 48L10 9H24L34 48H24L22 40H12L10 48ZM14 32H20L17 18ZM13 4A4 4 0 1 1 21 4A4 4 0 1 1 13 4ZM15 4A2 2 0 1 1 19 4A2 2 0 1 1 15 4Z',
'M0 9H11L17 23L23 9H34L22 34V48H12V34Z',
'M0 15L6 9H27L33 15V42L27 48H6L0 42ZM10 17V40H23V17Z',
'M0 9H10V25L21 9H33L19 27L34 48H22L10 31V48H0Z'
];
const logo=arr(8,i=>'<g transform="translate('+[2,44,86,126,176,228,272,314][i]+' 0)">'+path(letters[i],"#e6e1d6",'fill-rule="evenodd"')+'</g>');
out('type',348,48,logo+arr(435,i=>line('M'+q(348*rnd())+' '+q(48*rnd())+'h'+q(rnd()*4),'#090908',rnd()*1+.22,.74))
 +line('M0 33H75M78 33H210M240 33H320','#080809',1.5,.96)+line('M28 34H60M101 34H132M262 34H330','#080809',.6,.76));
out('orbit',300,300,arr(180,i=>'<g transform="rotate('+i*2+' 150 150)">'+
 line("M150 18v"+(i%15?i%5?4:9:16),"#fff",i%5?.7:1.7,i%5?.48:.95)+'</g>')+
 arr(3,i=>'<g transform="rotate('+i*120+' 150 150)">'+line("M150 9A141 141 0 0 1 277 89","#fff",1.7,.92)+
 line("M150 13A137 137 0 0 1 253 60","#fff",.8,.7)+path("M146 8h8l-4 6Z","#fff")+
 circle(150,42,3.1,"none",stroke("#fff",1,.83))+'</g>'));
out("twinkle",50,50,box(24,2,2,46,"white")+box(2,24,46,2,"white")+circle(25,25,15,"none",stroke("white",1,.65)));
for(const [k,[a,b,c,d,e,f]] of palettes.entries()){
  let wire="", sparks="";
  for(const sign of [-1,1]){
    const x0=900+sign*184;
    let trace="";
    for(let i=0;i<372;i++){
      const x=q(x0+sign*i*1.31);
      const wide=exp(-((i-110)**2)/3900)+.48*exp(-((i-236)**2)/1300)+.3*exp(-((i-36)**2)/310);
      const amp=wide*(12+68*pow(rnd(),2))*(.6+.4*cos(i/3+k+sign));
      trace+="M"+x+" "+q(196-amp)+"v"+q(2*amp+.9);
    }
    wire+=line(trace,a,.9,.62);
    const left=sign<0?300:1110;
    for(let i=0;i<2;i++){
      let y=i?280:112;
      wire+=line("M"+left+" "+y+"h340",f,.5,.4);
      wire+=arr(69,j=>line('M'+(left+5*j)+' '+y+'v'+((i?1:-1)*(j%5?3:8)),f,j%5?.5:1,.55));
      wire+=arr(14,j=>box(left+11*j,y+(i?18:-22),q(1+rnd()*9),4,a));
    }
    for(let i=0;i<12;i++){
      const y=q(196+(rnd()-.5)*300),x=q(900+sign*(160+rnd()*390));
      wire+=line('M'+x+' '+y+'h'+q(sign*85*rnd()),i%2?a:f,rnd()*2.5+.3,.42);
    }
  }
  sparks+=arr(1150,i=>{
    const x=q(rnd()*1800),y=q(rnd()*420);
    return line("M"+x+" "+y+"l"+q((i%11?1:9)*rnd()+.4)+" -0.7",i%3?a:f,.3+1.2*rnd(),.24+rnd()*.68);
  });
  out("far"+k,1800,420,wire);
  out("near"+k,1800,420,sparks);
}
out("fade",500,360,'<defs><linearGradient id="g"><stop stop-color="#080809"/><stop offset=".42" stop-color="#080809" stop-opacity=".88"/><stop offset="1" stop-color="#080809" stop-opacity="0"/></linearGradient></defs>'+box(0,0,500,360,"url(#g)"));
out("shade",500,360,'<defs><linearGradient id="g"><stop stop-color="#080809" stop-opacity="0"/><stop offset=".62" stop-color="#080809" stop-opacity=".9"/><stop offset="1" stop-color="#080809"/></linearGradient></defs>'+box(0,0,500,360,"url(#g)"));
out("bars",16,16,line("M1 5H15M1 11H15","white",1.8));
// Scale, hubs, guide marks, protect tabs, capstan holes, translucent tape and a pair of calibrated windows.
for (const [k,[a,b,c,d,e,f]] of palettes.entries()){
 let tape='<defs>'+grad("rim",["#838393","#292837","#4b4859","#14131f"])+grad("shell",["#303031","#181819","#09090a"])+grad("label",[a,b])+grad("glass",["#070716","#343441","#11111b"])+rad("spool",["#0d0e18","#181926","#424356","#151526"])+
    grad("steel",["#d7d6cf","#595868","#262637"])+'</defs>';
 tape+=box(0,0,316,152,"url(#rim)",10)+box(1,1,314,150,"url(#shell)",9)+box(8,7,300,113,"#080910",6)+box(10,9,296,109,"#443f39",5);
 tape+=box(12,11,292,37,"#171717",4)+box(12,49,292,67,"url(#label)",3);
 tape+=box(17,15,26,26,"#0b0c13",2)+path("M21 37L27 19H33L39 37H34L33 33H27L26 37ZM28 29H32L30 23Z",a,'fill-rule="evenodd"');
 tape+=arr(5,i=>path('M'+(261+7*i)+' 16h5l-9 24h-5Z',i===4?"#504c49":a));
 tape+=arr(4,i=>box(12,53+4*i,292,2.4,"#0c0c0c"));
 tape+=box(46,51,224,58,"#070815",29)+box(48,53,220,54,"url(#rim)",27)+box(49,54,218,52,"#11101a",26);
 tape+=box(109,63,98,34,"url(#glass)",4)+path("M110 65H145Q149 80 145 95H110ZM206 65H185Q181 80 185 95H206Z","#070711");
 tape+=path("M149 65H167L153 95H135ZM172 65H179L165 95H158Z","#ffffff",'opacity=".10"');
 tape+=arr(19,i=>box(113+i*5,76,1,i%3===0?10:5,"#dfdeda"))+box(157,59,2,43,a);
 for(const x of [77,239])tape+=circle(x,80,24,"url(#spool)")+circle(x,80,21,"#14141d")+circle(x,80,8,"#050511");
 tape+=arr(5,i=>line("M"+(12+i*4)+" 78v31M"+(288+i*4)+" 78v31","#191424",1.8));
 tape+=path("M52 151L65 124H251L264 151Z","url(#shell)",stroke("#60616d",.8));
 for(const x of [12,304,98,218,158]){
  const y=x===158?130:139;
  tape+=circle(x,y,5,x===12||x===304||x===158?"url(#steel)":"#04040c")+line('M'+(x-2)+' '+(y-2)+'l4 4m-4 0l4 -4',"#10121d",1.25);
 }
 tape+=box(124,135,10,8,"#080809",2)+box(182,135,10,8,"#080809",2);
 tape+=arr(8,i=>line("M26 "+(124+i*2.7)+"h25M265 "+(124+i*2.7)+"h25","#494958",.8));
 tape+=arr(580,i=>line("M"+q(316*rnd())+" "+q(152*rnd())+"h"+q(.4+7*rnd()),i%3?"#000":"#ebe7da",.55,.2));
 out("tape"+k,316,152,tape);
}
// Shown until a folder's own cover is ready, see cover.js.
out("spare",64,64,box(0,0,64,64,"#1b1918")+arr(4,i=>circle(32,32,30-8*i,"none",stroke("#e7e1d5",4))));
out("preview",144,92,box(0,0,144,92,"#101010",5)+box(2,2,140,25,"#271811",4)+
line("M20 14H124","#ef6237",1)+circle(72,14,11,"#0b0c0d",stroke("#fd7438",1.8))+circle(72,14,3,"#ff9f51")+
box(6,33,35,17,"#783022",2)+circle(14,42,5,"#090908")+circle(32,42,5,"#090908")+
arr(4,i=>box(5,56+8*i,5,5,"#d7533e")+box(13,57+8*i,28,2,"#888784"))+box(49,32,90,54,"#161616",3)+line("M56 40h27M56 46h56M56 52h42","#dfdddd",2)+line("M56 59h7","#ff5328",2));
