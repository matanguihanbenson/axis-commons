import { fixedInk } from "./ink.js";
import { glow, headlight } from "./nightFX.js";
import { Container, Graphics, Sprite, Text, Texture } from "pixi.js";
import type { Point } from "../../../src/protocol.js";
import { RAIL_HEIGHT, railPiers, STATIONS, TOWN_SQUARE_HEIGHT } from "../../../src/world/townSquareLayout.js";
import type { RiderView } from "../../../src/world/city/frame.js";
import { PLATFORM_MS, railSign, trainAt, routeById, trains } from "../../../src/world/city/transit.js";
import { trackAt, trackLength, railSample, platformSide } from "../../../src/world/city/railPath.js";
import { projectWorldPoint } from "./projection.js";

const pitch=3.28;
const ink=0x233048;
const elevated=(p:Point,z=RAIL_HEIGHT)=>projectWorldPoint(p,TOWN_SQUARE_HEIGHT,z);
export const trainPoint=(clock:number,id="train")=>elevated(trainAt(clock/1000,trains.indexOf(id)),RAIL_HEIGHT+42);
// Riders stay inside the paid concourse until the platform lift opens. Walk
// along the correct side of the station. Reverse that motion on arrival.
export function platformPoint(rider:RiderView,clock:number) {
  const slot=rider.platformSlot,line=routeById.get(rider.line);
  if(slot===undefined || !line) return;
  const exiting=rider.exitAt!==undefined;
  const stop=exiting?line.to:line.from;
  const side=platformSide(stop,railSign(line.from,line.to));
  const elapsed=Math.min(PLATFORM_MS,Math.max(0,clock-(rider.exitAt??rider.liftAt??clock)));
  const t=(exiting?PLATFORM_MS-elapsed:elapsed)/PLATFORM_MS;
  const lift=Math.min(1,t/.64),walk=Math.max(0,(t-.64)/.36);
  const i=slot%10,offset=Math.ceil((i+1)/2)*(i%2?1:-1)*.72;
  const p=elevated({x:stop.x-2+side*(2.08+(slot<10?-.17:.13)*walk),
    y:stop.y+offset*walk+(i%2?.16:-.16)*(1-walk)},10+RAIL_HEIGHT);
  return {...p,side,inLift:lift<1,walking:walk>0 && walk<1,
    direction:Math.sign(offset)*(exiting?-1:1)};
}

function coach(cab:-1|0|1, open:number,angle:number,night:boolean) {
  const canvas=document.createElement("canvas");
  canvas.width=184;
  canvas.height=146;
  const ctx=canvas.getContext("2d",{willReadFrequently:true})!;
  const cos=Math.cos(angle),sin=Math.sin(angle);
  function point(x:number,y:number,z:number):[number,number] {
    const a=x*cos+y*sin,b=y*cos-x*sin;
    return [92+(a-b)*32,100+(a+b)*16-z/2];
  }
  function face(color:string,...points:number[][]) {
    ctx.beginPath();
    for (const [x,y,z] of points) ctx.lineTo(...point(x,y,z));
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
    ctx.beginPath(); ctx.arc(...point(.45,y,8),5,0,Math.PI*2);ctx.fill();
  }
  side(.56,-1.6,3.2,14,79,outline);
  side(.56,-1.55,3.1,18,72,night?"#948689":"#d8e4ed");
  side(.56,-1.55,3.1,21,14,"#2465b0");
  side(.56,-1.55,3.1,36,5,"#23c6c2");
  for (let i=0;i<6;i++) {
    const y=-1.49+i*.5;
    side(.56,y,.46,50,31,outline);
    side(.56,y+.04,.36,53,24,night?"#fff5b5":"#31597b");
    side(.56,y+.04,.11,53,24,night?"#cc9452":"#599db1");
    side(.56,y+.04,.36,73,4,"#a0dee0");
    if (i===1 || i===4) {
      side(.56,y-.02,.5,18,67,outline);
      side(.56,y+.03,.4,21,58,night?"#ffc565":"#5d4845");
      side(.56,y+.03,.4,21,7,"#ffc749");
      for(const sign of [-1,1]) {
        const w=.205*(1-open);
        if(w<.008) continue;
        const edge=y+(sign===1?.44-w:.02);
        side(.56,edge,w,20,63,"#b2bfc0");
        side(.56,edge,w*.88,51,26,night?"#ffdc7c":"#29526d");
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
  roof(-.51,-1.55,1.02,3.1,93,night?"#a39a9d":"#fff4d8");
  roof(-.44,-1.5,.12,3,93,night?"#d7d0c0":"#ffffff");
  if (cab===-1) roof(-.48,-1.53,.96,.28,94,"#356485");
  for (const y of [-.94,.38]) {
    roof(-.32,y,.64,.59,94,"#7993ab");
    roof(-.31,y,.58,.54,99,"#c1d2dc");
    for (let i=0;i<4;i++) roof(-.24,y+i*.11,.44,.05,100,"#8194a4");
  }
  const pixels=ctx.getImageData(0,0,184,146);
  for (let i=3;i<pixels.data.length;i+=4) pixels.data[i]=pixels.data[i]>=130?255:0;
  ctx.putImageData(pixels,0,0);
  const texture=Texture.from(canvas);
  texture.source.scaleMode="nearest";
  return texture;
}


// Each short deck span follows the same curved alignment as the coaches.
// Materialize only spans within the camera's prefetch band.
function drawSpan(start:number,end:number) {
  const art=fixedInk();
  const a=trackAt(start),b=trackAt(end);
  // Only a bend needs half-tile facets. Keep sleepers at their own spacing.
  const straight=Math.abs(Math.hypot(a.x-b.x,a.y-b.y)-(end-start))<1e-7 &&
    a.dx===b.dx && a.dy===b.dy;
  const step=straight?end-start:.5;
  function vertex(s:number,side:number,h:number,track=0) {
    const p=trackAt(s,track);
    return elevated({x:p.x+side*p.dy,y:p.y-side*p.dx},RAIL_HEIGHT+h);
  }
  function quad(a:Point,b:Point,c:Point,d:Point,color:number) {
    art.poly([a.x,a.y,b.x,b.y,c.x,c.y,d.x,d.y]).fill(color);
  }
  for(let s=start;s<end;s+=step) {
    const to=Math.min(s+step,end);
    for(const edge of [-1.51,1.51]) for(const [z,bottom,color] of [[0,-32,ink],[-4,-27,0x637587],[-7,-12,0xd6be97]]) {
      quad(vertex(s,edge,z),vertex(to,edge,z),vertex(to,edge,bottom),vertex(s,edge,bottom),color);
    }
  }
  for(let s=start;s<end;s+=step) {
    const strip=(w:number,offset:number,h:number,color:number,track=0,l=Math.min(step,end-s)+.005)=>{
      const end=s+l;
      quad(vertex(s,offset-w,h,track),vertex(s,offset+w,h,track),vertex(end,offset+w,h,track),vertex(end,offset-w,h,track),color);
    };
    strip(1.52,0,0,ink);strip(1.45,0,1,0x77757b);
    for(const track of [-.72,.72]) {
      for(let tie=s;tie<Math.min(s+step,end);tie+=.5) {
        quad(vertex(tie,-.62,2,track),vertex(tie,.62,2,track),
          vertex(tie+.19,.62,2,track),vertex(tie+.19,-.62,2,track),0x423a42);
      }
      for(const edge of [-.38,.38]) strip(.042,edge,4,0xe7d5bc,track);
    }
  }
  return art;
}

export function railway(layer:Container) {
  const columns=layer.addChild(new Container());
  const bridge=layer.addChild(new Container());
  columns.enableRenderGroup();
  bridge.enableRenderGroup();
  const spans=Array.from({length:Math.ceil(trackLength/12)},(_,i)=>{
    const start=i*12,end=Math.min(start+12,trackLength);
    return {start,end,center:elevated(trackAt(start+6)),art:undefined as Graphics|undefined};
  });
  const pillars=railPiers.map(pos=>{
    const piers=columns.addChild(fixedInk());
    const p=elevated(pos,0);
    piers.ellipse(p.x,p.y,38,17).fill({color:ink,alpha:.27});
    for (const [w,h,z] of [[52,20,0],[32,RAIL_HEIGHT-32,14],[64,24,RAIL_HEIGHT-44]]) {
      piers.rect(p.x-w/2,p.y-z-h,w,h).fill(ink)
        .rect(p.x-w/2+3,p.y-z-h+3,w-6,h-6).fill(0x807d81)
        .rect(p.x-w/2+3,p.y-z-h+3,w*.37,h-6).fill(0xe1c7a8);
    }
    piers.rect(p.x-13,p.y-67,27,13).fill(0xe5a740);
    return {p,piers};
  });
  const z=RAIL_HEIGHT;
  const signs=STATIONS.map(station=>{
    const group=layer.addChild(new Container());
    const piers=columns.addChild(fixedInk()),deck=group.addChild(new Graphics());
    const project=(x:number,y:number,z:number)=>elevated({x:station.x-2+x,y},z);
  function top(g:Graphics,x:number,y:number,z:number,w:number,l:number,c:number) {
    const p=project(x,y,z);
    g.poly([p.x,p.y,p.x+64*w,p.y+32*w,p.x+64*(w-l),p.y+32*(w+l),p.x-64*l,p.y+32*l]).fill(c);
  }
  function fascia(g:Graphics,x:number,y:number,z:number,l:number,h:number,c:number) {
    const p=project(x,y,z);
    g.poly([p.x,p.y,p.x-64*l,p.y+32*l,p.x-64*l,p.y+32*l+h,p.x,p.y+h]).fill(c);
  }
    const y=station.y;
    const base=project(0,y,0);
    // Enclose both shafts in the station, directly below the platform doors.
    const front=project(.12,y+1.36,0);
    const wall=(x:number,w:number,h:number,c:number,b=0)=>{
      const a=front.x+64*x, v=front.y+32*x-b;
      piers.poly([a,v,a+64*w,v+32*w,a+64*w,v+32*w-h,a,v-h]).fill(c);
    };
    const shell=RAIL_HEIGHT-18;
    wall(-2.67,5.18,shell,ink);
    wall(-2.58,5,shell-9,0x246378);
    fascia(piers,2.63,y-1.45,shell,2.81,shell,ink);
    fascia(piers,2.64,y-1.36,shell-8,2.64,shell-11,0x31808b);
    for(let j=0;j<11;j++) {
      wall(-2.49+j*.44,.38,39,0x85d4cb,146);
      wall(-2.47+j*.44,.065,37,0xe3ffff,147);
    }
    for(let j=0;j<6;j++) fascia(piers,2.65,y-1.34+j*.44,shell-22,.34,53,0x9edbc7);
    wall(-2.64,5.17,8,0xf3c669,133);
    wall(-1.5,2.93,130,ink);
    wall(-1.45,2.8,116,0xeabb7a);
    fascia(piers,2.66,y-1.32,127,2.68,127,ink);
    fascia(piers,2.66,y-1.26,119,2.56,111,0xd69761);
    for(let k=0;k<6;k++) {
      wall(-1.38+.45*k,.37,78,ink,16);
      wall(-1.34+.45*k,.29,68,0x81cdc3,21);
      fascia(piers,2.66,y-1.2+.4*k,95,.31,83,ink);
      fascia(piers,2.66,y-1.16+.4*k,89,.23,72,0x5497a1);
    }
    fascia(piers,2.66,y-.52,94,1,94,ink);
    for(const offset of [-.45,.01]) fascia(piers,2.67,y+offset,86,.39,82,0xbde7ce);
    top(piers,2.67,y-.56,4,.74,1.1,0xffc24d);
    top(piers,2.67,y-.83,95,.56,1.66,0x216061);
    fascia(piers,3.23,y-.83,95,1.66,12,0xeebe57);
    top(piers,-2.56,y-1.46,shell,5.18,2.84,0x466877);
    top(deck,-2.45,y-4.4,z+8,1.1,8.8,0xe7ca9c);
    top(deck,1.39,y-4.4,z+8,1.18,8.8,0xf6ddb1);
    fascia(deck,2.57,y-4.4,z+8,8.8,40,ink);
    fascia(deck,2.57,y-4.4,z+5,8.8,31,0x237580);
    top(deck,1.47,y-4.38,z+9,.12,8.76,0xffab35);
    for (let j=-4;j<=4;j++) {
      top(deck,1.61,y+j,z+10,.94,.04,0xb98670);
      const post=project(-2.18,y+j,z+8);
      deck.rect(post.x-5,post.y-92,10,92).fill(ink).rect(post.x-3,post.y-88,4,84).fill(0xffd49a);
    }
    for (let j=0;j<8;j++) {
      top(deck,-2.68,y+j-4,z+99,1.55,1,ink);
      top(deck,-2.63,y+j-3.96,z+100,1.43,.91,0x61c3cd);
      top(deck,-2.46,y+j-3.96,z+101,.29,.91,0xb9f1e4);
    }
    for (const j of [-4.2,4.2]) {
      const pole=project(2.31,y+j,z+10);
      deck.rect(pole.x-4,pole.y-90,8,90).fill(ink)
        .rect(pole.x-12,pole.y-103,24,20).fill(ink)
        .rect(pole.x-8,pole.y-99,16,12).fill(0xffe9ac);
    }
    for(const side of [-1,1]) {
      const p=project(2.08*side,y,0);
      const lift=deck;
      lift.rect(p.x-39,p.y-z-91,78,96).fill(ink)
        .rect(p.x-34,p.y-z-85,68,89).fill(0x366273);
      lift.rect(p.x-40,p.y-z-94,80,9).fill(0xf4ce79);
      lift.rect(p.x-33,p.y-z-41,66,46).fill(0x182d3d);
      for(const dx of [-30,2]) {
        lift.rect(p.x+dx,p.y-z-38,28,40).fill(0x80c8ce);
        lift.rect(p.x+dx+4,p.y-z-36,5,34).fill(0xc4f4df);
      }
      lift.rect(p.x-35,p.y-z+2,70,6).fill(0xffce6b);
      const number=group.addChild(new Text({text:side>0?"1":"2",style:{fontFamily:"system-ui",fontWeight:"bold",fontSize:25,fill:0xfffae5}}));
      number.anchor.set(.5);number.position.set(p.x,p.y-z-66);
      for(const end of [-1,1]) {
        const at=project(2.08*side,y+end*3.45,z+11);
        deck.moveTo(at.x-11,at.y+2).lineTo(at.x+11,at.y-9).stroke({color:0xffffe8,width:4});
      }
    }
    const point=project(2.69,y,z-36);
    group.addChild(new Graphics().roundRect(point.x-161,point.y-32,322,64,7).fill(ink)
      .stroke({width:4,color:0xffde86}));
    const label=group.addChild(new Text({text:station.name,style:{fill:0xfff9dd,fontFamily:"system-ui",fontSize:30,fontWeight:"bold"}}));
    label.anchor.set(.5);label.position.copyFrom(point);
    const arrival=group.addChild(new Text({text:"▲",style:{fontSize:26,fill:0xffef8c,stroke:{width:5,color:ink}}}));
    arrival.position.set(base.x+106,base.y+16);
    const lit=group.addChildAt(new Container(),1);
    for(const j of [-4.2,4.2]) {
      const post=project(2.31,y+j,z+10);
      glow(lit,post.x,post.y-95,152,145,0xffba53,.75);
      glow(lit,post.x,post.y,282,118,0xffb156,.43);
    }
    const glass=lit.addChild(new Graphics());
    for(let k=0;k<6;k++) {
      const u=-1.34+.45*k;
      const a=front.x+u*64,v=front.y+u*32-21;
      glass.poly([a,v,a+18,v+9,a+18,v-59,a,v-68]).fill(0xffcf73);
      fascia(glass,1.55,y-1.16+.4*k,89,.23,72,0xffdd90);
    }
    glow(lit,base.x,base.y+5,430,234,0xffb24f,.29);
    return {group,station,point,piers,deck,lit,lift:project(1,y+.22,0)};
  });
  const textures=new Map<string,Texture>();
  const farPlatform=layer.addChild(new Container());
  farPlatform.sortableChildren=true;
  const rolling=layer.addChild(new Container());
  rolling.enableRenderGroup();
  rolling.sortableChildren=true;
  const fleet=trains.map(()=>[ -1,0,1 ].map(index=>{
    const sprite=rolling.addChild(new Sprite());
    sprite.anchor.set(.5,100/146);
    const light=rolling.addChild(new Container());
    const cabin=glow(light,0,0,283,93,0xffb641,.31);
    const nose=glow(light,0,0,138,110,0xffdd85,.68);
    const beam=headlight(light);beam.alpha=.42;
    return {index,sprite,light,cabin,nose,beam};
  }));
  const platform=layer.addChild(new Container());
  platform.sortableChildren=true;
  return {
    platform,farPlatform,
    pick(p:Point) {
      for(const {group,station,point,lift} of signs) {
        if(!group.visible) continue;
        if(Math.abs(p.x-lift.x)<148 && p.y>lift.y-156 && p.y<lift.y+38 ||
          Math.abs(p.x-point.x)<163 && Math.abs(p.y-point.y)<36 ||
          Math.abs(p.x-lift.x)<36 && p.y<=lift.y && p.y>=lift.y-z)
          return {tile:station,sprite:"station"};
      }
      for(const train of fleet) for(const {sprite} of train) {
        if (sprite.visible && Math.abs(p.x-sprite.x)<115 && Math.abs(p.y-sprite.y+42)<85)
          return {tile:STATIONS[1],sprite:"train"};
      }
    },
    update(clock:number,focus:Point,w:number,h:number,onFoot:boolean,night=false,subject=focus) {
      const near=(p:Point,pad:number)=>Math.abs(p.x-focus.x)<w+pad && Math.abs(p.y-focus.y)<h+pad;
      // A street-level player can walk behind the viaduct. Fade only
      // while the deck, roof or lift covers their screen position.
      let covered=false;
      for (const span of spans) {
        if(onFoot && !covered && Math.abs(span.center.x-subject.x)<660 && Math.abs(span.center.y-subject.y)<390) {
          for(let s=span.start;s<=span.end;s+=1) {
            const p=elevated(trackAt(s));
            if(Math.abs(p.x-subject.x)<98 && Math.abs(p.y-subject.y+14)<98) covered=true;
          }
        }
        if(Math.abs(span.center.x-focus.x)<w+780 && Math.abs(span.center.y-focus.y)<h+535) {
          span.art??=bridge.addChild(drawSpan(span.start,span.end));
        }
        else if(span.art && !near(span.center,1500)) {span.art.destroy();span.art=undefined;}
        if(span.art) span.art.visible=Math.abs(span.center.x-focus.x)<w+702 && Math.abs(span.center.y-focus.y)<h+390;
      }
      for(const {p,piers} of pillars) piers.visible=near(p,310);
      const tint=night?0x867e84:0xffffff;
      columns.tint=bridge.tint=tint;
      for(const {point,group,lift,lit,deck,piers} of signs) {
        lit.visible=night;
        deck.tint=tint;
        piers.visible=group.visible=near(point,760);
        if(group.visible && onFoot && Math.abs(lift.x-subject.x)<170 && subject.y<lift.y && subject.y>lift.y-380)
          covered=true;
      }
      layer.alpha=covered?.19:1;
      for(const [i,cars] of fleet.entries()) {
        const train=trainAt(clock/1000,i);
        const visible=near(elevated(train),630);
        for(const {index,sprite,light,cabin,nose,beam} of cars) {
          light.visible=visible && night;
          sprite.visible=visible;
          if(!visible) continue;
          const p=railSample(train.s,train.direction,index*pitch);
          sprite.position.copyFrom(elevated(p));
          const mirror=Math.abs(p.dx)>Math.abs(p.dy);
          const dir=Math.sign(mirror?p.dx:p.dy);
          const angle=Math.round(Math.atan2((mirror?p.dy:p.dx)*dir,Math.abs(mirror?p.dx:p.dy))*16);
          const cab=index*dir as -1|0|1;
          const opening=Math.round(train.opening*6)/6;
          const key=[cab,angle,opening,night].join();
          if (!textures.has(key)) textures.set(key,coach(cab,opening,angle/16,night));
          sprite.texture=textures.get(key)!;
          sprite.scale.set(mirror?-2:2,2);
          sprite.zIndex=Math.round(sprite.y);
          if(night) {
            const dx=(p.dx-p.dy)*64,dy=(p.dx+p.dy)*32;
            light.zIndex=sprite.zIndex+1;
            cabin.position.set(sprite.x+(mirror?-34:34),sprite.y-48);
            cabin.rotation=Math.atan2(dy,dx);
            const leading=index===train.direction;
            nose.visible=index!==0;
            nose.tint=leading?0xffe49e:0xff4331;
            nose.position.set(sprite.x+1.55*index*dx,sprite.y+1.55*index*dy-37);
            beam.visible=leading;
            if(leading) {
              beam.position.set(nose.x,nose.y+13);
              beam.rotation=Math.atan2(index*dy,index*dx);
              beam.setSize(4*Math.hypot(dx,dy),118);
            }
          }
        }
      }
    }
  };
}
