import {Container,Graphics,Sprite,type Texture} from "pixi.js";
import type {MotorPose} from "../../../src/world/city/frame.js";
import {companies} from "../../../src/world/city/archipelago.js";
import {yardPassage} from "./portals.js";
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
  const masks=new Map<string,Graphics>();
  let last="";
  return (city:string,s:number,near:(p:{x:number;y:number},pad:number)=>boolean,tint:number,lights:number,motors?:MotorPose[])=>{
    if(city!==last) {
      for(const p of fleet.values()) p.destroy();
      for(const mask of masks.values()) mask.destroy();
      masks.clear();fleet.clear();last=city;
    }
    if(!outer(city) && city!==main) return;
    const parent=city===main?town:district;
    const visible=new Set<string>();
    const poses:MotorPose[]=motors??exchange(city,s).map(p=>
      [p.id,p.x,p.y,p.heading,p.kind,p.kind==="truck"?p.company:p.company*7,0,p.stop?p.u:undefined]);
    for(const [key,x,y,heading,kind,model,,progress,door] of poses) {
      const p={id:key,x,y,heading,kind};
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
        const vertical=Math.abs(Math.sin(heading))>Math.abs(Math.cos(heading));
        const gate=city===main && (suffix==="" || suffix==="/lights") && yardPassage(x,y,vertical);
        let mask=masks.get(id);
        if(gate) {
          if(!mask) masks.set(id,mask=parent.addChild(new Graphics()));
          mask.clear().poly(gate.aperture).fill(0xffffff);
          mask.position.copyFrom(at);mask.scale.x=vertical?-1:1;
          if(sprite.mask!==mask) sprite.mask=mask;
        } else if(mask) {
          sprite.mask=null;mask.destroy();masks.delete(id);
        }
        return sprite;
      };
      if(p.kind==="cycle" || p.kind==="motorbike") {
        put("",transportArt(p.kind,heading,[0x1a4773,0xc64239,0x417253][model%3]),p.kind==="cycle"?110:142,false,.63);
      } else if(p.kind==="truck"){
        const brand=companies[model%companies.length];
        put("",transportArt("truck",heading,brand.brand,brand.supplier),vehiclePixelWidth("truck"),false,.63);
        if(progress!=null){
          const worker=put("/handler",dolls(p.id,"cashier",0,Math.floor(8*s)%6),78,false,1);
          worker.x+=68*Math.sin(progress*Math.PI);worker.y+=64;worker.zIndex+=64;
          const box=put("/box",vesselTexture("crate"),42);
          box.position.set(worker.x+6,worker.y-21);box.zIndex=worker.zIndex+1;
        }
      } else {
        const a=motorPose(textures,p.heading,model,p.kind==="private"?undefined:p.kind,door);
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
