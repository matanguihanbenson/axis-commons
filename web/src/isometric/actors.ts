import {transportArt} from "./vehicleKit.js";
import {vehiclePixelWidth} from "../../../src/world/city/vehicleScale.js";
import { ellipse } from "./ink.js";
import { yardPassage } from "./portals.js";
import { glow, headlight } from "./nightFX.js";
import { axes } from "./motorArt.js";
import { turnFrame } from "./atlas.js";
import type { climateAt } from "../../../src/world/city/climate.js";
import { Container, Graphics, Sprite, Text, Texture } from "pixi.js";
import type { Point } from "../../../src/protocol.js";
import { stepDurationMs, type NpcStep } from "../../../src/world/npcs.js";
import { TOWN_SQUARE_HEIGHT } from "../../../src/world/townSquareLayout.js";
import { projectWorldPoint, depthKey } from "./projection.js";
import { CROSS_TRAFFIC, TRAFFIC_ROADS } from "../../../src/world/city/cityLayout.js";
import { cityFleet, models, garages, parked } from "../../../src/world/city/parking.js";
import { avenueGreen } from "../../../src/world/city/traffic.js";
import { vehicleHeadlights } from "../../../src/world/city/vehicleLighting.js";
import { platformPoint } from "./railway.js";
import { facingRow } from "./wardrobe.js";
import type { loadDolls } from "./dolls.js";
import type { ActorPose, CallView as StreetCall, CityFrame } from "../../../src/world/city/frame.js";

let sprayTexture:Texture|undefined;
function ripple() {
  if(sprayTexture) return sprayTexture;
  const canvas=document.createElement("canvas");
  canvas.width=48;canvas.height=24;
  const ctx=canvas.getContext("2d")!;
  ctx.strokeStyle="#d3f5ff";ctx.lineWidth=2.5;
  ctx.ellipse(24,12,22,10,0,0,Math.PI*2);ctx.stroke();
  return sprayTexture=Texture.from(canvas);
}

export interface NpcView {
  id: string;
  sprite: string;
  role: string;
  position: Point;
  step: NpcStep;
  stepStartedAt: number;
}

export function jobPose(npc: NpcView, now: number, reduced: boolean): ActorPose {
  const { step, position, id, sprite } = npc;
  const phase = Math.max(0, now - npc.stepStartedAt);
  const t = reduced ? 0 : Math.min(1, phase / stepDurationMs(step, position));
  const dx = (step.tile?.x ?? position.x) - position.x;
  const dy = (step.tile?.y ?? position.y) - position.y;
  return {
    id, sprite, phase: phase / 1000, action: step.action ?? (dx || dy ? "walk" : "wait"), facing: dx - dy, dy:dx+dy,
    x: position.x + dx * t, y: position.y + dy * t
  };
}

export function foot(p: Point, town: boolean) {
  return town ? projectWorldPoint(p, TOWN_SQUARE_HEIGHT) : { x: p.x * 48 + 24, y: p.y * 48 + 38 };
}

function person(layer: Container, name?: string, mine = false) {
  const root = layer.addChild(new Container());
  root.addChild(ellipse(16,6,0x302a34,.26));
  const art = root.addChild(new Sprite());
  art.anchor.set(.5,1);
  if (name) {
    const label = root.addChild(new Text({
      text: name, style: { fontFamily:"system-ui", fontSize:26, fontWeight:"700", fill:0xfffcdf }
    }));
    label.anchor.set(.5);
    label.y = -94;
    const width = label.width + 26;
    root.addChildAt(new Graphics().roundRect(-width/2,-109,width,30,13)
      .poly([-6,-80,0,-72,6,-80]).fill(mine ? 0x13584e : 0x40315c)
      .stroke({ color:0xffe9a9, width:2 }), 2);
  }
  const detail = root.addChild(new Graphics());
  const caption = root.addChild(new Text({text:"",style:{
    fontFamily:"system-ui",fontSize:22,fontWeight:"700",fill:0xfff7d5,stroke:{width:7,color:0x3d2939}
  }}));
  caption.anchor.set(.5,1);
  caption.y = -76;
  return {root,art,detail,caption,row:0,wavingUntil:0,lastDetail:""};
}

export function actors(layer: Container, frames: Map<string,Texture>, reduced: boolean,
  frameFor:Awaited<ReturnType<typeof loadDolls>>, platform:Container,farPlatform:Container) {
  const waiting=new Map<string,NonNullable<ReturnType<typeof platformPoint>>>();
  let calls:StreetCall[]=[];
  const hits: Array<{root:Container; pose:ActorPose; call?:StreetCall}> = [];
  let waves:string[]=[];
  // Diff visibility only after the last local member has been drawn.
  // Hiding and revealing every actor forces Pixi to rebuild its batches.
  let drawn=new Set<Container>(),previous=new Set<Container>();
  function finish() {
    for(const root of previous) if(!drawn.has(root) && !root.destroyed) root.visible=false;
    previous.clear();
    const swap=previous;previous=drawn;drawn=swap;
  }
  const people = new Map<string, ReturnType<typeof person>>();
  const fleet = cityFleet();
  const signals:Array<Point & {vertical:boolean;p:Point;center:Point;view?:ReturnType<typeof signal>}>=[];
  for(const {centerY:x} of CROSS_TRAFFIC) for(const {centerY:y} of TRAFFIC_ROADS) {
    for(const vertical of [true,false]) {
      const p={x:x+(vertical?1.75:-1.75),y:y-1.75};
      signals.push({x,y,vertical,p,center:foot(p,true)});
    }
  }
  function signal(p:Point) {
    const root = layer.addChild(new Container());
    root.position.copyFrom(foot(p,true));
    root.zIndex=depthKey(p,2);
    // A signal changes colour without changing the render list.
    const strip=(x:number,y:number,w:number,h:number,color:number)=>{
      const part=root.addChild(new Sprite(Texture.WHITE));
      part.position.set(x,y);part.setSize(w,h);part.tint=color;return part;
    };
    strip(-4,-72,8,72,0x392f40);strip(-10,-8,20,9,0x392f40);
    strip(-12,-92,24,43,0x392f40);strip(-2,-48,3,38,0xada1a0);
    return {root,red:strip(-6,-86,12,12,0xff5238),green:strip(-6,-67,12,12,0x59ffae)};
  }
  let coat="";
  let ambient=0xffffff;
  const makeCar = (car:typeof fleet[number]) => {
    const root = layer.addChild(new Container());
    const bus=car.kind==="bus",van=car.kind==="ambulance";
    const motorcycle=car.kind==="police" && Number(car.id.split("-").at(-1))%3!==0;
    const half=car.length*(motorcycle?19:32),scale=vehiclePixelWidth(car.kind)/(bus||van?144:80);
    const shadow=root.addChild(ellipse(half*1.13,27,0x231932,.36));
    const shadowScale=shadow.scale.x;
    const beams=root.addChild(new Container());
    const pair=[headlight(beams),headlight(beams)];
    const spray=root.addChild(new Container());
    const rings:Sprite[]=[],drops:Sprite[]=[];
    function splash(now:number,wet:number,yaw:number) {
      spray.alpha=1;
      spray.visible=!reduced && wet>.05 && car.speed>.3;
      if(!spray.visible) return;
      const {along,across}=axes(yaw);
      for(let i=0;i<6;i++) {
        const t=(now/620+i/6)%1,side=i%2?1:-1;
        const behind=-car.direction*car.speed*37*t;
        const x=behind*along+side*22*across,y=behind*.5*across-side*11*along;
        if(!rings[i]) {
          const ring=spray.addChild(new Sprite(ripple()));
          ring.anchor.set(.5);rings.push(ring);
          const drop=spray.addChild(new Sprite(Texture.WHITE));
          drop.setSize(4,4);drop.tint=0xc3edff;drops.push(drop);
        }
        const ring=rings[i],drop=drops[i];
        const r=(4+20*t)*wet;
        ring.position.set(x,y);ring.setSize(2*r,r);ring.alpha=(1-t)*.8;
        const height=car.speed*22*t-72*t*t;
        // Changing visibility here invalidates the entire sorted street
        // batch at every splash. Keep the quad until the spray stops.
        drop.alpha=height>0?1:0;
        if(height>0) drop.position.set(x+side*t*23,y-height);
      }
    }
    const body = root.addChild(new Sprite()),cabin=root.addChild(new Sprite());
    for(const art of [body,cabin]) {art.anchor.set(.5,.7);art.scale.set(scale);}
    const lamps=root.addChild(new Container());
    const halos=[-1,1].map(()=>glow(lamps,0,0,66,50,0xffce89,.52));
    const bulbs=halos.map(()=>lamps.addChild(ellipse(5,3,0xfff9d8,1)));
    const lights=root.addChild(new Graphics());
    if(van || car.kind==="police") {
      for(const x of [-7,7]) lights.circle(x,0,6).fill(x<0?0xff533d:0x82baff).circle(x,0,3).fill(0xfff5d6);
    }
    let facing=0,lastYaw=Infinity,lastDoor=-1;
    const orient=(yaw:number,door:number)=>{
      if(facing===car.direction && lastYaw===yaw && lastDoor===door) return;
      facing=car.direction;lastYaw=yaw;lastDoor=door;
      const {along,across}=axes(yaw);
      if(motorcycle) {
        body.texture=transportArt("motorbike",(facing<0?Math.PI:0)+yaw,0x215291);
        body.scale.set(.92);
        body.rotation=0;
        cabin.texture=Texture.EMPTY;
      } else {
        const name=turnFrame(frames,car.model??0,facing<0,yaw,car.kind==="private" || car.kind==="truck"?undefined:car.kind,door);
        body.texture=frames.get(name)!;
        cabin.texture=frames.get(name+"Lit")!;
      }
      shadow.rotation=Math.atan2(across*.5,along);
      const length=Math.hypot(along,across*.5);
      shadow.scale.x=shadowScale*length/Math.hypot(1,.5);
      const back=facing<0;
      for(const [i,side] of [-1,1].entries()) {
        const lateral=side*6.5*scale;
        const beam=pair[i];
        beam.position.set(facing*half*along-lateral*across,(facing*half*across+lateral*along)*.5-6);
        beam.rotation=Math.atan2(facing*across*.5,facing*along);
        beam.setSize(length*205,92/length);
        // Only the two lamps on the visible end should show through the body.
        const x=half*along-lateral*across,y=(half*across+lateral*along)*.5-scale*10;
        halos[i].position.set(x,y);
        halos[i].tint=back?0xff3b19:0xffcc77;
        bulbs[i].position.set(x,y);
        bulbs[i].tint=back?0xff422b:0xfff9d8;
        bulbs[i].alpha=Number(across>.11);
        halos[i].alpha=across>.11?.52:0;
      }
      const roof=facing*scale*(van?20:-3);
      lights.position.set(roof*along,roof*across*.5-scale*(van?34:25));
    };
    let clip:Graphics|undefined;
    function portal() {
      const gate=car.kind!=="private" && yardPassage(car.x,car.y,root.scale.x<0);
      if(!gate) {
        if(clip) {root.mask=null;clip.destroy();clip=undefined;}
        return;
      }
      if(!clip) {
        clip=root.addChild(new Graphics());
        root.mask=clip;
      }
      clip.clear().poly(gate.aperture).fill(0xffffff);
      // Keep the headlamps and tire spray off the roof during the turn inside.
      const light=Math.min(1,Math.max(0,(gate.gap-1.5)/2));
      beams.alpha*=light;
      lamps.alpha*=light;
      spray.alpha=light;
    }
    return {root,car,portal,lights,beams,lamps,body,cabin,splash,orient,target:"",yaw:0,door:0,seen:0};
  };
  const cars=new Map<number,ReturnType<typeof makeCar>>();
  const visible:ReturnType<typeof makeCar>[]=[];
  function draw(pose: ActorPose, town: boolean, name?: string, mine = false, call?:StreetCall) {
    const { id, sprite, action, facing, phase } = pose;
    let view = people.get(id);
    if (!view) {
      view = person(layer, name, mine);
      people.set(id, view);
    }
    const { root, art } = view;
    root.visible = true;drawn.add(root);
    const boarding=waiting.get(id);
    const parent=boarding?(boarding.side>0?platform:farPlatform):layer;
    if (root.parent!==parent) parent.addChild(root);
    root.position.copyFrom(boarding??foot(pose,town));
    root.zIndex = boarding ? boarding.y : town ? Math.round(depthKey({
      x:Math.round(pose.x*2)/2,y:Math.round(pose.y*2)/2
    }, 18)) : pose.y;
    root.scale.set(town ? 1 : .66);
    root.alpha = boarding?.inLift ? 0 : pose.opacity ?? 1;
    if (!name && root.alpha > .25) hits.push({root,pose,call});
    const walking = !reduced && (boarding?boarding.walking:["walk","push","cycle","escape"].includes(action));
    view.row = boarding ? (walking?facingRow(-boarding.direction,boarding.direction):0) : facingRow(facing,pose.dy ?? facing,view.row);
    art.tint=town?ambient:0xffffff;
    art.texture = frameFor(id,sprite,view.row,walking ? Math.floor(phase*8)%6 : 0,town && !boarding?coat:"");
    const down = action==="injured" || action==="ride";
    art.scale.set(1.94,action==="rest"?1.48:action==="tend"?1.36:1.94);
    art.rotation = down ? -1.27 : 0;
    art.position.set(down?31:0,action==="ride"?-12:0);
    const detail = view.detail;
    const waveNow=view.wavingUntil>performance.now() || waves.includes(id);
    const signature=action+(facing<0?"-":"+");
    if (view.caption.text!==(pose.label ?? "")) view.caption.text = pose.label ?? "";
    view.caption.visible = !boarding && !!pose.label;
    if(!waveNow && view.lastDetail===signature) return;
    view.lastDetail=waveNow || action==="water" || action==="pull-coffee" || action==="hammer"?"":signature;
    if(detail.visible) detail.clear();
    detail.visible=waveNow || !["walk","wait","rest","idle"].includes(action);
    if (waveNow) {
      const x = reduced ? 18 : 18+Math.sin(phase*14)*6;
      detail.moveTo(12,-30).lineTo(x,-57).stroke({color:0xffbe89,width:8});
    }
    if (action==="cycle") {
      for (const x of [-18,18]) detail.circle(x, -7, 11).stroke({color:0x24324a,width:4});
      detail.poly([-18,-7,-4,-27,18,-7,0,-6,-4,-27]).stroke({width:4,color:0xef6d26});
    }
    if (action==="ride") {
      detail.rect(-33,-10,70,6).fill(0xeaf6ff);
      for (const x of [-24,24]) detail.circle(x,-3,5).fill(0x333546);
    }
    if (action==="signal" || action==="open" || action==="hail" || action==="push")
      detail.rect(facing<0?-27:9,-37,18,7).fill(0xf0bb80);
    if (action==="escape") detail.rect(12,-30,15,18).fill(0x9c432d).stroke({color:0x462530,width:3});
    if (reduced) return;
    if (action === "water" || action === "pull-coffee") {
      const steam = action === "pull-coffee";
      for (let i = 0; i < 4; i++) {
        const t = (phase * 1.5 + i / 4) % 1;
        detail.circle(19 + 4 * t, -16 + (steam ? -23 : 15) * t, steam ? 3 : 1.6)
          .fill({color:steam ? 0xfff8ee : 0x55ccfe, alpha:1-t});
      }
    } else if (action === "hammer") {
      const t = phase * 2 % 1;
      detail.star(18,-13,4,6*t).fill({color:0xffc44c,alpha:1-t});
    }
  }
  function traffic(frame:CityFrame|undefined, focus:Point,width:number,height:number,climate?:ReturnType<typeof climateAt>) {
    hits.length=0;
    const town=!!frame;
    const now=frame?.clock??0;
    visible.length=0;
    for(const [i,v] of cars) if(now-v.seen>12000 || !town) {
      v.root.destroy({children:true});
      cars.delete(i);
    }
    const showers=climate?.weather==="Rain" || climate?.weather==="Drizzle";
    ambient=climate?.night?0xf3d7bf:climate?.tint??0xffffff;
    coat=climate?.season==="Winter"?"winter":showers?"rain":"";
    calls=frame?.calls??[];
    waves=frame?.waves??[];
    waiting.clear();
    if (frame) {
      for (const rider of frame.riders) {
        const point=platformPoint(rider,frame.clock);
        if (point) waiting.set(rider.npc?rider.id:"member/"+rider.id,point);
      }
      for(const {index,id,model} of frame.drivers??[]) {
        if(fleet[index]?.owner===id && fleet[index].model===model) continue;
        cars.get(index)?.root.destroy({children:true});cars.delete(index);
        const v=parked(garages[0],garages[0],model);
        v.owner=id;v.id="owned/"+id;
        fleet[index]=v;
      }
      frame.cars.forEach(([x,y,state,request,direction,vertical,heading,target,ramp,speed,door],i)=>{
        if(state==="depot" || !fleet[i]) return;
        const p=foot({x,y},true);
        if(Math.abs(p.x-focus.x)>width*.5+300 || Math.abs(p.y-focus.y)>height*.5+300) return;
        let view=cars.get(i);
        if(!view) cars.set(i,view=makeCar(fleet[i]));
        visible.push(view);
        drawn.add(view.root);
        view.root.visible=true;
        view.seen=now;
        view.yaw=0;
        if(heading!=null) {
          const dx=Math.cos(heading),dy=Math.sin(heading);
          vertical=Number(Math.abs(dy)>Math.abs(dx));
          direction=(vertical?dy:dx)>0?1:-1;
          const yaw=Math.atan2(direction*(vertical?dx:dy),direction*(vertical?dy:dx));
          const step=Math.PI/48;
          view.yaw=Math.round(yaw/step)*step;
        }
        view.door=door && view.car.kind!=="private" ?
          (reduced?Number(door>.5):Math.round(door*6)/6):0;
        view.target=target??"";
        view.root.alpha=1-(ramp??0)**2;
        view.root.scale.x=vertical?-1:1;
        Object.assign(fleet[i],{x,y,state,request,direction,speed:speed??0});
      });
      for (const pose of frame.actors) {
        const center = waiting.get(pose.id)??foot(pose,true);
        if (Math.abs(center.x-focus.x)<width*.5+140 && Math.abs(center.y-focus.y)<height*.5+150 &&
          (pose.opacity??1)>.001) draw(pose,true,undefined,false,calls.find(c=>c.id===pose.callId));
      }
    }
    for(const post of signals) {
      const {center,x,y,vertical}=post;
      if(!town || Math.abs(center.x-focus.x)>=width/2+20 || Math.abs(center.y-focus.y)>=height*.5+100) {
        if(post.view) post.view.root.visible=false;
        continue;
      }
      const {root,red,green}=post.view??=signal(post.p);
      root.visible=true;
      green.alpha=Number(avenueGreen(x,y,now)!==vertical);
      red.alpha=1-green.alpha;
    }
    for (const {root,car,lights,beams,lamps,body,cabin,splash,orient,yaw,door,portal} of visible) {
      orient(yaw,door);
      root.position.copyFrom(foot(car,true));
      root.zIndex = Math.round(depthKey({x:Math.round(car.x*2)/2,y:Math.round(car.y*2)/2},5));
      body.tint=climate?.tint??0xffffff;
      const dusk=climate?.lights??0;
      const running=vehicleHeadlights(!!climate?.night,dusk);
      beams.visible=lamps.visible=running>0;
      beams.alpha=running*(.37+(climate?.wet??0)*.12);
      lamps.alpha=running*(car.direction>0 || car.state==="brake" || car.state==="yield"?1:.62);
      cabin.visible=dusk>0;
      cabin.alpha=dusk*(car.kind==="bus"?.83:.65);
      splash(now,climate?.wet??0,yaw);
      portal();
      lights.alpha = reduced || !car.request ? 0 : .42 + .38 * Math.sin(now * .009 + car.cycle);
    }
  }
  function pick(p:Point) {
    const person = hits.filter(({root})=>Math.abs(p.x-root.x)<23 && p.y<root.y && p.y>root.y-77)
      .sort((a,b)=>b.root.zIndex-a.root.zIndex)[0];
    if (person) return {role:person.pose.sprite,home:person.pose.home,call:person.call,state:person.pose.action,id:person.pose.id,z:person.root.zIndex};
    for (const {root,car,target} of visible) {
      if (!root.visible) continue;
      const x = (p.x-root.x)*root.scale.x;
      if (Math.abs(x)<car.length*34 && Math.abs(p.y-root.y-x*.48+18)<43) {
        return {role:car.kind,model:car.kind==="private"?models[car.model!%models.length]:undefined,home:undefined,call:calls.find(c=>c.vehicle===car.id),
          target,state:car.state,id:car.id,z:root.zIndex};
      }
    }
  }
  function commuter(index:number) {
    const v=fleet[index];
    if(!v || v.kind!=="private") return;
    return {model:models[v.model!%models.length],id:v.id};
  }
  function wave(id:string) {
    const view = people.get(id);
    if (view) view.wavingUntil = performance.now()+2000;
  }
  function vehicle(id:string,frame:CityFrame) {
    const index=id.startsWith('owned/') ? frame.drivers?.find(d=>d.id===id.slice(6))?.index??-1 : fleet.findIndex(c=>c.id===id);
    if (index<0 || !frame.cars[index]) return;
    const [x,y]=frame.cars[index];
    return {x,y};
  }
  return {fleet,draw,traffic,finish,pick,commuter,get calls(){return calls;},hits,wave,vehicle};
}
