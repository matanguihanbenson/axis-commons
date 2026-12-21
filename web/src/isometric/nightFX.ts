import {BufferImageSource,Container,Graphics,GraphicsContext,Sprite,Texture} from "pixi.js";
import {lampPosts} from "../../../src/world/city/streetLamps.js";
import {TOWN_SQUARE_HEIGHT} from "../../../src/world/townSquareLayout.js";
import {depthKey,projectWorldPoint} from "./projection.js";
import {blockKey} from "./streaming.js";

// In Pixi's premultiplied source-over pipeline an emitter contributes
// light but covers none of the surface behind it. Store radiance in RGB
// with zero coverage to draw lamps and headlights in the same sprite batch.
function emission(width:number,height:number,value:(x:number,y:number)=>number,g=1,b=1) {
  const data=new Uint8ClampedArray(width*height*4);
  for(let y=0;y<height;y++) for(let x=0;x<width;x++) {
    const i=4*(y*width+x),k=value(x,y)*255;
    data[i]=k;data[i+1]=k*g;data[i+2]=k*b;
  }
  return new Texture({source:new BufferImageSource({width,height,resource:new Uint8Array(data.buffer),
    format:"rgba8unorm",alphaMode:"premultiplied-alpha"})});
}

let soft:Texture|undefined;
export function glow(root:Container,x:number,y:number,w:number,h:number,color:number,alpha:number) {
  if(!soft) {
    const stops=[[0,1],[.23,.66],[.55,.23],[.84,.04],[1,0]];
    soft=emission(96,96,(x,y)=>{
      const d=Math.hypot(x-47.5,y-47.5)/48;
      if(d>=1) return 0;
      const j=stops.findIndex(([t])=>t>=d);
      const [a,left]=stops[j-1],[b,right]=stops[j];
      return left+(right-left)*(d-a)/(b-a);
    });
  }
  const sprite=root.addChild(new Sprite(soft));
  sprite.anchor.set(.5);sprite.position.set(x,y);sprite.setSize(w,h);
  sprite.tint=color;sprite.alpha=alpha;
  return sprite;
}

// Optical falloff along the street plane. Both beams share one alpha mask.
let cone:Texture|undefined;
export function headlight(root:Container) {
  if(!cone) {
    cone=emission(128,64,(x,y)=>{
      const d=x/127,offset=(y-31.5)/(5+27*d);
      return Math.exp(-2.8*offset*offset)*(1-d)**1.65*Math.min(1,d*15);
    },.945,.757);
  }
  const beam=root.addChild(new Sprite(cone));
  beam.anchor.set(0,.5);
  return beam;
}

const strips=new Map<string,typeof lampPosts>();
for(const post of lampPosts) {
  const key=blockKey(post);
  if(!strips.has(key)) strips.set(key,[]);
  strips.get(key)!.push(post);
}
export function streetLights(depth:Container,pools:Container) {
  const poles=new Map<number,GraphicsContext>();
  const active=new Map<Container,{pool:Sprite;lit:Container;reflection:Sprite}>();
  return {
    load(key:string,objects:Container[]) {
      for(const p of strips.get(key)??[]) {
        const at=projectWorldPoint(p,TOWN_SQUARE_HEIGHT);
        const root=depth.addChild(new Container());
        root.zIndex=depthKey(p,8);
        root.position.copyFrom(at);
        const x=p.arm*41,y=-144-p.side*18;
        const variant=p.arm*10+p.side;
        let pole=poles.get(variant);
        if(!pole) {
          poles.set(variant,pole=new GraphicsContext());
          pole.batchMode="batch";
          pole.ellipse(1,1,17,7).fill({color:0x17162c,alpha:.42});
          pole.rect(-6,-133,12,132).fill(0x21233d).rect(-3,-132,4,129).fill(0x8192a1);
          pole.rect(-10,-27,20,26).fill(0x313647).rect(-9,-25,5,22).fill(0x6e8792);
          pole.rect(-9,-23,18,4).fill(0xd9a968);
          pole.moveTo(0,-123).lineTo(x*.46,y-5).lineTo(x,y-5).stroke({color:0x202239,width:9});
          pole.moveTo(0,-126).lineTo(x*.46,y-8).lineTo(x,y-8).stroke({color:0x8797ab,width:3});
          pole.rect(x-16,y-9,32,14).fill(0x202539).rect(x-12,y-2,24,6).fill(0xffe4a2);
        }
        root.addChild(new Graphics(pole));
        const lit=root.addChild(new Container());
        glow(lit,x,y,169,157,0xffae4b,.53);
        glow(lit,x,y,65,56,0xffd778,.86);
        lit.addChild(new Graphics().rect(x-12,y-3,24,9).fill(0xfff9ce));
        const pool=glow(pools,at.x+x,at.y-20*p.side,460,229,0xffac54,.43);
        pool.zIndex=-2;
        const reflection=glow(pools,at.x+x,at.y+26-20*p.side,29,106,0xffcf76,.44);
        reflection.zIndex=-1;
        objects.push(root,pool,reflection);
        active.set(root,{pool,lit,reflection});
      }
    },
    remove(obj:Container) {active.delete(obj);},
    update(intensity:number,wet:number,focus:{x:number;y:number},w:number,h:number) {
      for(const [root,{pool,lit,reflection}] of active) {
        const near=root.visible && Math.abs(root.x-focus.x)<w+276 && Math.abs(root.y-focus.y)<h+210;
        root.renderable=near;
        lit.visible=pool.visible=near && intensity>0;
        if(lit.visible) {lit.alpha=intensity;pool.alpha=intensity*(.42+.15*wet);}
        reflection.visible=pool.visible && wet>.05;
        if(reflection.visible) reflection.alpha=wet*intensity*.55;
      }
    }
  };
}

export function siteLights(depth:Container,pools:Container,art:Sprite,sprite:string,building:boolean) {
  const neon:Record<string,number>={arcade:0xff8563,clinic:0xffdeb5,cinema:0xff6b58,
    hospital:0xffe3bc,dessert:0xff779c,mart:0xffde82,books:0xffc472,fountain:0xffcf93};
  const lamp=sprite==="lamp",fountain=sprite==="fountain";
  const booth=["juice","fruit","grill","blooms","shelter","fairGate","zooGate","stage","carousel","gazebo"].includes(sprite);
  if(!building && !lamp && !fountain && !booth) return;
  const light=depth.addChild(new Container());
  light.zIndex=art.zIndex;
  light.position.copyFrom(art.position);
  const w=art.width,h=art.height,col=neon[sprite]??0xffaa50;
  if(lamp) {
    glow(light,0,-h*.8,130,130,0xffb553,.66);
    light.addChild(new Graphics().rect(-6,-h*.8-6,12,12).fill(0xfff9c4));
  } else if(fountain) {
    glow(light,0,-h*.24,w*1.4,h*.9,0xffc877,.37);
    glow(light,0,-h*.56,w*.55,h,0xfff6d7,.32);
  } else {
    glow(light,0,-h*.19,w*1.32,Math.min(240,h*.87),col,.32);
    if(neon[sprite]) glow(light,0,-h*.56,w*1.28,h*.69,col,.26);
    if(booth) for(const k of [-1,0,1]) {
      const x=k*w*.24,y=-h*(.55+.05*Math.abs(k));
      glow(light,x,y,53,54,0xffbd50,.75);
      light.addChild(new Graphics().rect(x-4,y-4,8,8).fill(0xfff9c2));
    }
  }
  const pool=glow(pools,art.x,art.y-4,Math.max(242,w*1.65),Math.max(122,w*.78),col,.34);
  pool.zIndex=-2;
  return {light,pool};
}
