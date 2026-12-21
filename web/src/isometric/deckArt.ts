import {Container, Graphics, Text} from "pixi.js";
import {bays,ramp,manoeuvreMs,type GarageView} from "../../../src/world/city/decks.js";
import {paintFor} from "./motorArt.js";

const ink=0x18283b, gold=0xffcc68, mint=0x61e4c2, white=0xfff6d8;
const pixel=(tile:number)=>tile*48+24;
function label(root:Container,text:string,x:number,y:number,color=white,size=17) {
  const t=root.addChild(new Text({text,style:{fontFamily:"monospace",fontWeight:"bold",fontSize:size,fill:color}}));
  t.anchor.set(.5);t.position.set(x,y);return t;
}

function overhead(root:Container,model:number) {
  const body=root.addChild(new Container());
  const g=body.addChild(new Graphics());
  const type=model%8;
  const paint=parseInt(paintFor(model).slice(1),16);
  const length=[37,42,46,44,39,47,48,34][type];
  const box=(x:number,y:number,w:number,h:number,c:number)=>g.rect(x,y,w,h).fill(c);
  box(-length+4,-22,length*2-8,44,ink);
  for(const y of [-23,17]) for(const x of [-length+10,length-23]) box(x,y,14,6,0x0d1929);
  box(-length,-17,2*length,34,ink);
  box(-length+3,-15,length*2-6,30,paint);
  box(-length+6,-19,length*2-12,38,paint);
  box(-length+8,-18,length*2-16,3,white);
  for(const y of [-15,8]) {
    box(length-4,y,4,7,0xfff2bc);box(-length,y,4,7,0xff695b);
    box(9,y<0?-24:19,6,5,paint);
  }
  const rear=type===6?-10:type===4?-22:-length+8;
  box(rear,-16,21-rear,32,ink);
  box(rear+3,-13,15-rear,26,0x42718b);
  box(rear+8,-13,1-rear,26,paint);
  box(rear+10,-12,-rear-3,3,0xe2faff);
  box(13,-12,3,22,0x8dd2e0);
  if(type===6) box(-length+6,-13,29,26,0x354453);
  return body;
}

export function deckArt(member:string) {
  const root=new Container();
  root.visible=false;
  const floor=root.addChild(new Graphics());
  const box=(x:number,y:number,w:number,h:number,color:number)=>floor.rect(x,y,w,h).fill(color);
  box(-2500,-1800,5720,4100,0x101d30);
  box(-8,-10,736,552,0x25374e);
  box(0,0,720,528,0x40556a);
  for(let y=1;y<10;y++) for(let x=1;x<=13;x++) {
    box(48*x,48*y,47,47,(x+y)%3===0?0x50657a:0x4c6176);
    box(x*48+7+(y*17+x*7)%32,y*48+8+(x*11)%30,4,2,0x455b71);
  }
  box(47,48,98,432,0x286260);
  box(140,48,5,432,mint);
  box(0,0,720,43,0x1d334d);
  box(0,39,720,6,mint);
  box(0,483,720,45,0x213750);
  box(0,484,720,5,gold);
  for(const x of [120,432]) for(const y of [72,456]) {
    box(x-20,y-34,40,61,ink);
    box(x-17,y-33,34,56,0x8698a4);
    box(x-17,y-12,34,14,gold);
    box(x+8,y-33,9,56,0x5a7087);
    box(x-17,y-33,34,7,0xd5e1dd);
  }
  for(const x of [208,352,496]) for(const y of [11,503]) {
    box(x-41,y-4,82,17,ink);
    box(x-36,y,72,8,0xb2eaff);
    box(x-32,y+1,64,4,0xffffff);
  }
  label(root,"B1",56,20,mint,29);
  label(root,"PARKING",620,20);
  label(root,"LIFT",63,174,mint,19);
  box(6,198,45,108,ink);
  for(const y of [203,253]) {box(11,y,35,47,0x829dae);box(14,y+3,6,41,0xc6dbda);}
  for(let i=0;i<8;i++) box(55,204+i*15,62,6,0x48877f);
  box(11,335,40,61,ink);box(17,342,28,19,mint);box(21,370,20,5,gold);
  label(root,"KEYS",87,370,gold,16);
  box(576,192,144,144,ink);
  for(let i=0;i<8;i++) {
    box(582+i*17,201,11,126,0x36475d);
    for(const y of [188,332]) box(578+i*18,y,10,9,gold);
  }
  label(root,"RAMP",640,166,gold);
  for(let i=0;i<3;i++) {
    const x=602+38*i;
    floor.poly([x,246,x+16,264,x,282,x+7,282,x+23,264,x+7,246]).fill(0xb69b68);
  }
  // Recessed service lockers and overhead pipe runs sit outside the walkable aisle.
  for(const y of [69,381]) {
    box(678,y,33,76,ink);
    box(681,y+3,27,68,0x7793a4);
    box(685,y+9,19,26,0x37485f);
    for(let j=0;j<4;j++) box(687,y+11+j*6,15,2,0xb8d2d4);
    box(685,y+49,9,10,0xff8568);
    box(696,y+49,8,10,mint);
    box(665,y,6,76,0x29354b);
    box(665,y,3,76,0x94bfcb);
  }
  for(const y of [4,513]) {
    box(78,y,73,6,0x42647b);box(78,y,73,2,0x80aab3);
    for(const x of [84,111,138]) box(x,y-2,5,10,ink);
  }
  const indicators=root.addChild(new Graphics());
  let occupied=-1;
  for(let i=0;i<3;i++) {
    const x=236+i*120;
    floor.poly([x-19,259,x+4,259,x+4,250,x+22,264,x+4,278,x+4,269,x-19,269]).fill(0x93abb5);
  }
  bays.forEach((p,i)=>{
    const x=pixel(p.x),y=pixel(p.y),s=i<3?-1:1;
    box(x-49,y-64,98,128,0x394e64);
    for(const a of [-51,47]) box(x+a,y-65,4,130,0xdce2d5);
    box(x-51,y+s*64,102,4,0xdce2d5);
    box(x-28,y+s*55,56,6,ink);
    for(let j=0;j<4;j++) box(x-27+j*14,y+s*55,8,6,gold);
    label(root,"0"+(i+1),x,y-s*82,i<3?mint:gold,21);
  });
  const cars=new Map<string,{root:Container;body:Container}>();
  function update(view:GarageView,now:number) {
    const mask=view.vehicles.reduce((n,v)=>n|1<<v.bay,0) |
      (view.reserved??[]).reduce((n,i)=>n|1<<i,0);
    if(occupied!==mask) {
      occupied=mask;
      indicators.clear();
      for(const [i,p] of bays.entries()) {
        const x=pixel(p.x)+32,y=pixel(p.y)+(i<3?82:-82);
        indicators.rect(x-7,y-7,14,14).fill(ink).rect(x-4,y-4,8,8).fill(mask&(1<<i)?0xff806f:mint);
      }
    }
    for(const [id,c] of cars) if(!view.vehicles.some(v=>v.owner===id)) {
      c.root.destroy({children:true});cars.delete(id);
    }
    for(const v of view.vehicles) {
      let c=cars.get(v.owner);
      if(!c) {
        const group=root.addChild(new Container());
        const body=overhead(group,v.model);
        const tag=label(group,v.owner===member?"MY CAR":v.owner.startsWith("driver/")?"RESIDENT":v.owner,0,-53,v.owner===member?mint:white,15);
        tag.style.stroke={color:ink,width:4};
        c={root:group,body};cars.set(v.owner,c);
      }
      const p=bays[v.bay];
      const t=Math.min(1,Math.max(0,(now-v.started)/manoeuvreMs));
      const u=v.phase==="arrived"?1:v.phase==="exiting"?t:v.phase==="parking"?1-t:0;
      const f=u*u*(3-2*u);
      // Leave the bay along its centre, round into the aisle, then climb the ramp.
      const a=Math.min(1,f/.48),b=Math.max(0,(f-.22)/.78);
      const x=p.x+(ramp.x-p.x)*b*b*(2-b);
      const y=p.y+(ramp.y-p.y)*a*(1+a-a*a);
      c.root.position.set(pixel(x),pixel(y));
      const angle=Math.min(1,Math.max(0,(f-.22)/.26));
      c.body.rotation=(p.y<5?1:-1)*Math.PI/2*(1-angle);
    }
  }
  return {root,update};
}
