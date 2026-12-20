import { Container, Graphics, Text } from "pixi.js";
import type { Point } from "../../../src/protocol.js";
import { CITY_ROADS } from "../../../src/world/city/cityLayout.js";
import { TOWN_SQUARE_HEIGHT, TOWN_SQUARE_WIDTH } from "../../../src/world/townSquareLayout.js";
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

export const yards=CITY_ROADS.flatMap(r=>[1.5,TOWN_SQUARE_WIDTH-2.5].map(end=>({
  point:r.vertical?{x:r.centerY,y:end}:{x:end,y:r.centerY},
  name:r.id==="station-avenue"?"BUS DEPOT":r.id==="plaza-avenue"?"TAXI GARAGE":"TRANSIT"
})));

export function depotArt(key:string,depth:Container,objects:Container[]) {
  function at(point:Point) {
    const root=depth.addChild(new Container());
    root.position.copyFrom(project(point));
    root.zIndex=depthKey(point,350);
    objects.push(root);
    return root;
  }
  for (const {point,name} of yards) {
    if (blockKey(point)!==key) continue;
    const root=at(point), g=root.addChild(new Graphics());
    const accent=name==="TAXI GARAGE"?0xffbf43:name==="BUS DEPOT"?0x68e3ff:0xa0d7c6;
    for (const sign of [-1,1]) {
      const polygon=(a:number,b:number,w:number,h:number,color:number)=>{
        const left=a*sign,right=(a+w)*sign,y=106-a/2-b;
        g.poly([left,y,right,y-w/2,right,y-w/2-h,left,y-h]).fill(color);
      };
      polygon(0,0,212,156,ink);
      polygon(4,0,204,142,0xae7653);
      polygon(9,115,194,21,accent);
      for(const x of [17,113]) {
        polygon(x,0,82,107,ink);
        polygon(x+5,0,72,98,0x374052);
        for(let i=0;i<5;i++) polygon(x+6,80+i*5,70,2,0x728295);
        polygon(x+32,100,18,5,0x7de4aa);
      }
    }
    g.poly([-212,-156,0,-262,212,-156,0,-50]).fill(ink)
      .poly([-202,-156,0,-257,202,-156,0,-55]).fill(0x647886);
    for (let j=0;j<10;j++) {
      const x=-187+j*20,y=-160-j*10;
      g.moveTo(x,y).lineTo(x+185,y+92.5).stroke({width:5,color:0x8297a4});
    }
    label(root,name,-143,accent);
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
