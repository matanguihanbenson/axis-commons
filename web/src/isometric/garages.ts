import { fixedInk } from "./ink.js";
import { Container, Graphics, Text } from "pixi.js";
import type { Point } from "../../../src/protocol.js";
import type { CityFrame } from "../../../src/world/city/frame.js";
import { garages, type Garage } from "../../../src/world/city/parking.js";
import { TOWN_SQUARE_HEIGHT } from "../../../src/world/townSquareLayout.js";
import { depthKey, projectWorldPoint } from "./projection.js";
import { blockKey } from "./streaming.js";

export function shutter(root:Container,kind:string) {
  const ward=kind==="hospital",privateDoor=kind==="house";
  const accent=ward?0xff6865:privateDoor?0xffbd6c:0x63ccec;
  const g=root.addChild(fixedInk());
  const width=93;
  g.poly([-58,-6,31,-56,78,-32,-12,18]).fill(0x484353);
  g.poly([-46,-17,30,-53,58,-39,-16,0]).fill(0x201f30);
  g.poly([-58,-6,-58,-76,32,-121,32,-51]).fill(0x253047);
  g.poly([32,-51,32,-121,49,-111,49,-42]).fill(0x3e5060);
  g.poly([-58,-76,32,-121,49,-111,-41,-67]).fill(0xcbd3ce);
  g.poly([-56,-69,30,-112,30,-104,-56,-61]).fill(accent);
  const door=root.addChild(new Graphics());
  door.position.set(-53,-61);
  door.poly([0,0,width-13,-40,width-13,12,0,52]).fill(privateDoor?0xa86440:0x6e8290);
  for(let i=0;i<5;i++) door.moveTo(0,5+i*10).lineTo(80,-35+i*10).stroke({color:0xffffff,width:2,alpha:.48});
  const tag=ward?"ER":privateDoor?"":"P ↓";
  if(tag) {
    g.roundRect(-38,-109,49,30,4).fill(0x20334c).stroke({color:accent,width:3});
    const label=root.addChild(new Text({text:tag,style:{fontFamily:"monospace",fontSize:20,fontWeight:"bold",fill:accent}}));
    label.anchor.set(.5);label.position.set(-13,-95);
  }
  let level=0;
  return (open:boolean,dt:number)=>{
    level=Math.min(1,Math.max(0,level+(open?1:-1)*dt/400));
    // Lift along the world vertical without changing the lintel's slope.
    door.scale.y=1-.96*level;
    door.skew.y=Math.atan(-level*.48);
    door.visible=level<.99;
  };
}

export function garagePoint(at:Garage) {
  return projectWorldPoint({x:at.x,y:at.y+Math.sign(at.y-at.road.centerY)*.95},TOWN_SQUARE_HEIGHT);
}

export function garageViews(depth:Container) {
  const active=new Map<Container,{at:Garage;move:ReturnType<typeof shutter>}>();
  let last=0;
  return {
    load(key:string,objects:Container[]) {
      for (const at of garages) {
        if(blockKey(at)!==key) continue;
        const root=depth.addChild(new Container());
        root.position.copyFrom(garagePoint(at));
        root.zIndex=depthKey(at,-100);
        active.set(root,{at,move:shutter(root,at.kind)});
        objects.push(root);
      }
    },
    remove(obj:Container) {active.delete(obj);},
    update(focus:Point,w:number,h:number,frame?:CityFrame) {
      if(!frame) return;
      const near:Point[]=[];
      for (const [x,y,,,,,,,ramp] of frame.cars) if(ramp!=null) near.push({x,y});
      for (const [root,{at,move}] of active) {
        root.renderable=Math.abs(root.x-focus.x)<w+120 && Math.abs(root.y-focus.y)<h+155;
        const open=near.some(p=>Math.abs(p.x-at.x)<1.4 && Math.abs(p.y-at.road.centerY)<=3.1);
        move(open,Math.max(0,frame.clock-last));
      }
      last=frame.clock;
    }
  };
}
