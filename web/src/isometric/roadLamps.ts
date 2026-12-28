import {Container} from "pixi.js";
import {vehicleHeadlights} from "../../../src/world/city/vehicleLighting.js";
import {truckProjection} from "../../../src/world/city/vehicleScale.js";
import type {MotorPose} from "../../../src/world/city/frame.js";
import {axes} from "./motorArt.js";
import {glow,headlight} from "./nightFX.js";
import {ellipse} from "./ink.js";

// Share the same two emitters on both shores. Ground light goes behind
// the paint, while the lenses sit on the visible end of the body.
export function roadLamps(root:Container) {
  const beams=root.addChild(new Container()),lamps=new Container();
  const pair=[headlight(beams),headlight(beams)];
  const halos=pair.map(()=>glow(lamps,0,0,66,50,0xffce89,.52));
  const bulbs=pair.map(()=>lamps.addChild(ellipse(5,3,0xfff9d8,1)));
  let last="",angle=NaN,size=0;
  function orient(kind:MotorPose[4]|"metro",heading:number,width:number) {
    if(kind===last && heading===angle && size===width) return;
    last=kind;angle=heading;size=width;
    const {along,across}=axes(heading);
    const back=across<0,side=back?-1:1;
    const bike=kind==="cycle" || kind==="motorbike",truck=kind==="truck",rail=kind==="metro";
    const scale=width/(truck||rail?truckProjection.span:bike?170:kind==="bus"||kind==="ambulance"?144:80);
    const nose=(truck?72:rail?87:bike?33:kind==="bus"?44:kind==="ambulance"?31:23)*scale;
    const end=back && bike?45*scale:back && truck?truckProjection.bumperLength*.5*scale:nose;
    const z=(truck?(back?13:21):rail?20:bike?38:10)*scale;
    const length=Math.hypot(along,across*.5);
    for(let i=0;i<2;i++) {
      const lateral=(i?1:-1)*(truck?13:rail?11:bike?0:6.5)*scale;
      const beam=pair[i];
      beam.visible=!bike || !i;
      beam.position.set(nose*along-lateral*across,(nose*across+lateral*along)*.5-6);
      beam.rotation=Math.atan2(across*.5,along);
      beam.setSize(length*(bike?142:205),92/length);
      const x=side*end*along-lateral*across,y=(side*end*across+lateral*along)*.5-z;
      const show=Math.abs(across)>.11 && (!bike || !i);
      halos[i].position.set(x,y);
      halos[i].tint=back?0xff3b19:0xffcc77;
      bulbs[i].position.set(x,y);
      bulbs[i].tint=back?0xff422b:0xfff9d8;
      bulbs[i].alpha=Number(show);
      halos[i].alpha=show?.52:0;
    }
  }
  function update(dusk:number,wet=0,brake=false) {
    const running=vehicleHeadlights(dusk>0,dusk);
    beams.visible=lamps.visible=running>0;
    beams.alpha=running*(.37+wet*.12);
    lamps.alpha=running*(Math.cos(angle)+Math.sin(angle)>=0 || brake?1:.62);
  }
  return {beams,lamps,orient,update};
}
