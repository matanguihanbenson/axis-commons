import {Container,Sprite,Texture} from "pixi.js";
import {glassRoad} from "./glassRoad.js";
import {roadLamps} from "./roadLamps.js";
import {placeAtDepth} from "./streetLayer.js";
import {channelLength} from "../../../src/world/city/tunnel.js";
import {islands,type Trip} from "../../../src/world/city/archipelago.js";
import {itinerary,type View} from "../../../src/world/city/voyage.js";
import {TOWN_SQUARE_HEIGHT} from "../../../src/world/townSquareLayout.js";
import {projectWorldPoint,depthKey,streetDepth} from "./projection.js";
import {vesselTexture} from "./vessels.js";
import {motorPose,transportArt} from "./vehicleKit.js";
import {vehiclePixelWidth} from "../../../src/world/city/vehicleScale.js";
import {facingRow} from "./wardrobe.js";
import {ellipse} from "./ink.js";
import type {loadDolls} from "./dolls.js";

export function journeyView() {
  const panel=document.createElement("section");
  panel.id="voyage";panel.hidden=true;
  panel.innerHTML='<div><strong role="status"></strong><progress max="1" aria-label="Trip progress"></progress></div>';
  document.body.append(panel);
  const caption=panel.querySelector("strong")!,bar=panel.querySelector("progress")!;
  return (trip:Trip|undefined,clock:number)=>{
    if(!trip) {if(!panel.hidden) panel.hidden=true;return;}
    const v=itinerary(trip,clock||trip.start);
    const text=v.stage+" · "+islands.find(i=>i.id===trip.to)?.name;
    if(caption.textContent!==text) caption.textContent=text;
    if(trip.live && v.distance!=null && !v.onRoad) bar.value=v.distance/channelLength;
    else if(trip.live) bar.removeAttribute("value");
    else bar.value=(clock-trip.start)/trip.duration;
    if(panel.hidden) panel.hidden=false;
    return v;
  };
}


export function journeyArt(parent:Container,textures:Map<string,Texture>,dolls:Awaited<ReturnType<typeof loadDolls>>) {
  const root=parent.addChild(new Container()),back=root.addChild(new Container());
  let pending:ReturnType<typeof glassRoad>|undefined,axis=NaN;
  let update:((distance:number,time:number,reduced:boolean)=>void)|undefined;
  // Start the meshes when the heading is known at boarding. A reconnect
  // inside the tunnel can still complete the remaining work immediately.
  function prepare(heading:number,visible:boolean) {
    const direction=Math.round(heading/(Math.PI/2));
    if(axis!==direction) {
      for(const node of [...back.removeChildren(),...roof.removeChildren()]) node.destroy({children:true});
      axis=direction;
      update=undefined;
      pending=glassRoad(back,roof,direction*Math.PI/2);
    }
    const deadline=performance.now()+1;
    while(pending) {
      const next=pending.next();
      if(next.done) {update=next.value;pending=undefined;break;}
      if(!visible && performance.now()>=deadline) break;
    }
  }
  const shadow=root.addChild(ellipse(110,44,0x12233a,.33));
  const rig=roadLamps(root);
  const body=root.addChild(new Sprite()),lit=root.addChild(new Sprite());
  root.addChild(rig.lamps);
  const roof=root.addChild(new Container());
  const vehicle=parent.addChild(new Container()),vehicleShadow=vehicle.addChild(ellipse(110,44,0x12233a,.3));
  const vehicleBody=vehicle.addChild(new Sprite()),vehicleLit=vehicle.addChild(new Sprite());
  return (v:View|undefined,clock:number,id:string,role:string,tint:number,lights:number,street:Container,reduced:boolean)=>{
    const distance=v?.distance;
    const tube=distance!=null && distance>=-42 && distance<=channelLength+42;
    root.visible=!!v && (!v.onRoad || tube);
    vehicle.visible=!!v?.vehicle && !v.onRoad;
    if(v && (tube || v.onRoad && (v.stage==="Boarding" || v.stage==="To the transit"))) prepare(v.heading,tube);
    if(!v || !root.visible) return;
    const layer=tube || v.walk?street:parent;
    placeAtDepth(layer,root,tube?-10:streetDepth(v,18));
    root.position.copyFrom(projectWorldPoint(v,TOWN_SQUARE_HEIGHT,v.z));
    const {walk,mode,heading,stage}=v;
    const secs=clock/1000;
    back.visible=roof.visible=tube;
    if(tube) update!(distance,secs,reduced);
    rig.update(0);
    if(v.onRoad) {
      shadow.visible=body.visible=lit.visible=false;
      return;
    }
    let width=82,flip=false,anchor=.63;
    lit.visible=false;
    body.visible=v.playerVisible!==false&&(walk||mode!=="metro");
    shadow.visible=body.visible;
    if(walk) {
      const x=Math.cos(heading),y=Math.sin(heading);
      body.texture=dolls("member/"+id,role,facingRow(x-y,x+y),v.moving?Math.floor(secs*8)%6:0);
      width=78;anchor=1;
    } else if(mode==="bus" || mode==="taxi" || mode==="car") {
      const door=stage==="Boarding" || stage==="Alighting"?Math.round(6*Math.sin(v.u*Math.PI))/6:0;
      const p=motorPose(textures,heading,v.model??0,mode==="car"?undefined:mode,mode==="car"?0:door);
      flip=p.vertical;body.texture=p.texture;anchor=.7;width=vehiclePixelWidth(mode==="car"?"private":mode);
      rig.orient(mode==="car"?"private":mode,heading,width);
      rig.update(lights);
      if(lights && p.lit) {lit.visible=true;lit.texture=p.lit;lit.alpha=lights;}
    } else if(mode==="ferry" || mode==="yacht") {
      body.texture=vesselTexture(mode,Math.cos(heading)<Math.sin(heading)?-1:1);
      width=mode==="yacht"?270:390;
    } else if(mode!=="metro") {
      body.texture=transportArt(mode,heading);
      width=mode==="flight"?718:mode==="jet"?472:364;
    }
    body.anchor.set(.5,anchor);body.scale.set((flip?-1:1)*width/body.texture.width,width/body.texture.width);
    body.tint=walk?0xffffff:tint;
    lit.anchor.copyFrom(body.anchor);lit.scale.copyFrom(body.scale);
    shadow.y=Math.max(0,v.z);shadow.setSize(width*(walk?.55:.77),width*(walk?.22:.29));shadow.alpha=.34*Math.max(.1,1-v.z/1100);
    if(v.vehicle&&(mode==="bus"||mode==="taxi")) {
      const p=motorPose(textures,v.vehicle.heading,v.model??0,mode);
      const size=vehiclePixelWidth(mode);
      vehicle.position.copyFrom(projectWorldPoint(v.vehicle,TOWN_SQUARE_HEIGHT));
      vehicle.zIndex=depthKey(v.vehicle,5);
      vehicleBody.texture=p.texture;vehicleBody.anchor.set(.5,.7);
      vehicleBody.scale.set((p.vertical?-1:1)*size/p.texture.width,size/p.texture.width);
      vehicleBody.tint=tint;
      vehicleShadow.setSize(size*.77,size*.29);
      vehicleLit.visible=lights>0&&!!p.lit;
      if(vehicleLit.visible) {vehicleLit.texture=p.lit!;vehicleLit.anchor.copyFrom(vehicleBody.anchor);vehicleLit.scale.copyFrom(vehicleBody.scale);vehicleLit.alpha=lights;}
    }
  };
}
