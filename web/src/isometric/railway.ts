import { Container, Graphics, Sprite, Text, Texture } from "pixi.js";
import type { Point } from "../../../src/protocol.js";
import { RAIL_HEIGHT, RAIL_PIERS, RAIL_X, STATIONS, TOWN_SQUARE_HEIGHT } from "../../../src/world/townSquareLayout.js";
import type { RiderView } from "../../../src/world/city/frame.js";
import { trainAt, routeById } from "../../../src/world/city/transit.js";
import { projectWorldPoint } from "./projection.js";

const pitch=3.28;
const ink=0x233048;
const project=(x:number,y:number,z:number)=>projectWorldPoint({x:RAIL_X+x,y},TOWN_SQUARE_HEIGHT,z);
export const trainPoint=(clock:number)=>project(0,trainAt(clock/1000).y,RAIL_HEIGHT+42);

// A stable space on the boarding side keeps the line from reshuffling when
// someone else leaves for a different destination.
export function platformPoint(rider:RiderView) {
  const slot=rider.platformSlot, stop=routeById.get(rider.line)?.from;
  if (slot===undefined || !stop) return;
  const i=slot%11;
  const offset=Math.ceil(i/2)*(i%2 ? 1 : -1)*.75;
  return project(slot<11?1.28:1.68,stop.y+offset,RAIL_HEIGHT+10);
}

// Both end cars have a cab. The shuttle changes ends while stopped and never
// needs a flipped, cropped or teleported sprite to return along the same line.
function coach(cab:-1|0|1, open:boolean) {
  const canvas=document.createElement("canvas");
  canvas.width=156;
  canvas.height=126;
  const ctx=canvas.getContext("2d")!;
  function face(color:string,...points:number[][]) {
    ctx.beginPath();
    for (const [x,y,z] of points) ctx.lineTo(78+(x-y)*32,93+(x+y)*16-z/2);
    ctx.closePath();
    ctx.fillStyle=color;
    ctx.fill();
  }
  const side=(x:number,y:number,l:number,b:number,h:number,c:string)=>
    face(c,[x,y,b],[x,y+l,b],[x,y+l,b+h],[x,y,b+h]);
  const roof=(x:number,y:number,w:number,l:number,z:number,c:string)=>
    face(c,[x,y,z],[x+w,y,z],[x+w,y+l,z],[x,y+l,z]);
  const front=(x:number,w:number,b:number,h:number,c:string)=>
    face(c,[x,1.6,b],[x+w,1.6,b],[x+w,1.6,b+h],[x,1.6,b+h]);
  const outline="#202840";
  side(.47,-1.55,3.1,3,40,outline);
  for (const y of [-1.24,-.94,.94,1.24]) {
    ctx.fillStyle=outline;
    ctx.beginPath(); ctx.arc(78+(.45-y)*32,93+(.45+y)*16-4,5,0,Math.PI*2);ctx.fill();
  }
  side(.56,-1.6,3.2,14,79,outline);
  side(.56,-1.55,3.1,18,72,"#d8e4ed");
  side(.56,-1.55,3.1,21,14,"#2465b0");
  side(.56,-1.55,3.1,36,5,"#23c6c2");
  for (let i=0;i<6;i++) {
    const y=-1.49+i*.5;
    side(.56,y,.46,50,31,outline);
    side(.56,y+.04,.36,53,24,"#31597b");
    side(.56,y+.04,.11,53,24,"#599db1");
    side(.56,y+.04,.36,73,4,"#a0dee0");
    if (i===1 || i===4) {
      side(.56,y-.02,.5,18,67,outline);
      if (!open) {
        side(.56,y+.02,.42,20,63,"#a6c2d2");
        side(.56,y+.05,.36,51,26,"#29526d");
        side(.56,y+.2,.04,19,60,outline);
      } else {
        side(.56,y+.03,.4,21,58,"#5d4845");
        side(.56,y+.03,.4,21,7,"#ffc749");
      }
    }
  }
  front(-.56,1.12,14,79,outline);
  front(-.51,1.02,18,70,cab===1?"#fff5d9":"#5c7692");
  front(-.51,1.02,19,16,"#245ca7");
  if (cab===1) {
    front(-.48,.96,46,36,outline);
    front(-.42,.84,52,25,"#367d98");
    front(-.4,.16,52,25,"#83e4e6");
    for (const x of [-.41,.21]) front(x,.2,32,10,"#ffe372");
    front(-.22,.44,81,6,"#ffae39");
  }
  roof(-.56,-1.6,1.12,3.2,93,outline);
  roof(-.51,-1.55,1.02,3.1,93,"#fff4d8");
  roof(-.44,-1.5,.12,3,93,"#ffffff");
  if (cab===-1) roof(-.48,-1.53,.96,.28,94,"#356485");
  for (const y of [-.94,.38]) {
    roof(-.32,y,.64,.59,94,"#7993ab");
    roof(-.31,y,.58,.54,99,"#c1d2dc");
    for (let i=0;i<4;i++) roof(-.24,y+i*.11,.44,.05,100,"#8194a4");
  }
  const pixels=ctx.getImageData(0,0,156,126);
  for (let i=3;i<pixels.data.length;i+=4) pixels.data[i]=pixels.data[i]>=130?255:0;
  ctx.putImageData(pixels,0,0);
  const texture=Texture.from(canvas);
  texture.source.scaleMode="nearest";
  return texture;
}

export function railway(layer:Container) {
  const piers=layer.addChild(new Graphics());
  const deck=layer.addChild(new Graphics());
  function top(g:Graphics,x:number,y:number,z:number,w:number,l:number,c:number) {
    const p=project(x,y,z);
    g.poly([p.x,p.y,p.x+64*w,p.y+32*w,p.x+64*(w-l),p.y+32*(w+l),p.x-64*l,p.y+32*l]).fill(c);
  }
  function fascia(g:Graphics,x:number,y:number,z:number,l:number,h:number,c:number) {
    const p=project(x,y,z);
    g.poly([p.x,p.y,p.x-64*l,p.y+32*l,p.x-64*l,p.y+32*l+h,p.x,p.y+h]).fill(c);
  }
  for (const y of RAIL_PIERS) {
    const p=project(0,y,0);
    piers.ellipse(p.x,p.y,38,17).fill({color:ink,alpha:.27});
    for (const [w,h,z] of [[52,20,0],[32,RAIL_HEIGHT-32,14],[64,24,RAIL_HEIGHT-44]]) {
      piers.rect(p.x-w/2,p.y-z-h,w,h).fill(ink)
        .rect(p.x-w/2+3,p.y-z-h+3,w-6,h-6).fill(0x807d81)
        .rect(p.x-w/2+3,p.y-z-h+3,w*.37,h-6).fill(0xe1c7a8);
    }
    piers.rect(p.x-13,p.y-67,27,13).fill(0xe5a740);
  }
  const z=RAIL_HEIGHT;
  const length=68;
  fascia(deck,.83,0,z,length,36,ink);
  fascia(deck,.83,0,z-3,length,28,0x536477);
  fascia(deck,.83,0,z-6,length,5,0xe4d7c4);
  fascia(deck,.83,0,z-23,length,4,0x98b2bc);
  top(deck,-.83,0,z,1.66,length,ink);
  top(deck,-.76,0,z,1.52,length,0x807376);
  for (let i=0;i<length;i+=.25) top(deck,-.56,i,z+1,1.12,.13,0x433a45);
  for (const x of [-.42,.32]) {
    top(deck,x,0,z+2,.13,length,ink);
    top(deck,x,0,z+4,.07,length,0xecdfbd);
  }
  for(const y of [.06,65.6]) {
    const stop=project(0,y,z);
    deck.rect(stop.x-34,stop.y-34,68,38).fill(ink);
    for(let i=0;i<5;i++) deck.rect(stop.x-29+i*12,stop.y-27,10,20).fill(i%2?0xffedb5:0xd54b3e);
  }
  const signs:{point:Point;station:typeof STATIONS[number];label:Text}[]=[];
  for (const station of STATIONS) {
    const y=station.y;
    const base=project(0,y,0);
    // A glazed lift connects the platform to the walkable east entrance.
    const lift=project(1,y+.22,0);
    piers.rect(lift.x-34,lift.y-z,68,z).fill(ink);
    piers.rect(lift.x-30,lift.y-z,60,z-4).fill(0x42859a);
    for (let k=0;k<5;k++) {
      piers.rect(lift.x-26,lift.y-44*(k+1),20,37).fill(0x95d8d4);
      piers.rect(lift.x-2,lift.y-44*(k+1),28,37).fill(0x5ea8b1);
    }
    piers.rect(lift.x-25,lift.y-60,50,60).fill(ink)
      .rect(lift.x-21,lift.y-55,19,51).fill(0xbfd5d7).rect(lift.x+2,lift.y-55,19,51).fill(0xbfd5d7);
    // The street entrance and the lift have the same footprint as the hall.
    const front=project(.12,y+1.36,0);
    const wall=(x:number,w:number,h:number,c:number,b=0)=>{
      const a=front.x+64*x, v=front.y+32*x-b;
      piers.poly([a,v,a+64*w,v+32*w,a+64*w,v+32*w-h,a,v-h]).fill(c);
    };
    wall(-1.5,2.93,130,ink);
    wall(-1.45,2.8,116,0xeabb7a);
    fascia(piers,1.55,y-1.32,127,2.68,127,ink);
    fascia(piers,1.55,y-1.26,119,2.56,111,0xd69761);
    for(let k=0;k<6;k++) {
      wall(-1.38+.45*k,.37,78,ink,16);
      wall(-1.34+.45*k,.29,68,0x81cdc3,21);
      fascia(piers,1.55,y-1.2+.4*k,95,.31,83,ink);
      fascia(piers,1.55,y-1.16+.4*k,89,.23,72,0x5497a1);
    }
    fascia(piers,1.55,y-.52,94,1,94,ink);
    for(const offset of [-.45,.01]) fascia(piers,1.56,y+offset,86,.39,82,0xbde7ce);
    top(piers,1.56,y-.56,4,.74,1.1,0xffc24d);
    top(piers,1.56,y-.83,95,.56,1.66,0x216061);
    fascia(piers,2.12,y-.83,95,1.66,12,0xeebe57);
    top(piers,-1.52,y-1.54,129,3.2,3.08,ink);
    top(piers,-1.43,y-1.48,132,3.01,2.94,0x338781);
    for(let j=0;j<8;j++) top(piers,-1.4,y-1.4+j*.36,136,2.94,.12,0x7cc8b7);
    top(deck,-1.77,y-4.4,z+8,1.1,8.8,0xe7ca9c);
    top(deck,.68,y-4.4,z+8,1.18,8.8,0xf6ddb1);
    fascia(deck,1.86,y-4.4,z+8,8.8,40,ink);
    fascia(deck,1.86,y-4.4,z+5,8.8,31,0x237580);
    top(deck,.76,y-4.38,z+9,.12,8.76,0xffab35);
    for (let j=-4;j<=4;j++) {
      top(deck,.9,y+j,z+10,.94,.04,0xb98670);
      const post=project(-1.5,y+j,z+8);
      deck.rect(post.x-5,post.y-92,10,92).fill(ink).rect(post.x-3,post.y-88,4,84).fill(0xffd49a);
    }
    for (let j=0;j<8;j++) {
      top(deck,-2,y+j-4,z+99,1.55,1,ink);
      top(deck,-1.95,y+j-3.96,z+100,1.43,.91,0x61c3cd);
      top(deck,-1.78,y+j-3.96,z+101,.29,.91,0xb9f1e4);
    }
    for (const j of [-4.2,4.2]) {
      const pole=project(1.6,y+j,z+10);
      deck.rect(pole.x-4,pole.y-90,8,90).fill(ink)
        .rect(pole.x-12,pole.y-103,24,20).fill(ink)
        .rect(pole.x-8,pole.y-99,16,12).fill(0xffe9ac);
    }
    const point=project(1.98,y,z-18);
    layer.addChild(new Graphics().roundRect(point.x-161,point.y-32,322,64,7).fill(ink)
      .stroke({width:4,color:0xffde86}));
    const label=layer.addChild(new Text({text:station.name,style:{fill:0xfff9dd,fontFamily:"system-ui",fontSize:30,fontWeight:"bold"}}));
    label.anchor.set(.5);label.position.copyFrom(point);
    signs.push({station,point,label});
    const arrival=layer.addChild(new Text({text:"▲",style:{fontSize:26,fill:0xffef8c,stroke:{width:5,color:ink}}}));
    arrival.position.set(base.x+106,base.y+16);
  }
  const coaches=([-1,0,1] as const).map(index=>{
    const frames=[coach(index,false),coach(index,true)];
    const sprite=layer.addChild(new Sprite(frames[0]));
    sprite.anchor.set(.5,93/126);
    sprite.scale.set(2);
    return {index,frames,sprite};
  });
  const platform=layer.addChild(new Container());
  platform.sortableChildren=true;
  let center=project(0,33,z);
  return {
    platform,
    pick(p:Point) {
      for (const {station,point} of signs) {
        const lift=project(1,station.y+.22,0);
        if (Math.abs(p.x-lift.x)<148 && p.y>lift.y-156 && p.y<lift.y+38 ||
          Math.abs(p.x-point.x)<163 && Math.abs(p.y-point.y)<36 ||
          Math.abs(p.x-lift.x)<36 && p.y<=lift.y && p.y>=lift.y-z) return {tile:station,sprite:"station"};
      }
      const dx=p.x-center.x;
      if (Math.abs(dx)<351 && Math.abs(p.y-center.y+dx*.5+46)<82) return {tile:STATIONS[1],sprite:"train"};
      const rail=project(0,0,z);
      const y=(rail.x-p.x)/64;
      if (y>=0 && y<=68 && Math.abs(p.y-rail.y-32*y)<68) {
        const nearest=STATIONS.reduce((a,b)=>Math.abs(a.y-y)<Math.abs(b.y-y)?a:b);
        return {tile:nearest,sprite:"station"};
      }
    },
    update(clock:number) {
      const train=trainAt(clock/1000);
      center=project(0,train.y,z);
      for (const {sprite,frames,index} of coaches) {
        sprite.position.copyFrom(project(0,train.y+pitch*index,z));
        sprite.texture=frames[train.doors?1:0];
      }
    }
  };
}
