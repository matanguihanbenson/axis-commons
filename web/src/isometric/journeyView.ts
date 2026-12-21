import {Container,Graphics,Sprite,Texture} from "pixi.js";
import {islands,type Trip} from "../../../src/world/city/archipelago.js";
import {itinerary,type View} from "../../../src/world/city/voyage.js";
import {TOWN_SQUARE_HEIGHT} from "../../../src/world/townSquareLayout.js";
import {projectWorldPoint,depthKey} from "./projection.js";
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
    if(trip.live) bar.removeAttribute("value");
    else bar.value=(clock-trip.start)/trip.duration;
    if(panel.hidden) panel.hidden=false;
    return v;
  };
}

// The tube shares the street projection and the camera. The ocean changes
// charts halfway across, so bind the ribs to distance along the crossing.
function tube(back:Graphics,roof:Graphics,v:View,time:number) {
  const entering=v.stage==="Entering passage",leaving=v.stage==="Leaving passage";
  const fade=entering?v.u:leaving?1-v.u:1;
  const x=Math.cos(v.heading),y=Math.sin(v.heading);
  const point=(a:number,b:number,h=0)=>[64*((x-y)*a-(y+x)*b),32*((x+y)*a+(x-y)*b)-h] as const;
  const slab=(a:number,b:number,w:number,d:number,col:number,alpha=1,h=0)=>
    back.poly([...point(a,b,h),...point(a+w,b,h),...point(a+w,b+d,h),...point(a,b+d,h)]).fill({color:col,alpha});
  back.rect(-6600,-4300,13200,8600).fill({color:0x075675,alpha:fade});
  const distance=entering?9*v.u:leaving?89+9*v.u:(v.outbound?9:49)+40*v.u;
  const margin=52*fade;
  const start=Math.max(-72,-distance-margin),end=Math.min(98-distance+margin,72);
  // Water strata and plant beds are anchored in tube coordinates. Preserve
  // the pattern when ownership moves to the receiving island at metre 98.
  for(let j=-9;j<=9;j++) {
    const base=Math.floor(distance/6)+j;
    for(const side of [-1,1]){
      const a=base*6-distance,b=side*(8+3*Math.sin(base*13));
      const [px,py]=point(a,b,-133);
      back.ellipse(px,py,287,123).fill({color:0x063453,alpha:fade*.48});
      back.ellipse(px,py-12,194,87).fill({color:0x0d7287,alpha:fade*.58});
      for(let k=0;k<6;k++) {
        const u=px+k*42-81,w=py+49*Math.sin(base+k);
        const t=time*1.4+base+k,h=36+Math.abs(Math.sin(4*k+base))*101;
        back.ellipse(u,w,43,20).fill({color:k%2?0x135465:0x188996,alpha:fade});
        back.moveTo(u,w).quadraticCurveTo(u-24,w-h*.61,u+19*Math.sin(t),w-h)
          .stroke({color:k%3?0x46d2ac:0xf0a36b,width:9,alpha:fade*.77});
        back.moveTo(u-100,w-180).lineTo(u-62,w-166).lineTo(u,w-185).stroke({color:0x54cae1,width:3,alpha:.32*fade});
      }
    }
  }
  slab(start,-5.8,end-start,10.2,0x05384f,.62,-85);
  slab(start,-5.3,end-start,8.4,0x162b42);
  slab(start,-5.13,end-start,8.06,0x394859);
  for(const n of [-5,-1.1,2.72]) slab(start,n,end-start,.083,n===-1.1?0xffbd4d:0xc2faff);
  for(const b of [-4.55,2.35]) {
    const a=point(start,b,184),c=point(end,b,184);
    roof.moveTo(...a).lineTo(...c).stroke({color:0x9bf2ff,width:6,alpha:.7});
    roof.poly([...a,...c,...point(end,b,92),...point(start,b,92)]).fill({color:0x8befff,alpha:.15});
  }
  roof.poly([...point(start,-3.4,275),...point(start,.6,287),...point(end,.6,287),...point(end,-3.4,275)])
    .fill({color:0xc4faff,alpha:.095});
  for(let i=-12;i<=12;i++) {
    const a=i*4-distance%4;
    const fishX=(i*3.21+time*.76)%45-10;
    const b=(i%2?-1:1)*(6+(i*i*7)%12),h=48+Math.sin(time+i)*35;
    const [u,w]=point(fishX,b,h);
    back.ellipse(u,w,26,12).poly([u-15,w,u-38,w-14,u-38,w+13]).fill({color:i%3?0x7fe0df:0xffb858,alpha:fade});
    back.circle(u+14,w-2,3).fill({color:0x09344f,alpha:fade});
    for(let j=0;j<4;j++) back.circle(u+38+j*6,w-(time*34+j*65)%235,2+j).stroke({color:0xb0efff,width:2,alpha:fade*.56});
    if(a<start||a>end) continue;
    for(const b of [-3.1,.96]) slab(a,b,2,.085,0xdbf5f6);
    const rim:number[]=[];
    for(let k=0;k<=18;k++) {
      const angle=k*Math.PI/18;
      rim.push(...point(a,4.35*Math.cos(angle)-1.1,315*Math.sin(angle)));
    }
    roof.poly(rim,false).stroke({color:0x142d45,width:15,alpha:.65}).poly(rim,false).stroke({color:0x8edce5,width:5,alpha:.7});
    for(const side of [-1,1]) {
      const [px,py]=point(a,side*4-1.1,105);
      roof.ellipse(px,py,38,28).fill({color:0x7bfbff,alpha:.13}).circle(px,py,7).fill(0xbdffff);
    }
  }
}

export function journeyArt(parent:Container,textures:Map<string,Texture>,dolls:Awaited<ReturnType<typeof loadDolls>>) {
  const root=parent.addChild(new Container()),back=root.addChild(new Graphics());
  const shadow=root.addChild(ellipse(110,44,0x12233a,.33));
  const body=root.addChild(new Sprite()),lit=root.addChild(new Sprite()),roof=root.addChild(new Graphics());
  const vehicle=parent.addChild(new Container()),vehicleShadow=vehicle.addChild(ellipse(110,44,0x12233a,.3));
  const vehicleBody=vehicle.addChild(new Sprite()),vehicleLit=vehicle.addChild(new Sprite());
  return (v:View|undefined,clock:number,id:string,role:string,tint:number,lights:number)=>{
    root.visible=!!v && !v.onRoad;
    vehicle.visible=!!v?.vehicle && !v.onRoad;
    if(!v || v.onRoad) return;
    root.position.copyFrom(projectWorldPoint(v,TOWN_SQUARE_HEIGHT,v.z));
    const {walk,mode,heading,stage}=v;
    const secs=clock/1000;
    back.clear();roof.clear();
    if(stage.includes("passage")) tube(back,roof,v,secs);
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
