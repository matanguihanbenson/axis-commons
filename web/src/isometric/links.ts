import {Container,Graphics,Sprite,type Texture} from "pixi.js";
import type {MotorPose} from "../../../src/world/city/frame.js";
import {deliveryTruck} from "./deliveryTruck.js";
import {yardPassage} from "./portals.js";
import {exchange} from "../../../src/world/city/exchange.js";
import {outer} from "../../../src/world/city/archipelago.js";
import {main} from "../../../src/world/city/voyage.js";
import {TOWN_SQUARE_HEIGHT} from "../../../src/world/townSquareLayout.js";
import {projectWorldPoint,streetDepth} from "./projection.js";
import {motorPose,transportArt} from "./vehicleKit.js";
import {vesselTexture} from "./vessels.js";
import type {loadDolls} from "./dolls.js";
import {vehiclePixelWidth} from "../../../src/world/city/vehicleScale.js";

import {roadLamps} from "./roadLamps.js";
import {placeAtDepth} from "./streetLayer.js";

function roadSprite() {
  const root=new Container(),rig=roadLamps(root);
  const body=root.addChild(new Sprite()),glass=root.addChild(new Sprite());
  root.addChild(rig.lamps);
  const handler=root.addChild(new Sprite()),crate=root.addChild(new Sprite());
  handler.anchor.set(.5,1);crate.anchor.set(.5,.7);
  let mask:Graphics|undefined;
  function clip(gate:ReturnType<typeof yardPassage>|false,vertical:boolean) {
    if(gate) {
      if(!mask) {mask=root.addChild(new Graphics());root.mask=mask;}
      mask.clear().poly(gate.aperture).fill(0xffffff);
      mask.scale.x=vertical?-1:1;
      const light=Math.min(1,Math.max(0,(gate.gap-1.5)/2));
      rig.beams.alpha*=light;
      rig.lamps.alpha*=light;
    } else if(mask) {
      root.mask=null;mask.destroy();mask=undefined;
    }
  }
  return {root,body,glass,handler,crate,clip,rig};
}

// Pool only the visible vehicles. A crossing keeps its lamps, windows and
// body together in street depth, including inside a transit aperture.
export function linkTraffic(town:Container,district:Container,upper:Container,textures:Map<string,Texture>,dolls:Awaited<ReturnType<typeof loadDolls>>) {
  const pool:ReturnType<typeof roadSprite>[]=[];
  let used=0;
  return (city:string,s:number,near:(p:{x:number;y:number},pad:number)=>boolean,tint:number,lights:number,
    motors:MotorPose[]|undefined,extra:MotorPose[],skyway:MotorPose[],wet:number)=>{
    const previous=used;
    used=0;
    const draw=(poses:MotorPose[],height=0)=>{
      const parent=height?upper:city===main?town:district;
      for(const [key,x,y,heading,kind,model,speed,progress,door] of poses) {
        const at=projectWorldPoint({x,y},TOWN_SQUARE_HEIGHT,height);
        if(!near(at,lights?425:310)) continue;
        const {root,body,glass,handler,crate,clip,rig}=pool[used]??=roadSprite();
        used++;
        placeAtDepth(parent,root,height?at.y+height:streetDepth({x,y},5));
        root.position.copyFrom(at);root.visible=true;
        body.tint=tint;
        let width:number,flip=false,anchor=.63;
        let lit:Texture|undefined;
        if(kind==="cycle" || kind==="motorbike") {
          body.texture=transportArt(kind,heading,[0x1a4773,0xc64239,0x417253][model%3]);
          width=kind==="cycle"?110:142;
        } else if(kind==="truck") {
          body.texture=deliveryTruck(model,heading);
          width=vehiclePixelWidth(kind);
        } else {
          const pose=motorPose(textures,heading,model,kind==="private"?undefined:kind,door);
          body.texture=pose.texture;
          width=vehiclePixelWidth(kind);flip=pose.vertical;anchor=.7;
          if(lights) lit=pose.lit;
        }
        glass.visible=!!lit;
        if(lit) {glass.texture=lit;glass.alpha=lights;}
        body.anchor.set(.5,anchor);
        body.scale.set((flip?-1:1)*width/body.texture.width,width/body.texture.width);
        if(glass.visible) {glass.anchor.copyFrom(body.anchor);glass.scale.copyFrom(body.scale);}
        if(lights) rig.orient(kind,heading,width);
        rig.update(lights,wet,speed<.1);
        const vertical=Math.abs(Math.sin(heading))>Math.abs(Math.cos(heading));
        clip(city===main && yardPassage(x,y,vertical),vertical);
        handler.visible=crate.visible=kind==="truck" && progress!=null;
        if(handler.visible) {
          handler.texture=dolls(key,"cashier",0,Math.floor(8*s)%6);
          handler.scale.set(78/handler.texture.width);
          handler.position.set(68*Math.sin(progress!*Math.PI),64);
          crate.texture=vesselTexture("crate");
          crate.scale.set(42/crate.texture.width);
          crate.position.set(handler.x+6,handler.y-21);
          handler.tint=crate.tint=tint;
        }
      }
    };
    if(outer(city) || city===main) {
      draw(motors??exchange(city,s).map(p=>
        [p.id,p.x,p.y,p.heading,p.kind,p.kind==="truck"?p.company:p.company*7,0,p.stop?p.u:undefined]));
      draw(extra);
      draw(skyway,145);
    }
    for(let i=used;i<previous;i++) pool[i].root.visible=false;
  };
}
