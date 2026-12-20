import type { Point } from "../../protocol.js";
import type { ActorPose } from "./frame.js";
import type { TileMap } from "../map.js";
import { STATIONS } from "../townSquareLayout.js";

export const FARE=1;
export const LOAD=5;
export const COUNTER={x:2,y:3};
export const GATE={x:7,y:3};
export const EXIT={x:4,y:7};
export const hallId=(id:string)=>"station/"+id;
export const stationFor=(place:string)=>STATIONS.find(s=>hallId(s.id)===place);

export function halls():[string,TileMap][] {
  return STATIONS.map(s=>{
    const id=hallId(s.id);
    const walkable=new Set<string>();
    for (let y=3;y<=6;y++) for (let x=1;x<=8;x++) walkable.add(x+","+y);
    walkable.add(EXIT.x+","+EXIT.y);
    return [id,{id,revision:id+"-1",width:10,height:8,spawn:{x:4,y:6},walkable,
      seats:new Map(),tables:new Map(),exits:[{from:EXIT,to:"town-square",toTile:{x:s.x+1,y:s.y}}]}];
  });
}

// A rider keeps the same identity at the street entrance, ticket desk,
// gate and platform. Only visitors in the same building see the hall walk.
export class HallVisits {
  private readonly fares=new Map<string,number>();
  private readonly visitors=new Map<string,{
    sprite:string;station:string;start:number;leaving:boolean;topUp:boolean;
  }>();

  enter(id:string,sprite:string,station:string,now:number,leaving=false) {
    const topUp=!leaving && (this.fares.get(id)??0)<FARE;
    this.visitors.set(id,{sprite,station,start:now,leaving,topUp});
  }

  inside(id:string) {
    return this.visitors.has(id);
  }

  advance(now:number) {
    for (const [id,v] of this.visitors) {
      const duration=v.leaving?3000:v.topUp?8100:3600;
      if (now-v.start<duration) continue;
      if (!v.leaving) this.fares.set(id,(this.fares.get(id)??0)+(v.topUp?LOAD:0)-FARE);
      this.visitors.delete(id);
    }
  }

  poses(station:string,now:number):ActorPose[] {
    const poses:ActorPose[]=[];
    for (const [id,v] of this.visitors) {
      if (v.station!==station) continue;
      const t=now-v.start;
      const walk=(from:Point,to:Point,fraction:number,label?:string)=>{
        const f=Math.min(1,fraction);
        poses.push({id,sprite:v.sprite,action:f===1?"wait":"walk",phase:now/1000,
          facing:to.x-from.x,dy:to.y-from.y,label:f===1?label:undefined,
          x:from.x+(to.x-from.x)*f,y:from.y+(to.y-from.y)*f});
      };
      if (v.leaving) walk(GATE,EXIT,t/3000);
      else if (v.topUp && t<4100) walk(EXIT,COUNTER,t/2900,"Loading card");
      else walk(v.topUp?COUNTER:EXIT,GATE,(t-(v.topUp?4100:0))/3100,"Tap");
    }
    return poses;
  }
}
