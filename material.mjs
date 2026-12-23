// Procedural metal, pitted film, and an anamorphic light leak. No external textures.
import {deflateSync,crc32} from 'node:zlib';
import {writeFileSync} from 'node:fs';
const word=n=>{const b=Buffer.alloc(4);b.writeUInt32BE(n);return b;};
function chunk(tag,data){
 const bytes=Buffer.concat([Buffer.from(tag),data]);
 return Buffer.concat([word(data.length),bytes,word(crc32(bytes))]);
}
const {sin,cos,exp,abs,floor,min,max,pow}=Math;
const scale=1.5,w=1800*scale,h=420*scale;
let state=915114,rand=()=>((state=(1664525*state+1013904223)>>>0)/4294967296);
let values=Float32Array.from({length:1024*1024},()=>rand()-.5);
const n=(x,y)=>values[(x&1023)+((y&1023)<<10)];
function noise(x,y){
 const u=floor(x),v=floor(y);
 let a=x-u,b=y-v;a=a*a*(3-2*a);b=b*b*(3-2*b);
 return (1-b)*((1-a)*n(u,v)+a*n(u+1,v))+b*((1-a)*n(u,v+1)+a*n(u+1,v+1));
}
const col=[
 [[4,4,5],[29,25,23],[97,38,21],[215,53,19],[255,124,52],[255,226,172],[255,251,224]],
 [[3,5,7],[23,28,32],[31,63,77],[52,129,150],[97,203,238],[196,238,254],[246,255,255]],
 [[6,5,6],[28,28,24],[68,72,32],[142,148,37],[216,238,76],[246,248,172],[255,254,245]]
];
const imgs=col.map(()=>Buffer.alloc(h*(3*w+1)));
for(let j=0;j<h;j++){
 const y=j/scale-196,scan=(rand()-.5)*.08+((j%4===1)?-.084:0);
 for(let i=0;i<w;i++){
   const x=i/scale-900,u=abs(x),r=Math.hypot(x,y),theta=Math.atan2(y,x);
   const grain=rand()-.5;
   const cloud=noise(x*.009,y*.009)+.55*noise(x*.019,y*.019)+.27*noise(x*.04,y*.04)+.18*noise(x*.082,y*.082)+.14*noise(x*.18,y*.18);
   const rust=noise(x*.15+cloud*4,y*.13)+.62*noise(x*.55,y*.55)+.31*grain;
   const pits=rust>.41?-.43:rust<-.56?.52:0;
   const grooved=noise(x*.004,y*1.1);
   const anodized=noise(x*.28,y*.004);
   const vignette=exp(-pow(u/555,4));
   const beam=exp(-abs(y)/42)*exp(-u/540);
   const glow=exp(-abs(r-108)/61);
   let a=.28+.4*cloud+.19*grooved+.17*anodized+.29*grain+.19*rust;
   a+=vignette*(.78+cloud+.35*rust+.32*pits+.17*grooved+.11*anodized+.21*grain);
   a+=beam*(2+1.4*cloud)+glow*(2+.9*cloud);
   a+=.9*exp(-abs(y)/4)*vignette;
   // Angled steel baffles and light shining through each opening.
   const b=u+abs(1.5*y)*.43+sin(y*.013)*12;
   if(b>280){
     const z=(b-280)%69;
     a*=z<4?.2:z<6?1.55:z<11?.45:z<12?.82:z<15?.32:.45+.48*(z/69);
     a+=.48*exp(-abs(z-6)/2)*vignette;
   }
   if(r>101 && r<170) a*=(.76+.45*noise(theta*77,1));
   if(r<109){
     const f=theta+.012*r;
     const blade=((f*12/Math.PI)%1+1)%1;
     const ring=t=>exp(-abs(r-t)*2);
     a=.39+.2*rust+.21*grain+.2*cloud+.13*grooved;
     if(r>97)a+=.55*cos(theta+2)+.66+2*ring(107)+2.2*ring(98);
     else if(r>91)a*=.44;
     else if(r>45) a+=(.4+.57*cos(theta*2-1)+.44*rust+.84*(r/91))*blade+(blade>.965?.82:0)+.65*ring(87);
     else a+=1.6*ring(44)+.79*ring(38);
     if(r<34) a=.15+3.9*exp(-r/12)+.4*noise(x/3,y/3)+2.2*ring(29);
     a+=1.5*ring(91)+2.1*ring(47)+.9*ring(52)+3*ring(101);
     a+=1.9*exp(-abs(r-108)/3)+3.8*exp(-abs(y)/2-r/30)+3.8*exp(-r/4);
   }
   a+=scan;
   a=max(0,min(5.999,a));
   const c=floor(a),t=a-c,idx=j*(w*3+1)+1+3*i;
   for(let k=0;k<3;k++){
     for(let l=0;l<3;l++)imgs[k][idx+l]=col[k][c][l]*(1-t)+col[k][c+1][l]*t;
   }
 }
}
imgs.forEach((pixels,i)=>writeFileSync(new URL('./mods/vrema-yok/sky'+i+'.png',import.meta.url),Buffer.concat([
 Buffer.from('89504e470d0a1a0a','hex'),chunk('IHDR',Buffer.concat([word(w),word(h),Buffer.from([8,2,0,0,0])])),
 chunk('IDAT',deflateSync(pixels)),chunk('IEND',Buffer.alloc(0))
])));
