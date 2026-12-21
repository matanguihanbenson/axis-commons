import { glow } from "./nightFX.js";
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
import { platformPoint } from "./railway.js";
import { facingRow } from "./wardrobe.js";
import type { loadDolls } from "./dolls.js";
import type { ActorPose, CallView as StreetCall, CityFrame } from "../../../src/world/city/frame.js";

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
  root.addChild(new Graphics().ellipse(0, 0, 16, 6).fill({color:0x302a34,alpha:.26}));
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
  return {root,art,detail,caption,row:0,wavingUntil:0};
}

export function actors(layer: Container, frames: Map<string,Texture>, reduced: boolean,
  frameFor:Awaited<ReturnType<typeof loadDolls>>, platform:Container) {
  const waiting=new Map<string,Point>();
  let calls:StreetCall[]=[];
  const hits: Array<{root:Container; pose:ActorPose; call?:StreetCall}> = [];
  let waves:string[]=[];
  const people = new Map<string, ReturnType<typeof person>>();
  const fleet = cityFleet();
  const signals: Array<Point & {vertical:boolean; root:Container; red:Graphics; green:Graphics}> = [];
  for (const {centerY:x} of CROSS_TRAFFIC) for (const {centerY:y} of TRAFFIC_ROADS) {
    for (const vertical of [true,false]) {
      const p={x:x+(vertical?1.75:-1.75),y:y-1.75};
      const root = layer.addChild(new Container());
      root.position.copyFrom(foot(p,true));
      root.zIndex=depthKey(p,2);
      root.addChild(new Graphics().rect(-4,-72,8,72).rect(-10,-8,20,9).rect(-12,-92,24,43).fill(0x392f40)
        .rect(-2,-48,3,38).fill(0xada1a0));
      const red=root.addChild(new Graphics().rect(-6,-86,12,12).fill(0xff5238));
      const green=root.addChild(new Graphics().rect(-6,-67,12,12).fill(0x59ffae));
      signals.push({x,y,vertical,root,red,green});
    }
  }
  let coat="";
  let ambient=0xffffff;
  const makeCar = (car:typeof fleet[number]) => {
    const root = layer.addChild(new Container());
    if (car.road.vertical) root.scale.x=-1;
    const key = car.kind==="private"?"auto"+car.model:car.kind==="police"?"policeCar":car.kind;
    const shadow = root.addChild(new Graphics());
    const width = (car.length + .55) * (car.kind==="bus"?52:58);
    shadow.ellipse(0, 0, width*.52, width*.142).fill({color:0x14202c,alpha:.36});
    shadow.rotation = .44;
    const beams=root.addChild(new Graphics());
    const spray=root.addChild(new Graphics());
    const body = root.addChild(new Sprite(frames.get(key)));
    body.anchor.set(.5,.7);
    body.scale.set(width / body.texture.width);
    const cabin=root.addChild(new Sprite());
    cabin.anchor.set(.5,.7);
    beams.blendMode="add";
    const lamps=[-1,1].map(()=>[glow(root,0,0,91,86,0xffce67,.4),glow(root,0,0,65,52,0xff3c24,.48)]);
    const bulbs=root.addChild(new Graphics());
    bulbs.blendMode="add";
    // Match the wheel axis in each atlas frame to the street's 2:1 projection.
    let facing=0,lastYaw=Infinity;
    const orient=(yaw=0)=>{
      if(facing===car.direction && lastYaw===yaw) return;
      facing=car.direction;lastYaw=yaw;
      const {along,across}=axes(yaw);
      const name=car.kind==="private"?turnFrame(frames,car.model!,facing<0,yaw):key+(facing===1?"":"Back");
      body.texture=frames.get(name)!;
      body.scale.set(width/(car.kind==="private"?72:body.texture.width));
      shadow.rotation=Math.atan2(across*.5,along);
      shadow.scale.x=Math.hypot(along,across*.5)/Math.hypot(1,.5);
      const slope=car.kind==="bus"?(car.direction===1 ? .42:.43):car.kind==="ambulance" ? .435:.5;
      body.skew.y=Math.atan(.5-slope);
      cabin.texture=frames.get(name+"Lit")!;
      cabin.scale.copyFrom(body.scale);
      cabin.skew.copyFrom(body.skew);
      cabin.alpha=1;
      const sign=car.direction;
      const nose=sign*width*(car.kind==="bus"?.384:.34);
      beams.clear();
      bulbs.clear();
      for (const [i,offset] of [-19,19].entries()) {
        const x=nose*along+offset*across,y=(nose*across-offset*along)*.5-11;
        lamps[i][0].position.set(x,y);lamps[i][1].position.set(-x,-y-24);
        // Short overlapping fans taper into the asphalt instead of ending
        // at an equally bright edge across the whole lane.
        for(let j=1;j<=9;j++) {
          const t=j/9,spread=12+t*39;
          const u=x+sign*183*t*along,w=y+sign*91.5*t*across+12;
          beams.poly([x,y,u-spread*across,w+spread*.5*along,u+spread*across,w-spread*.5*along])
            .fill({color:0xffedbc,alpha:.048});
        }
        bulbs.circle(x,y,12).fill({color:0xffd056,alpha:.31});
        bulbs.rect(x-6,y-4,12,8).fill(0xfffee1);
        bulbs.rect(-x-6,-y-29,12,8).fill(0xff3b25);
      }
      lights.x=width*(car.direction===1 ? .06:-.06);
    };
    const lights = root.addChild(new Graphics());
    if (car.kind === "ambulance" || car.kind === "police") {
      lights.position.set(width * (car.direction === 1 ? .06 : -.06), body.height * -.46);
      for (const x of [-8,8]) lights.circle(x,0,6).fill(x < 0 ? 0xff533d : 0x8ccfff).circle(x,0,3).fill(0xfff5d6);
    }
    return {root,car,lights,beams,bulbs,lamps,body,cabin,spray,orient,target:"",yaw:0};
  };
  const cars=fleet.map(makeCar);
  function draw(pose: ActorPose, town: boolean, name?: string, mine = false, call?:StreetCall) {
    const { id, sprite, action, facing, phase } = pose;
    let view = people.get(id);
    if (!view) {
      view = person(layer, name, mine);
      people.set(id, view);
    }
    const { root, art } = view;
    root.visible = true;
    const boarding=waiting.get(id);
    const parent=boarding?platform:layer;
    if (root.parent!==parent) parent.addChild(root);
    root.position.copyFrom(boarding??foot(pose,town));
    root.zIndex = boarding ? boarding.y : town ? depthKey(pose, 18) : pose.y;
    root.scale.set(town ? 1 : .66);
    root.alpha = pose.opacity ?? 1;
    if (!name && root.alpha > .25) hits.push({root,pose,call});
    const walking = !reduced && ["walk","push","cycle","escape"].includes(action);
    view.row = facingRow(facing,pose.dy ?? facing,view.row);
    art.tint=town?ambient:0xffffff;
    art.texture = frameFor(id,sprite,view.row,walking ? Math.floor(phase*8)%6 : 0,town && !boarding?coat:"");
    const down = action==="injured" || action==="ride";
    art.scale.set(1.94,action==="rest"?1.48:action==="tend"?1.36:1.94);
    art.rotation = down ? -1.27 : 0;
    art.position.set(down?31:0,action==="ride"?-12:0);
    const detail = view.detail;
    detail.clear();
    if (view.caption.text!==(pose.label ?? "")) view.caption.text = pose.label ?? "";
    view.caption.visible = !boarding && !!pose.label;
    if (view.wavingUntil > performance.now() || waves.includes(id)) {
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
    for (const view of people.values()) view.root.visible=false;
    hits.length=0;
    const town=!!frame;
    const now=frame?.clock??0;
    const showers=climate?.weather==="Rain" || climate?.weather==="Drizzle";
    ambient=climate?.night?0xe1d1ec:climate?.tint??0xffffff;
    coat=climate?.season==="Winter"?"winter":showers?"rain":"";
    calls=frame?.calls??[];
    waves=frame?.waves??[];
    waiting.clear();
    if (frame) {
      for (const rider of frame.riders) {
        const point=platformPoint(rider);
        if (point) waiting.set(rider.npc?rider.id:"member/"+rider.id,point);
      }
      for(const {index,id,model} of frame.drivers??[]) {
        if(fleet[index]?.owner===id && fleet[index].model===model) continue;
        cars[index]?.root.destroy({children:true});
        const v=parked(garages[0],garages[0],model);
        v.owner=id;v.id="owned/"+id;
        fleet[index]=v;cars[index]=makeCar(v);
      }
      for(let i=frame.cars.length;i<cars.length;i++) fleet[i].state="depot";
      frame.cars.forEach(([x,y,state,request,direction,vertical,heading,target,ramp,speed],i)=>{
        const view=cars[i];
        // Select the closest compass frame and blend the remaining angle
        // from the projected tangent, keeping the wheels over the curve.
        let spin=0;
        view.yaw=0;
        if(heading!=null) {
          const dx=Math.cos(heading),dy=Math.sin(heading);
          vertical=Number(Math.abs(dy)>Math.abs(dx));
          direction=(vertical?dy:dx)>0?1:-1;
          const angle=Math.atan2((dx+dy)*.5,dx-dy);
          const base=Math.atan2(direction*.5,vertical?-direction:direction);
          if(view.car.kind==="private") {
            const yaw=Math.atan2(direction*(vertical?dx:dy),direction*(vertical?dy:dx));
            const step=Math.PI/24;
            view.yaw=Math.round(yaw/step)*step;
          } else spin=Math.atan2(Math.sin(angle-base),Math.cos(angle-base))*.62;
        }
        view.target=target??"";
        view.root.alpha=1-(ramp??0)**2;
        view.root.rotation=spin;
        view.root.scale.x=vertical?-1:1;
        Object.assign(fleet[i],{x,y,state,request,direction,speed:speed??0});
      });
      for (const pose of frame.actors) {
        const center = waiting.get(pose.id)??foot(pose,true);
        if (Math.abs(center.x-focus.x)<width*.5+140 && Math.abs(center.y-focus.y)<height*.7+150 &&
          (pose.opacity??1)>.001) draw(pose,true,undefined,false,calls.find(c=>c.id===pose.callId));
      }
    }
    for (const {x,y,vertical,root,red,green} of signals) {
      root.visible=town && Math.abs(root.x-focus.x)<width/2+20 && Math.abs(root.y-focus.y)<height*.68+100;
      if (!root.visible) continue;
      green.visible=avenueGreen(x,y,now)!==vertical;
      red.visible=!green.visible;
    }
    for (const {root,car,lights,beams,bulbs,lamps,body,cabin,spray,orient,yaw} of cars) {
      const center = foot(car,true);
      root.visible = town && car.state!=="depot" && Math.abs(center.x-focus.x) < width*.5+300 && Math.abs(center.y-focus.y) < height*.7+240;
      if (!root.visible) continue;
      orient(yaw);
      root.position.copyFrom(center);
      root.zIndex = depthKey(car,5);
      body.tint=climate?.tint??0xffffff;
      const dusk=climate?.lights??0;
      const running=Math.max(dusk,showers || climate?.weather==="Snow"?.73:0);
      beams.visible=bulbs.visible=running>0;
      beams.alpha=bulbs.alpha=running;
      for(const pair of lamps) for(const bulb of pair) bulb.visible=running>.15;
      cabin.visible=dusk>0;
      cabin.alpha=dusk*(car.kind==="bus"?.83:.65);
      spray.clear();
      const wet=climate?.wet??0;
      if(!reduced && wet>.05 && car.speed>.3) {
        for(let i=0;i<6;i++) {
          const t=(now/620+i/6)%1,side=i%2?1:-1;
          const behind=-car.direction*car.speed*37*t;
          const x=behind+side*22,y=behind*.5-side*11;
          const r=(4+20*t)*wet;
          spray.ellipse(x,y,r,r*.5).stroke({color:0xd3f5ff,width:2.5,alpha:(1-t)*.8});
          const height=car.speed*22*t-72*t*t;
          if(height>0) spray.rect(x+side*t*23,y-height,4,4).fill(0xc3edff);
        }
      }
      lights.alpha = reduced || !car.request ? 0 : .42 + .38 * Math.sin(now * .009 + car.cycle);
    }
  }
  function pick(p:Point) {
    const person = hits.filter(({root})=>Math.abs(p.x-root.x)<23 && p.y<root.y && p.y>root.y-77)
      .sort((a,b)=>b.root.zIndex-a.root.zIndex)[0];
    if (person) return {role:person.pose.sprite,home:person.pose.home,call:person.call,state:person.pose.action,id:person.pose.id,z:person.root.zIndex};
    for (const {root,car,target} of cars) {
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
  return {draw,traffic,pick,commuter,get calls(){return calls;},hits,wave,vehicle};
}
