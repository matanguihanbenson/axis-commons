import {Container,Sprite,Text,Texture} from "pixi.js";
import {rampPoint} from "../../../src/world/city/voyage.js";
import {airService} from "../../../src/world/city/airService.js";
import {TOWN_SQUARE_HEIGHT} from "../../../src/world/townSquareLayout.js";
import {projectWorldPoint} from "./projection.js";
import {fixedInk,ellipse} from "./ink.js";
import {transportArt} from "./vehicleKit.js";
import {facingRow} from "./wardrobe.js";
import type {loadDolls} from "./dolls.js";

const ink=0x1a334d,pearl=0xfff7dc,silver=0xa4b7c6,gold=0xffc553;
export function airfield(parent:Container,city:string,dolls:Awaited<ReturnType<typeof loadDolls>>) {
  const root=parent.addChild(new Container());
  root.enableRenderGroup();
  const g=root.addChild(fixedInk());
  const point=(x:number,y:number,z=0)=>projectWorldPoint(rampPoint(city,x,y),TOWN_SQUARE_HEIGHT,z);
  const at=(x:number,y:number,z=0)=>{const p=point(x,y,z);return [p.x,p.y] as const;};
  const slab=(x:number,y:number,w:number,d:number,c:number,h=0)=>
    g.poly([...at(x,y,h),...at(x+w,y,h),...at(x+w,y+d,h),...at(x,y+d,h)]).fill(c);
  const wall=(x:number,y:number,w:number,d:number,h:number,l:number,c:number)=>
    g.poly([...at(x,y,h),...at(x+w,y+d,h),...at(x+w,y+d,l),...at(x,y,l)]).fill(c);
  const box=(x:number,y:number,w:number,d:number,h:number,l:number,c:number,roof=pearl)=>{
    wall(x,y+d,w,0,h,l,c);wall(x+w,y,0,d,h,l,0x36526b);slab(x,y,w,d,roof,l);
  };
  function title(text:string,x:number,y:number,z:number,size=34){
    const board=root.addChild(new Text({text,style:{fontFamily:"system-ui",fontWeight:"900",fontSize:size,fill:pearl,letterSpacing:3}}));
    board.position.copyFrom(point(x,y,z));board.anchor.set(.5);board.skew.y=Math.atan(.5);
  }
  slab(-68,-56,136,51,0x295667);slab(-67.7,-55.7,135.4,50.4,0x92aeb3,7);
  slab(-67,-55,134,49,0x83a678,8);
  // Two raised pedestrian and service lanes join the north-shore runway
  // apron to the island's public street at the airport entrance.
  slab(-9,-8,18,14,0x344657,10);slab(-8.35,-7.65,16.7,13.3,0x505b68,12);
  for(const x of [-8.1,7.85]) {
    slab(x,-7.8,.24,13.45,0x253b4c,35);
    slab(x+.03,-7.7,.13,13.25,0x84afbb,38);
    for(let y=-7;y<5;y+=2) g.circle(...at(x+.1,y,43),7).fill(gold);
  }
  for(let y=-7;y<5;y+=2.4) slab(-.13,y, .26,1.05,pearl,15);
  slab(-65,-38,129,31,0x8794a0,9);
  slab(-65,-50,130,8,0x374556,10);
  for(const y of [-49.75,-42.42]) {
    slab(-64,y,128,.12,pearl,11);
    for(let x=-64;x<=64;x+=2) g.circle(...at(x,y,15),5).fill(0xfafdeb);
  }
  for(let x=-57;x<58;x+=3) slab(x,-46,1.7,.1,pearl,11);
  for(const x of [-63,60]) for(let i=0;i<12;i++) slab(x,-49.1+i*.52,3,.32,pearl,11);
  for(const x of [-54,51]) for(const y of [-48.6,-44.3]) slab(x,y,3,.88,pearl,12);
  title("09",-58,-46,13,64);title("27",58,-46,13,64);
  for(const x of [-57,59]) {
    slab(x-2.2,-42,4.4,13,0x505967,10);
    slab(x,-46,.11,15,gold,12);
  }
  for(const y of [-35,-31]){
    slab(-59,y-1.92,120,3.84,0x505967,10);
    slab(-57,y,116,.09,gold,11);
    for(let x=-58;x<=60;x+=3) g.circle(...at(x,y-1.73,12),5).fill(0x72cbff);
  }
  slab(-46,-16,92,5,0xa9bcc5,12);
  for(let i=0;i<11;i++){
    const x=-39+i*8;
    for(const side of [-1,1]) slab(x+side*3.8,-27,.056,10,pearl,13);
    slab(x,-35,.087,15,gold,13);slab(x-1,-21,2,.14,gold,13);
    box(x-1.55,-19,1.22,5,48,114,0x396e88);
    box(x-1.94,-19.2,1.98,1.62,40,118,0x3b6578);
    for(let j=0;j<5;j++) wall(x-.31,-18+j*.8,0,.14,50,114,0xbbd3dc);
    wall(x-1.9,-17.55,1.96,0,62,111,ink);
    title("G"+(i+1),x-.94,-17.44,88,22);
  }
  for(const x of [-62,47,55]) {
    box(x,-16,7.6,6,12,208,silver);
    wall(x+.35,-10,6.9,0,12,166,ink);
    for(let i=0;i<6;i++) wall(x+.5+i*1.1,-10,1.02,0,20,159,0x5a7283);
    slab(x+.3,-15,7,.32,0x6895a7,209);
  }
  slab(48,-23,8,8,0x344960,15);
  g.ellipse(...at(52,-19,18),254,127).stroke({width:10,color:pearl});
  title("H",52,-19,23,124);
  // A low concourse links the piers to a vaulted, glazed arrivals hall.
  box(-44,-15,88,3,12,110,0x4a93ac);
  for(let x=-44;x<44;x++) wall(x,-12,.06,0,12,110,ink);
  slab(-2.7,-7,5.4,7.7,0x345267);
  slab(-2.5,-7,5,7.7,0xd9d4c0,11);
  for(const x of [-2.54,2.4]) {
    slab(x,-7,.14,7.7,pearl,49);
    for(let y=-7;y<1;y++) {
      wall(x,y,.12,0,0,50,ink);
      g.circle(...at(x,y,55),6).fill(gold);
    }
  }
  box(-16,-13,32,6.7,12,224,0x246783);
  for(let x=-16;x<16;x++) {
    const c=[0x458faf,0x63bdd0,0x4396b1,0x397fa0][(x+16)%4];
    for(const bottom of [18,115]) {
      wall(x+.028,-6.28,.94,0,bottom,bottom+86,c);
      wall(x+.08,-6.27,.087,0,bottom+8,bottom+80,0x92dbde);
    }
    wall(x,-6.25,.052,0,12,211,ink);
    if(x%4===0) box(x,-6.23,.19,.22,10,213,pearl);
  }
  wall(-16,-6.2,32,0,101,116,ink);
  wall(-16,-6.19,32,0,198,231,pearl);
  for(let x=-16;x<16;x+=4) {
    const h=(u:number)=>231+59*Math.sin(Math.PI*u);
    for(let i=0;i<12;i++) {
      const a=i/12,b=(i+1)/12;
      const panel=(y:number,d:number,c:number)=>g.poly([...at(x+4*a,y,h(a)),...at(x+4*b,y,h(b)),
        ...at(x+4*b,y+d,h(b)),...at(x+4*a,y+d,h(a))]).fill(c);
      wall(x+4*a,-6.22,4/12+.01,0,225,h(a),0x8dbbc8);
      panel(-13.3,7.25,i%3===1?0xcadddd:pearl);
      panel(-12.8,5.8,[0x43819b,0x5eb1c6,0x9cdae0][Math.floor(i/4)]);
      panel(-10.38,.12,pearl);
      panel(-6.35,.24,ink);
    }
  }
  box(-4,-6.5,8,1.68,115,132,ink);
  wall(-4,-4.82,8,0,90,149,0x184060);
  title("ISLAND AIR   /   T1",0,-4.8,120,33);
  for(const x of [-3.92,-1.69,1.61,3.84]) box(x,-5.1,.16,.21,9,117,pearl);
  for(let j=0;j<4;j++) slab(-1.55,-5.6+j*.34,3.1,.35,j%2?0xc1bdae:pearl,24-4*j);
  for(const x of [-11,9,-6,4]) {
    box(x,-6,2,.78,10,33,pearl,0x438454);
    for(let i=0;i<6;i++) g.circle(...at(x+.17+i*.33,-5.6,46),19).fill(i%2?0x69aa5c:0x8ab85b);
  }
  box(-20,-10,2,2,15,468,silver);
  box(-21,-11,4,4,410,455,ink);
  box(-20.8,-10.8,3.6,3.6,455,554,0x318998);
  for(let j=0;j<7;j++) wall(-20.8+j*.53,-7.17,.08,0,460,555,ink);
  box(-21,-11,4,4,554,587,0x456474);
  g.rect(point(-19,-9).x-5,point(-19,-9,721).y,10,145).fill(ink);
  const beacon=root.addChild(ellipse(15,15,0xff5343,1));
  beacon.position.copyFrom(point(-19,-9,722));
  function place(t:Texture,w:number,x:number,y:number,h=12) {
    const spr=root.addChild(new Sprite(t));spr.anchor.set(.5,.63);spr.scale.set(w/t.width);
    spr.position.copyFrom(point(x,y,h));return spr;
  }
  for(let i=4;i<11;i++) {
    if(i>=6&&i<=9) continue;
    const jet=i>4;
    place(transportArt(jet?"jet":"flight",-Math.PI/2,i%2?0x9f4143:0x226a8a),jet?490:715,i*8-39,-22);
  }
  for(let i=0;i<4;i++) place(transportArt("jet",-Math.PI/2,0x295370),430,-63+i*5,-20);
  place(transportArt("helicopter",.36),304,58,-22);
  const flights=Array.from({length:4},()=>place(Texture.EMPTY,1,0,0));
  const staff=Array.from({length:24},()=>place(Texture.EMPTY,1,0,0));
  return (clock:number,placeId:string)=>{
    beacon.visible=clock%1200<620;
    for(const [i,spr] of flights.entries()) {
      const p=airService(i,clock);
      spr.visible=p.place===placeId;
      if(!spr.visible) continue;
      spr.position.copyFrom(projectWorldPoint(p,TOWN_SQUARE_HEIGHT,p.z+12));
      spr.texture=transportArt("flight",p.heading,[0x2366ae,0x258470,0xd45335,0x7d4785][i]);
      spr.scale.set(718/spr.texture.width);
    }
    for(const [i,spr] of staff.entries()) {
      const phase=(clock/1000+i*4.36)%16,sign=phase<8?1:-1;
      const gate=i%2,x=i<6?(gate?-6:0)-1+Math.abs(8-phase)*.68:-41+(i%11)*8+Math.abs(8-phase)*.5;
      spr.texture=dolls("air/"+i,i%3?"cashier":"police",facingRow(-sign,-sign),Math.floor(clock/135+i)%6);
      spr.scale.set(78/spr.texture.width);spr.anchor.y=1;
      spr.position.copyFrom(point(x,i<6?-5.78+(i%3)*.4:-16.7-(i%3)*.44,14));
    }
  };
}
