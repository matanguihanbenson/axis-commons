import {Container,Graphics,Sprite,Texture} from "pixi.js";
import {channelLength,roadHeight} from "../../../src/world/city/tunnel.js";
import {marineFrame,type Species} from "./marine.js";

type XY=[number,number];
const tau=Math.PI*2;
let plume:Texture|undefined;
function seafloor() {
  if(plume) return plume;
  const c=document.createElement("canvas");c.width=512;c.height=256;
  const g=c.getContext("2d")!;
  g.translate(256,128);g.scale(2,1);
  const halo=g.createRadialGradient(0,0,0,0,0,128);
  halo.addColorStop(0,"rgba(255,255,255,.94)");
  halo.addColorStop(.52,"rgba(255,255,255,.46)");
  halo.addColorStop(1,"rgba(255,255,255,0)");
  g.fillStyle=halo;g.fillRect(-128,-128,256,256);
  plume=Texture.from(c,true);
  return plume;
}
let reef:Texture|undefined;
function reefTexture() {
  if(reef) return reef;
  const c=document.createElement("canvas");c.width=256;c.height=144;
  const g=c.getContext("2d")!;
  const rock=(x:number,y:number,w:number,h:number,color:string)=>{
    g.fillStyle=color;g.beginPath();g.ellipse(x,y,w,h,0,0,tau);g.fill();
  };
  rock(125,103,122,33,"#093f59");
  for(let i=0;i<30;i++) {
    const x=30+i*59%190,y=80+i*43%38,r=7+i*23%21;
    rock(x,y,r,r*.62,"#123e56");rock(x-1,y-4,r*.95,r*.52,"#21647a");
    rock(x-5,y-7,r*.55,r*.22,"#388998");
  }
  for(let i=0;i<36;i++) {
    const x=22+i*41%212,y=78+i*19%43,h=21+i*29%50,w=Math.sin(i)*17;
    g.fillStyle=["#238483","#4bad82","#306f70","#7cc98b"][i%4];
    g.beginPath();g.moveTo(x,y);g.quadraticCurveTo(x+w-12,y-h*.6,x+w,y-h);
    g.quadraticCurveTo(x+w+9,y-h*.55,x+3,y);g.fill();
  }
  const branch=(x:number,y:number,a:number,r:number,level:number)=>{
    const u=x+r*Math.sin(a),v=y-r*Math.cos(a);
    g.lineCap="round";g.lineWidth=level*1.5+1;
    g.strokeStyle=["#ffd59a","#fc987c","#f27a75","#cf586d","#aa485f"][level];
    g.beginPath();g.moveTo(x,y);g.lineTo(u,v);g.stroke();
    if(level) for(const side of [-1,1]) branch(u,v,a+side*.48,r*.76,level-1);
  };
  branch(72,116,.1,24,4);branch(202,107,-.23,17,3);
  for(let i=0;i<18;i++) {
    const x=45+(31*i)%160,y=110+13*i%17;
    rock(x,y,5,3,"#683962");rock(x,y-4,5,3,"#dd8da4");rock(x,y-5,3,1.5,"#7d456b");
  }
  reef=Texture.from(c,true);reef.source.scaleMode="nearest";return reef;
}

// Every rib, stripe and reef is fixed to the channel, never to the camera.
// Build once for a heading; only move the two layers and the swimmers.
export function* glassRoad(back:Container,front:Container,heading:number) {
  const dx=Math.round(Math.cos(heading)),dy=Math.round(Math.sin(heading));
  const pt=(s:number,b:number,z=0):XY=>[64*((dx-dy)*s-(dy+dx)*b),32*((dx+dy)*s+(dx-dy)*b)-z];
  const g=back.addChild(new Graphics());
  const quad=(layer:Graphics,a:number,b:number,c:number,d:number,z:number,endZ:number,color:number,alpha=1)=>
    layer.poly([...pt(a,b,z),...pt(c,b,endZ),...pt(c,d,endZ),...pt(a,d,z)]).fill({color,alpha});
  const line=(layer:Graphics,a:XY,b:XY,width:number,color:number,alpha=1)=>
    layer.moveTo(...a).lineTo(...b).stroke({width,color,alpha});
  const len=channelLength;
  quad(g,0,-100,len,100,0,0,0x0b536a);
  for(let i=0;i<10;i++){
    quad(g,i,-88,len-i,88,0,0,0x01253f,.09);
    for(const s of [i,len-i]) line(g,pt(s,-84),pt(s,84),3,0x79e6dd,.09);
  }
  let seed=837;
  const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  for(let i=0;i<158;i++) {
    if(i%25===0) yield;
    const s=7+rnd()*(len-14),b=(i%2?-1:1)*(4+rnd()*30);
    const p=pt(s,b,roadHeight(s)-130);
    const shoal=back.addChild(new Sprite(seafloor()));
    shoal.anchor.set(.5);
    shoal.tint=[0x209394,0x0b2543,0x033557,0x348782][i%4];
    shoal.alpha=.48+rnd()*.38;
    shoal.position.set(...p);
    shoal.scale.set(1+rnd()*2);
    if(i%4!==1 && i%9!==0) continue;
    const coral=back.addChild(new Sprite(reefTexture()));
    coral.anchor.set(.5,.76);coral.position.set(...p);
    coral.scale.set((i%8===1?-1:1)*(.65+rnd()*1.65),.72+rnd()*.85);
    coral.alpha=.59+rnd()*.37;
    coral.tint=[0x81a9f8,0xc3fcff,0xffc1c2][i%3];
  }
  const road=back.addChild(new Graphics()),glass=front.addChild(new Graphics());
  // Draw whole layers from the foundation up. The vertical face of a
  // slab must never paint over the preceding stretch of pavement.
  const stripe=(b:number,d:number,z:number,color:number,alpha=1)=>{
    const strip:number[]=[];
    for(let s=0;s<=len;s++) strip.push(...pt(s,b,roadHeight(s)+z));
    for(let s=len;s>=0;s--) strip.push(...pt(s,d,roadHeight(s)+z));
    road.poly(strip).fill({color,alpha});
  };
  stripe(-3.65,1.65,-41,0x071f35);
  stripe(-3.65,1.65,-12,0x3a6375);
  stripe(-3.6,1.6,0,0x829fac);
  stripe(-3.35,1.35,1,0x25384a);
  stripe(-3.06,1.06,2,0x364758);
  for(const b of [-3.01,.94]) stripe(b,b+.07,3,0xe7f4dc);
  for(const b of [-3.47,1.4]) {
    stripe(b,b+.09,12,0x0c2c41);
    stripe(b,b+.07,17,0x9ff3fa);
  }
  for(let s=0;s<len;s++) {
    if(s%10===0) yield;
    const h=roadHeight(s),j=roadHeight(s+1);
    if(s%4<2) quad(road,s,-1.045,s+1,-.955,h+3,j+3,0xffca66);
    quad(glass,s,-3.5,s+1,1.5,h+154,j+154,0x91eef9,.095);
    for(const b of [-3.52,1.52]) {
      line(glass,pt(s,b,h+92),pt(s+1,b,j+92),5,0x8edbdf,.65);
      line(glass,pt(s,b,h+80),pt(s+1,b,j+80),2,0xe3ffff,.74);
    }
    for(const b of [-2.44,-2.14,.6]) line(glass,pt(s,b,h+169),pt(s+1,b,j+169),b===-2.44?13:3,0xd2ffff,.19);
  }
  for(let s=0;s<=len;s+=3.5) {
    const h=roadHeight(s);
    const rim:number[]=[];
    for(let i=0;i<=16;i++) {
      const a=Math.PI*i/16;
      rim.push(...pt(s,-1+2.53*Math.cos(a),h+198*Math.sin(a)));
    }
    glass.poly(rim,false).stroke({width:12,color:0x0c3448,alpha:.68})
      .poly(rim,false).stroke({width:4,color:0x74c6d6,alpha:.92});
    for(const side of [-1,1]) {
      const p=pt(s,side*2.35-1,h+62);
      glass.ellipse(...p,30,16).fill({color:0x87eaf4,alpha:.21})
        .rect(p[0]-9,p[1]-4,18,8).fill(0xfcebbb);
    }
  }
  // A submerged sleeve joins the land-side canopy. It hides the car
  // until it clears the reverse face of either portal.
  for(const end of [0,len]) {
    const to=end?len-1.85:1.85;
    for(let i=0;i<14;i++) {
      const a=i*Math.PI/14,b=(i+1)*Math.PI/14;
      const edge=(s:number,q:number)=>pt(s,-1+2.66*Math.cos(q),212*Math.sin(q));
      glass.poly([...edge(end,a),...edge(end,b),...edge(to,b),...edge(to,a)])
        .fill([0x345360,0x466b78,0x6b94a0,0x81aaba,0x638996,0x466b78,0x345360][Math.floor(i/2)]);
    }
  }
  const veil=front.addChild(new Graphics());
  quad(veil,3,-75,len-3,75,0,0,0x37aaca,.12);
  for(let i=0;i<32;i++) {
    const x=5+rnd()*(len-10),y=rnd()*52-26;
    const [u,v]=pt(x,y);
    const width=30+rnd()*118;
    const k=100+rnd()*280;
    veil.poly([u,v,u+width,v-9,u+width+k*.72,v+k,u+k*.47,v+k])
      .fill({color:0x7afffb,alpha:.018+rnd()*.044});
  }
  for(let i=0;i<660;i++) {
    if(i%55===0) yield;
    const p=pt(4+rnd()*(len-8),rnd()*68-34);
    const w=20+rnd()*140;
    veil.moveTo(...p).lineTo(p[0]+w*.48,p[1]-6).lineTo(p[0]+w,p[1]+1)
      .stroke({width:1+rnd()*3,color:0xa1e8e6,alpha:.14+rnd()*.12});
  }
  const fish:{sprite:Sprite;species:Species;s:number;b:number;speed:number;size:number;phase:number}[]=[];
  for(let i=0;i<34;i++) {
    const s=9+rnd()*(len-18),side=i%2?1:-1,b=side*(6+rnd()*15);
    const species:Species=(["ray","clown","tang","turtle","butterfly","tang"] as const)[i%6];
    const big=species==="ray" || species==="turtle";
    const size=(species==="ray"?2.1:species==="turtle"?1.45:1.01)*(.8+rnd()*.42);
    const speed=big?.19:.39+rnd()*.28;
    for(let j=0;j<(big?1:4);j++){
      const sprite=front.addChild(new Sprite());sprite.anchor.set(.5);
      fish.push({sprite,species,s:s+j*.95,b:b+side*rnd()*2.3,speed,size:size*(1-j*.086),phase:i*1.2+j*.13});
    }
  }
  return (distance:number,time:number,reduced:boolean)=>{
    const [x,y]=pt(distance,0);
    back.position.set(-x,-y+roadHeight(distance));front.position.copyFrom(back.position);
    const t=reduced?0:time;
    veil.alpha=.89+.11*Math.sin(t*.97);
    for(const {sprite,species,s,b,speed,size,phase} of fish) {
      const a=t*speed+phase;
      const u=s+3.9*Math.sin(a),v=b+2*Math.cos(a*.81);
      const [px,py]=pt(u,v,roadHeight(u)*.45+26*Math.sin(a*1.8));
      sprite.visible=Math.abs(px-x)<3200 && Math.abs(py-y)<2300;
      if(!sprite.visible) continue;
      const [vx,vy]=pt(3.9*Math.cos(a),-1.62*Math.sin(a*.81));
      const sign=vx>=0?1:-1;
      sprite.position.set(px,py);
      sprite.texture=marineFrame(species,Math.max(0,t*speed*2.8+phase));
      sprite.rotation=Math.atan2(vy*sign,Math.abs(vx));
      sprite.scale.set(size*sign,size);
      sprite.tint=0xb6f4fc;
    }
  };
}
