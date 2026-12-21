import {portalTo} from "../../../src/world/city/islandLinks.js";
import {islands} from "../../../src/world/city/archipelago.js";
import { Container, Graphics, Text } from "pixi.js";
import type { Point } from "../../../src/protocol.js";
import { CITY_ROADS } from "../../../src/world/city/cityLayout.js";
import { halfFacade, yardEnds, doorWidth } from "./portals.js";
import { TOWN_SQUARE_HEIGHT } from "../../../src/world/townSquareLayout.js";
import { LINES } from "../../../src/world/city/transit.js";
import { projectWorldPoint, depthKey } from "./projection.js";
import { blockKey } from "./streaming.js";

const ink=0x222c40;
const project=(p:Point)=>projectWorldPoint(p,TOWN_SQUARE_HEIGHT);

function label(root:Container,text:string,y:number,tint:number) {
  const size=text.length*14+30;
  root.addChild(new Graphics().roundRect(-size/2,y-18,size,36,5).fill(ink)
    .stroke({color:tint,width:3}));
  const title=root.addChild(new Text({text,style:{fontFamily:"monospace",fontWeight:"bold",fontSize:21,fill:tint}}));
  title.anchor.set(.5);
  title.y=y;
}

export const yards=CITY_ROADS.flatMap(r=>yardEnds.map(end=>({
  point:r.vertical?{x:r.centerY,y:end}:{x:end,y:r.centerY},
  near:end===yardEnds[0],
  to:r.id==="station-avenue" || r.id==="plaza-avenue"?undefined:portalTo(!!r.vertical,end===yardEnds[0]?-1:1),
  name:r.id==="station-avenue"?"BUS DEPOT":r.id==="plaza-avenue"?"TAXI GARAGE":islands.find(i=>i.id===portalTo(!!r.vertical,end===yardEnds[0]?-1:1))!.name.toUpperCase()
})));

export function depotArt(key:string,depth:Container,objects:Container[]) {
  function at(point:Point) {
    const root=depth.addChild(new Container());
    root.position.copyFrom(project(point));
    root.zIndex=depthKey(point,350);
    objects.push(root);
    return root;
  }
  for (const {point,name,near} of yards) {
    if (blockKey(point)!==key) continue;
    const root=at(point), g=root.addChild(new Graphics());
    // The nearer portal faces the camera. Its dark interior is behind
    // the entering sprite. The opposite building presents its back wall.
    if(near) root.zIndex=depthKey(point,-240);
    const accent=name==="TAXI GARAGE"?0xffbf43:name==="BUS DEPOT"?0x68e3ff:0xa0d7c6;
    for (const sign of [-1,1]) {
      const polygon=(a:number,b:number,w:number,h:number,color:number)=>{
        const left=a*sign,right=(a+w)*sign,y=halfFacade-a/2-b;
        g.poly([left,y,right,y-w/2,right,y-w/2-h,left,y-h]).fill(color);
      };
      polygon(0,0,212,156,ink);
      polygon(4,0,204,142,0xae7653);
      polygon(9,115,194,21,accent);
      for(const x of [8,122]) {
        polygon(x,0,doorWidth,107,ink);
        // Permanently open bays with a recessed apron and a lit interior.
        polygon(x+4,0,74,99,0x151929);
        polygon(x+6,24,70,69,0x272738);
        polygon(x+8,44,66,49,0x393447);
        polygon(x+8,76,66,15,0x6c5144);
        polygon(x+17,81,48,4,0xffe4a1);
        polygon(x+2,0,78,3,0xffc760);
        for(const jamb of [x,x+77]) {
          polygon(jamb,0,5,94,0x9b7656);
          for(let i=0;i<3;i++) polygon(jamb,3+12*i,5,5,0xffcc56);
        }
        polygon(x+19,100,44,4,0xffe9a9);
        polygon(x+34,109,14,5,0x82ed96);
      }
    }
    g.poly([-212,-156,0,-262,212,-156,0,-50]).fill(ink)
      .poly([-202,-156,0,-257,202,-156,0,-55]).fill(0x647886);
    for (let j=0;j<10;j++) {
      const x=-187+j*20,y=-160-j*10;
      g.moveTo(x,y).lineTo(x+185,y+92.5).stroke({width:5,color:0x8297a4});
    }
    for(const x of [-85,38]) {
      const y=-165+x*.22;
      g.poly([x-31,y,x,y-16,x+41,y+5,x+10,y+21]).fill(ink);
      g.poly([x-26,y,x,y-13,x+36,y+5,x+10,y+18]).fill(0xb6c4c5);
      for(let i=-2;i<=2;i++) g.moveTo(x-8+i*5,y-i*2.5)
        .lineTo(x+15+i*5,y+11.5-i*2.5).stroke({width:3,color:0x445366});
    }
    label(root,name+" · 24H",-143,accent);
  }
  for(const [id,name,accent] of [["terminal","BUS TERMINAL",0x8dd8ff],["park","TAXI",0xffce5e]] as const) {
    const point=LINES.find(l=>l.from.id===id && l.mode===(id==="park"?"taxi":"bus"))!.from;
    if (blockKey(point)!==key) continue;
    const root=at(point);
    root.x-=41;
    root.addChild(new Graphics().rect(-4,-92,8,92).fill(ink).rect(-2,-86,3,83).fill(0xb2c0bb));
    label(root,name,id==="park"?-97:-124,accent);
  }
}
