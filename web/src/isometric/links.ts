import {Container,Sprite,type Texture} from "pixi.js";
import {exchange} from "../../../src/world/city/exchange.js";
import {outer} from "../../../src/world/city/archipelago.js";
import {main} from "../../../src/world/city/voyage.js";
import {TOWN_SQUARE_HEIGHT} from "../../../src/world/townSquareLayout.js";
import {projectWorldPoint,depthKey} from "./projection.js";
import {motorPose,transportArt} from "./vehicleKit.js";
import {vesselTexture} from "./vessels.js";
import type {loadDolls} from "./dolls.js";
import {vehiclePixelWidth} from "../../../src/world/city/vehicleScale.js";

export function linkTraffic(town:Container,district:Container,textures:Map<string,Texture>,dolls:Awaited<ReturnType<typeof loadDolls>>) {
  const fleet=new Map<string,Sprite>();
  let last="";
  return (city:string,s:number,near:(p:{x:number;y:number},pad:number)=>boolean,tint:number,lights:number)=>{
    if(city!==last) {
      for(const p of fleet.values()) p.destroy();
      fleet.clear();last=city;
    }
    if(!outer(city) && city!==main) return;
    const parent=city===main?town:district;
    const visible=new Set<string>();
    for(const p of exchange(city,s)) {
      const at=projectWorldPoint(p,TOWN_SQUARE_HEIGHT);
      if(!near(at,310)) continue;
      const put=(suffix:string,t:Texture,width:number,flip=false,anchor=.7)=>{
        const id=p.id+suffix;
        let sprite=fleet.get(id);
        if(!sprite) fleet.set(id,sprite=parent.addChild(new Sprite()));
        visible.add(id);
        sprite.visible=true;sprite.texture=t;sprite.position.copyFrom(at);
        sprite.anchor.set(.5,anchor);sprite.scale.set((flip?-1:1)*width/t.width,width/t.width);
        sprite.zIndex=city===main?depthKey({x:Math.round(p.x*2)/2,y:Math.round(p.y*2)/2},5):Math.round(at.y/16)*16;sprite.tint=tint;
        return sprite;
      };
      if(p.kind==="truck"){
        put("",transportArt("truck",p.heading,p.brand.brand,p.brand.supplier),282,false,.63);
        if(p.stop){
          const worker=put("/handler",dolls(p.id,"cashier",0,Math.floor(8*s)%6),78,false,1);
          worker.x+=68*Math.sin(p.u*Math.PI);worker.y+=64;worker.zIndex+=64;
          const box=put("/box",vesselTexture("crate"),42);
          box.position.set(worker.x+6,worker.y-21);box.zIndex=worker.zIndex+1;
        }
      } else {
        const a=motorPose(textures,p.heading,p.company*7,p.kind==="private"?undefined:p.kind);
        const w=vehiclePixelWidth(p.kind);
        put("",a.texture,w,a.vertical);
        if(lights && a.lit){
          const lit=put("/lights",a.lit,w,a.vertical);
          lit.tint=0xffffff;lit.alpha=lights;lit.zIndex+=.1;
        }
      }
    }
    for(const [key,v] of fleet) if(!visible.has(key)) v.visible=false;
  };
}
