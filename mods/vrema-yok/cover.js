// Sleeves for folders added to the setlist. Same folder, same sleeve. Pure: main.js saves the result.
const inks=["#f66c3e","#e2ded3","#c5d048","#79bbcc","#e74b2a","#d9a441","#9d8fd1","#6fc3a0"];
const dark="#1b1918";
const arr=(n,f)=>Array.from({length:n},(_,i)=>f(i)).join("");
const box=(x,y,w,h,c)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}"/>`;
const circle=(x,y,r,c)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`;
const ring=(x,y,r,c,w)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="${c}" stroke-width="${w}"/>`;
const path=(d,c)=>`<path d="${d}" fill="${c}"/>`;
const line=(d,c,w)=>`<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}"/>`;
const turn=(a,s)=>`<g transform="rotate(${a} 32 32)">${s}</g>`;

// Each takes the ink and a variation from 0 to 3.
const motifs={
  aperture:(p,v)=>circle(32,32,29,p)+arr(6,i=>turn(60*i+v*8,line("M32 19L58 23",dark,3)))+circle(32,32,11,dark)+circle(36,28,3,p),
  wall:(p,v)=>[[4,4,26,34],[4,42,26,18],[34,4,26,18],[34,26,26,34]].map((r,i)=>box(...r,i===v?"#f4efe4":p)).join(""),
  levels:(p,v)=>arr(7,i=>{const h=12+(i*17+v*13)%44;return box(4+i*8.3,32-h/2,5,h,p);}),
  pad:(p,v)=>box(24,6,16,52,p)+box(6,24,52,16,p)+circle(32,32,5+v,dark),
  prompt:(p,v)=>line("M10 14L30 32L10 50",p,8)+box(34,46,20,7,v%2?p:"#f4efe4"),
  globe:(p,v)=>ring(32,32,27,p,4)+`<ellipse cx="32" cy="32" rx="${10+v*2}" ry="27" fill="none" stroke="${p}" stroke-width="4"/>`+line("M5 32H59",p,4),
  // One half with its folds, mirrored. The gap between the halves is the background.
  brain:p=>{
    const half=circle(23,15,9,p)+circle(13,24,9,p)+circle(12,38,9,p)+circle(22,49,10,p)+box(14,16,16.5,38,p)+
      line("M31 24H24Q19 24 19 18M5 31H14Q20 31 20 36M31 40H25Q20 40 20 47",dark,3);
    const side=`<g clip-path="url(#h)">${half}</g>`;
    return '<clipPath id="h"><path d="M0 0H30.5V64H0Z"/></clipPath>'+side+`<g transform="translate(64) scale(-1 1)">${side}</g>`;
  },
  dots:(p,v)=>arr(4,y=>arr(4,x=>circle(11+x*14,11+y*14,2+(x*3+y*5+v)%5,p))),
  shards:(p,v)=>turn(90*v,path("M0 0H64L0 40Z",p)+path("M64 14V64H10Z",p)),
  moon:(p,v)=>circle(32,32,28,p)+circle(24+v*5,24,20,dark)+circle(50,50,4,"#f4efe4"),
  stairs:(p,v)=>turn(90*v,arr(5,i=>box(4+i*11.5,49-i*11,10,64,p))),
  petals:(p,v)=>arr(5+v,i=>turn(360/(5+v)*i,`<ellipse cx="32" cy="17" rx="7" ry="14" fill="${p}"/>`))+circle(32,32,6,dark),
  beam:(p,v)=>turn(45*v,arr(4,i=>box(-20,6+i*15,104,4+i*2,p)))
};
const themes=[
  [["cam","webcam","lens","video","film"],"aperture"],
  [["board","gallery","photo","image","tumblr","picture"],"wall"],
  [["audio","sound","music","synth","drum","mix","radio"],"levels"],
  [["game","play","arcade"],"pad"],
  [["cli","tool","script","bot","agent","terminal"],"prompt"],
  [["web","site","page","browser","blog"],"globe"],
  [["brain","mind","memory","neuro"],"brain"]
];
const abstract=["dots","shards","moon","stairs","petals","beam"];

export function hash(s){
  let h=2166136261;
  for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);
  h^=h>>>15;h=Math.imul(h,2246822519);
  return (h^h>>>13)>>>0;
}
const folder=path=>path.split("/").filter(Boolean).pop()||"root";

// A word in the folder name picks the subject. Anything else gets an abstract sleeve.
export function motif(path){
  const words=folder(path).toLowerCase().split(/[^a-z]+/);
  return themes.find(([keys])=>words.some(w=>keys.some(k=>w.startsWith(k))))?.[1]||abstract[hash(path)%abstract.length];
}
export function sleeve(path){
  const h=hash(path);
  return '<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 64 64">'+
    box(0,0,64,64,dark)+motifs[motif(path)](inks[(h>>>8)%inks.length],(h>>>16)%4)+'</svg>';
}
export const sleeveFile=path=>"data/vrema-yok/"+(folder(path).toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"")||"cover")+"-"+hash(path).toString(16)+".svg";
