import {linkTraffic} from "./links.js";
import {airfield} from "./aerodrome.js";
import {facade} from "./civic.js";
import type {ActorPose,MotorPose} from "../../../src/world/city/frame.js";
import {Container,Graphics,Sprite,Text,Texture} from "pixi.js";
import type {Point} from "../../../src/protocol.js";
import {companies,landmarks,extent,avenues,outer,islands,crossings,metroStops,terminals,lane} from "../../../src/world/city/archipelago.js";
import {green,walkSignal,deliveryAt,bridgeHeight,shuttle,lampSites,supplyY,islandWalker} from "../../../src/world/city/islandSchedule.js";
import {TOWN_SQUARE_HEIGHT} from "../../../src/world/townSquareLayout.js";
import {projectWorldPoint,streetDepth} from "./projection.js";
import {avenueVehicle,trainTrack} from "../../../src/world/city/outerLoop.js";
import {bend,follow} from "../../../src/world/city/voyage.js";
import {facingRow} from "./wardrobe.js";
import {transportArt} from "./vehicleKit.js";
import type {loadDolls} from "./dolls.js";
import {fixedInk,ellipse} from "./ink.js";
import {glow} from "./nightFX.js";
import {roadLamps} from "./roadLamps.js";
import {vesselTexture} from "./vessels.js";

const project=(p:Point,z=0)=>projectWorldPoint(p,TOWN_SQUARE_HEIGHT,z);
const ink=0x1a3344;
const sand=0xffe4ac;
function slab(g:Graphics,x:number,y:number,w:number,h:number,color:number,z=0) {
  const p=project({x,y},z);
  g.poly([p.x,p.y,p.x+64*w,p.y+32*w,p.x+64*(w-h),p.y+32*(w+h),p.x-64*h,p.y+32*h]).fill(color);
}
function sign(root:Container,text:string,x:number,y:number,color:number) {
  const name=new Text({text,style:{fontFamily:"system-ui",fontSize:21,fontWeight:"800",fill:0xfff5da}});
  const w=name.width+24;
  root.addChild(new Graphics().roundRect(x-w/2,y-18,w,36,6).fill(color).stroke({color:sand,width:2}));
  name.anchor.set(.5);name.position.set(x,y);
  root.addChild(name);
}
const loadingStreets=companies.map((_,i)=>supplyY(i)+3.3);
function street(g:Graphics,road:number,vertical:boolean) {
  const paint=(a:number,b:number,w:number,d:number,c:number,z=0)=>vertical?
    slab(g,road+b,a,d,w,c,z):slab(g,a,road+b,w,d,c,z);
  const ring=road===10 || road===230;
  const first=ring?4:0,span=240-2*first;
  paint(first,-6.5,span,13,0xe0cda9);
  paint(first,-5.76,span,11.52,0x454c58);
  const entries=vertical && road===120?loadingStreets:[];
  const breaks=[0,10,...avenues,...crossings,...entries,230,240].sort((a,b)=>a-b);
  for(const side of [-1,1]) {
    const mark=(a:number,b:number,w:number,d:number,c:number,z=0)=>paint(a,side*b-(side<0?d:0),w,d,c,z);
    mark(first,4.84,span,.86,0x348879);
    mark(first,.45,span,1.4,0x974f4b);
    mark(first,4.76,span,.066,0xfff7df);
    for(let x=5;x<235;x+=2) if(Math.abs(x%40-20)<14.4) mark(x,3.33,1.08,.066,0xf7efd6);
    const gap=(x:number)=>crossings.includes(x)?1.42:entries.includes(x)?1.35:5.8;
    for(let i=1;i<breaks.length;i++){
      const x=breaks[i-1]+gap(breaks[i-1]),w=breaks[i]-gap(breaks[i])-x;
      if(w<=.1) continue;
      mark(x,0,w,.48,0x293343);
      mark(x,0,w,.46,0xa0aab3,9);
      mark(x,0,w,.32,0x59865e,11);
      mark(x,1.78,w,.19,0x202e41);
      mark(x,1.78,w,.19,0xa9baca,8);
      mark(x,1.81,w,.08,0xffedbd,11);
      for(let a=x+.2;a<x+w;a+=1.75) mark(a,1.78,.08,.18,0xffae4e,14);
    }
  }
  for(const x of crossings) {
    for(let n=0;n<22;n++) paint(x-1.17,-5.4+n*.5,2.34,.23,0xfff1d9);
  }
}
// Pillars occupy the median and the verge. The overhead board and
// canopy are separate from the posts so passing traffic goes underneath.
function islandPortal(depth:Container,upper:Container,vertical:boolean,road:number,far:boolean) {
  const tile=(a:number,b:number)=>{
    const along=far?extent-1-a:a,across=road+b;
    return vertical?{x:across,y:along}:{x:along,y:across};
  };
  const at=(a:number,b:number,z:number)=>{
    const p=project(tile(a,b),z);return [p.x,p.y] as const;
  };
  const roof=upper.addChild(fixedInk());
  for(const b of [-5.92,0,5.92]) {
    const post=depth.addChild(fixedInk());
    post.zIndex=streetDepth(tile(2.85,b),1);
    const [x,y]=at(2.85,b,0);
    post.rect(x-10,y-154,20,158).fill(0x162a3d).rect(x-6,y-150,9,145).fill(0x688998);
    for(let j=0;j<3;j++) post.rect(x-9,y-15-j*12,17,6).fill(0xffbd54);
  }
  const strip=(a:number,b:number,w:number,h:number,z:number,color:number,alpha=1)=>
    roof.poly([...at(a,b,z),...at(a+w,b,z),...at(a+w,b+h,z),...at(a,b+h,z)]).fill({color,alpha});
  strip(-.55,-6.08,3.67,12.16,145,0x192d43);
  strip(-.53,-6,3.56,12,154,0x96c2c9);
  for(let i=-6;i<6;i++) {
    strip(-.33,i+.04,3.1,.92,155,0x245268);
    strip(.12,i+.04,.56,.92,156,0x468494);
    strip(.78,i+.04,.13,.92,156,0x7bc8d4);
    strip(2.56,i+.04,.18,.92,156,0x497b8e);
  }
  for(const side of [-1,1]) for(const b of [1.1,2.55,4.09]) {
    const [x,y]=at(3,side*b,142);
    roof.roundRect(x-16,y-10,32,20,3).fill(ink);
    roof.moveTo(x-8,y-3).lineTo(x,y+4).lineTo(x+8,y-3).stroke({width:4,color:0x70ffd0});
  }
  const p=project(tile(1,0),194);
  sign(upper,road===120?"E-PASS · 0":"TRANSIT",p.x,p.y,ink);
}
const skyRoad=bend([{x:120,y:65},{x:218,y:65},{x:218,y:210},{x:22,y:210},{x:22,y:65},{x:120,y:65}],12);
function raised(deck:Graphics,path:Point[],z:number,rail=false) {
  const line=(width:number,color:number,h:number)=>{
    for(const [i,p] of path.entries()){
      const t=project(p,z+h);
      if(!i) deck.moveTo(t.x,t.y);else deck.lineTo(t.x,t.y);
    }
    deck.stroke({color,width,cap:"round",join:"round"});
  };
  line(rail?104:190,0x263849,-14);
  line(rail?106:194,0xe3dfcf,0);
  line(rail?90:175,rail?0x665b59:0x505968,1);
  if(rail) {
    line(54,0xd4e0df,2);
    line(42,0x534d50,2);
  } else line(4,sand,2);
}
function interchange(deck:Graphics,upper:Container) {
  const pier=(p:Point,z:number)=>{
    const at=project(p);
    deck.rect(at.x-16,at.y-z,32,z).fill(0x4e6175).rect(at.x-11,at.y-z,14,z).fill(0x99afba)
      .rect(at.x-38,at.y-z,76,26).fill(0x25394d);
  };
  for(let n=28;n<218;n+=8) if(!lane(n)) {
    for(const x of [22,218]) pier({x,y:n},142);
    for(const y of [65,210]) pier({x:n,y},142);
  }
  raised(deck,skyRoad,142);
  for(const x of [113.25,171.25]) for(let y=70;y<=194;y+=8) if(!lane(y)) pier({x,y},218);
  for(const x of [129,145,153]) for(const y of [59,204]) pier({x,y},218);
  for(const [i,p] of metroStops.entries()) {
    raised(deck,trainTrack(i),218,true);
    slab(deck,p.x+.46,p.y-4,1.72,8,ink,211);
    slab(deck,p.x+.46,p.y-4,1.72,8,0xe7dfc4,220);
    slab(deck,p.x+.53,p.y-4,.18,8,0xffb838,221);
    for(const y of [-3,0,3]){
      const t=project({x:p.x+1.8,y:p.y+y},220);
      deck.rect(t.x-5,t.y-124,10,124).fill(ink);
    }
    slab(deck,p.x+.88,p.y-3.6,1.46,7.2,0x317485,336);
    slab(deck,p.x+.88,p.y-3.6,1.46,7.2,0x88d7d5,346);
    const at=project(p,390);
    sign(upper,(i<4?"Central":"East")+" · "+p.y,at.x,at.y,ink);
  }
}

function footbridge(upper:Container) {
  const g=upper.addChild(fixedInk());
  for(const x of [107,109]) for(const y of [113.6,126.4]) {
    const p=project({x,y});
    g.rect(p.x-13,p.y-133,26,133).fill(ink).rect(p.x-10,p.y-133,10,132).fill(0x9ab7bf);
  }
  for(let y=110;y<130;y+=.25) {
    const h=bridgeHeight({x:108,y:y+.125});
    slab(g,106.5,y,3,.27,ink,h);
    slab(g,106.58,y,2.84,.27,0xc8d6d5,h+9);
    slab(g,106.66,y,2.68,.21,0xf1cd91,h+11);
    for(const x of [106.55,109.33]) {
      slab(g,x,y,.12,.27,0x236271,h+57);
      slab(g,x,y,.12,.27,0xb5f0df,h+60);
      if(Number.isInteger(y)){
        const rail=project({x,y},h);
        g.rect(rail.x-3,rail.y-57,6,57).fill(ink).rect(rail.x-5,rail.y-61,10,7).fill(0xffdd96);
      }
    }
  }
  for(let y=114;y<=126;y++) {
    const p=project({x:106.52,y},131),q=project({x:109.48,y},131);
    const arch=[p.x,p.y,p.x,p.y-128,p.x+74,p.y-143,q.x,q.y-132,q.x,q.y];
    if(y%2===0) g.poly(arch,false).stroke({width:10,color:0x28556b}).poly(arch,false).stroke({width:4,color:0xe5f4df});
    if(y<126) for(const j of [2,4]) {
      const [a,b,c,d]=arch.slice(j,j+4);
      g.poly([a,b,c,d,c-64,d+32,a-64,b+32]).fill({color:0x63c5d1,alpha:.42});
    }
  }
}

function terminalsArt(layer:Container,city:string,dolls:Awaited<ReturnType<typeof loadDolls>>) {
  const {air,port}=terminals(city);
  const airport=layer.addChild(new Container());
  let service:ReturnType<typeof airfield>|undefined;
  const put=(p:Point,t:Texture,w:number,z=0)=>{
    const a=layer.addChild(new Sprite(t));a.anchor.set(.5,.68);
    a.position.copyFrom(project(p,z));a.scale.set(w/t.width);
    return a;
  };
  const pier=layer.addChild(fixedInk());
  slab(pier,port.x-2,port.y,4,10,0xad774b);
  for(let k=0;k<18;k++) slab(pier,port.x-2,port.y+.52*k,4,.06,0x6e5044);
  for(const [p,label] of [[air,"Island Air · Tickets"],[port,"Ferry & yacht pier"]] as const) {
    const v=project(p,138);
    sign(layer,label,v.x,v.y,ink);
  }
  const ship=put(port,vesselTexture("ferry"),330);
  put({x:port.x-3.2,y:port.y+6},vesselTexture("yacht"),210);
  const fishing=put({x:port.x-8,y:port.y+13},vesselTexture("fishing"),135);
  return (s:number,id:string,showAir:boolean)=>{
    airport.visible=showAir;
    if(airport.visible) {
      service??=airfield(airport,city,dolls);
      service(s*1000,id);
    }
    ship.position.copyFrom(project({x:port.x+3.2,y:port.y+7+18*(1-Math.cos(s/9))},4*Math.sin(s)));
    fishing.y=project({x:port.x-8,y:port.y+13}).y+6*Math.cos(s);
  };
}

export function metropolis(parent:Container,textures:Map<string,Texture>,dolls:Awaited<ReturnType<typeof loadDolls>>) {
  const root=parent.addChild(new Container());
  root.enableRenderGroup();
  const ground=root.addChild(new Container()),depth=root.addChild(new Container()),upper=root.addChild(new Container());
  ground.enableRenderGroup();upper.enableRenderGroup();depth.sortableChildren=true;
  const harbour=parent.addChild(new Container());
  harbour.visible=false;
  let portArt:ReturnType<typeof terminalsArt>|undefined;
  let current="",animate:ReturnType<typeof terminalsArt>|undefined;
  const props:{at?:Point;root:Container;light:Container;art?:Sprite}[]=[];
  const crossingLights:{at:Point;root:Container;lamp:Graphics;vertical:boolean}[]=[];
  const signals:{at:Point;root:Container;east:Graphics;north:Graphics}[]=[];
  const trees:Sprite[]=[];
  const snowfield=fixedInk(),slush=fixedInk();
  const fleet=new Map<string,Sprite>();
  const trainEnds=new Map<number,ReturnType<typeof roadLamps>>();
  const brands=new Map<string,{day:Texture;night:Texture}>();
  function brand(name:string,color:number) {
    const label=name.replace(/ East$/,"");
    if(!companies.some(c=>c.name===label || c.supplier===label)) return;
    if(!brands.has(label)) {
      const index=companies.findIndex(c=>c.supplier===label || c.name===label);
      const levels=companies[index].supplier===label?[2,4,3,2][index]:[1,2,3,1][index];
      const paint="#"+color.toString(16).padStart(6,"0");
      const texture=(lit:boolean)=>Texture.from(facade(label,paint,levels,lit),true);
      brands.set(label,{day:texture(false),night:texture(true)});
    }
    return brands.get(label);
  }
  function* build(city:string) {
    const land=ground.addChild(fixedInk());
    slab(land,-250,-250,740,740,0x297f99);
    slab(land,-.5,-.5,extent+1,extent+1,0xffe5b6);
    slab(land,2,2,extent-4,extent-4,0x86b36b);
    for(let x=8;x<extent;x+=8) for(let y=8;y<extent;y+=8) {
      const seed=(x*7+y*11+x*y)%41;
      slab(land,x-3.9,y-3.9,7.83,7.83,[0x93bb6b,0x87b867,0x98bf70][seed%3]);
      if(seed%3===0) slab(land,x+1,y-1,2,.17,0xb1ce72);
    }
    yield;
    // Paving seams follow the two world axes. Shared geometry keeps them
    // aligned with the building entrances and the cycle lanes at any zoom.
    for(let x=7;x<234;x+=8) for(let y=7;y<234;y+=8) {
      if(lane(x) || lane(y) || x>82 && x<156 && (y>82 && y<156 || loadingStreets.some(s=>Math.abs(s-y)<7))) continue;
      if((x*y+x+y)%7===2) {
        const tree=depth.addChild(new Sprite(textures.get((x+y)%3?"tree":"pink")));
        trees.push(tree);
        tree.zIndex=streetDepth({x,y},4);
        tree.anchor.set(.5,.93);tree.position.copyFrom(project({x,y}));
        tree.scale.set(160/tree.texture.width);
      }
    }
    slab(land,85,85,71,71,0xe6d5b6);
    for(let n=85;n<156;n++) {
      slab(land,n,85,.024,71,0xbda888);slab(land,85,n,71,.024,0xbda888);
      if(n%5===0) slab(land,n,85,.17,71,0xc69372);
    }
    for(const [x,y] of [[94,101],[103,100],[97,109],[133,141],[99,136],[140,142]]) {
      slab(land,x-2.5,y-1.5,5,3,0xb48860);
      slab(land,x-2.35,y-1.35,4.7,2.7,0x80a958);
    }
    slab(land,86,138,28,14,0x91be60);
    for(let i=0;i<companies.length;i++) {
      const y=supplyY(i);
      slab(land,85,y-2.5,68,7.5,0xd5c7ae);
      slab(land,85,y+2.23,68,2.23,0x5b5b65);
      for(const x of [92,105,144]) {
        slab(land,x-1.14,y-2.1,2.28,4.4,0xffefd3);
        slab(land,x-1.03,y-2,2.06,4.3,0x76727a);
        for(let k=0;k<5;k++) slab(land,x-.88+k*.4,y-1.78,.22,.26,0xffca65);
      }
    }
    // The same retained snowpack covers all islands. Treated avenues
    // keep a thinner layer so crossings and lane markings stay legible.
    ground.addChild(snowfield);
    slab(snowfield,0,0,extent,extent,0xf6fbff);
    const network=[10,...avenues,230];
    for(const vertical of [true,false]) for(const road of network) {
      yield;
      street(ground.addChild(fixedInk()),road,vertical);
    }
    const roads=ground.addChild(fixedInk());
    for(const x of network) for(const y of network) {
      yield;
      slab(roads,x-5.8,y-5.8,11.6,11.6,0x434b59);
      for(const side of [-1,1]) for(let i=-5;i<=5;i++) {
        slab(roads,x-5.6,y+i,.56,.13,0xfff1d1);
        slab(roads,x+5.1,y+i,.56,.13,0xfff1d1);
        slab(roads,x+i,y+side*5.4,.13,.55,0xfff1d1);
      }
      const p=project({x:x+6,y:y-6});
      const signal=depth.addChild(new Container());
      signal.zIndex=streetDepth({x:x+6,y:y-6},3);
      const mast=signal.addChild(fixedInk());
      mast.rect(p.x-4,p.y-127,8,129).rect(p.x-27,p.y-151,54,43).fill(ink);
      const lamp=(offset:number)=>signal.addChild(new Graphics().circle(p.x+offset,p.y-129,9).fill(0xffffff));
      signals.push({root:signal,at:p,east:lamp(-12),north:lamp(12)});
    }
    ground.addChild(slush);
    slab(slush,0,0,extent,extent,0xe3f0fc);
    for(const road of network) for(const v of [false,true]) for(const a of crossings) {
      if(a===crossings[0]) yield;
      const side=v && road===120 && loadingStreets.some(s=>Math.abs(s-a-1.65)<1.5)?-1:1;
      const pos=v?{x:road,y:a+side*1.65}:{x:a+1.65,y:road},at=project(pos);
      const signal=depth.addChild(new Container());
      signal.zIndex=streetDepth(pos,3);
      signal.addChild(fixedInk()).rect(at.x-3,at.y-68,6,68).rect(at.x-12,at.y-82,24,29).fill(ink);
      const lamp=signal.addChild(new Graphics().circle(at.x,at.y-68,8).fill(0xffffff));
      crossingLights.push({at,root:signal,lamp,vertical:v});
    }
    for(const {x,y} of lampSites()) {
      yield;
      if(x===120 && loadingStreets.some(s=>Math.abs(s-y)<1.5)) continue;
      const p=project({x,y});
      const post=depth.addChild(fixedInk());
      post.zIndex=streetDepth({x,y},2);
      post.rect(p.x-4,p.y-159,8,161).rect(p.x-8,p.y-16,16,16).fill(ink);
      const light=depth.addChild(new Container());
      light.zIndex=post.zIndex+.0001;
      for(const side of [-1,1]) {
        post.moveTo(p.x,p.y-115).lineTo(p.x+side*33,p.y-160).lineTo(p.x+side*52,p.y-160).stroke({width:5,color:ink});
        post.rect(p.x+side*49-10,p.y-161,20,7).fill(0xffe7a7);
        glow(light,p.x+side*49,p.y-158,117,98,0xffbc58,.71);
        glow(light,p.x+side*85,p.y,300,170,0xffad42,.37);
      }
      props.push({root:post,light,at:p});
    }
    for(const x of [86,93,99,104,110,129,135,141,152]) for(const y of [86,96,106,113,126,136,141,151]) {
      if(loadingStreets.some(s=>Math.abs(s-y)<1.9) || landmarks.some(b=>Math.abs(b.x-x)<3 && Math.abs(b.y-y)<3)) continue;
      const p=project({x,y});
      const name=["tree","pink","bench","planter","palm","flowers","lamp"][(x*13+y*17)%7];
      const item=depth.addChild(new Container());item.zIndex=streetDepth({x,y},4);item.position.copyFrom(p);
      item.addChild(ellipse(53,26,0x4a3848,.19));
      const art=item.addChild(new Sprite(textures.get(name)));
      art.anchor.set(.5,.94);art.scale.set((name==="lamp"?68:name==="bench"?105:158)/art.texture.width);
      const light=item.addChild(new Container());
      if(name==="lamp") glow(light,0,-art.height*.74,159,153,0xffbc6c,.86);
      props.push({root:item,light,art});
    }
    for(const b of landmarks) {
      yield;
      if(b.name==="Airport") continue;
      const p=project(b);
      const item=depth.addChild(new Container());item.zIndex=streetDepth(b,4);item.position.copyFrom(p);
      item.addChild(ellipse(196,96,0x2d2342,.24));
      const custom=brand(b.name,b.accent);
      const art=item.addChild(new Sprite(custom?.day??textures.get(b.sprite)));art.anchor.set(.5,.81);art.scale.set(414/art.texture.width);
      const light=item.addChild(new Container());
      const windows=custom?.night??textures.get(b.sprite+"Lit");
      if(windows) {
        const overlay=light.addChild(new Sprite(windows));
        overlay.anchor.copyFrom(art.anchor);overlay.scale.copyFrom(art.scale);
      }
      glow(light,0,-56,388,245,0xffb851,.42);
      if(!custom && b.sprite!=="policeHQ" && b.sprite!=="precinct") sign(item,b.name,0,-72,b.accent);
      props.push({root:item,art,light});
    }
    for(const vertical of [false,true]) for(const road of avenues) for(const far of [false,true]) {
      yield;
      islandPortal(depth,upper,vertical,road,far);
    }
    yield;
    const deck=upper.addChild(fixedInk());
    footbridge(upper);
    interchange(deck,upper);
    yield;
    animate=terminalsArt(ground,city,dolls);
    current=city;
  }
  // A booking gives us the approach and the first half of the channel
  // to prepare the shared island geometry without blocking the handoff.
  let pending:Generator<void,void>|undefined;
  function prepare(city:string,upload:(scene:Container)=>void) {
    if(current || pending || !outer(city)) return;
    pending=build(city);
    function batch() {
      if(!pending || root.destroyed) return;
      const deadline=performance.now()+2;
      do {
        if(pending.next().done) {
          pending=undefined;
          upload(root);
          return;
        }
      } while(performance.now()<deadline);
      requestAnimationFrame(batch);
    }
    requestAnimationFrame(batch);
  }
  let links:ReturnType<typeof linkTraffic>|undefined;
  const facing=new Map<string,number>();
  type Walker=Point & {id:string;name:string;role:string;dx:number;dy:number};
  const render=(city:string,clock:number,focus:Point,w:number,h:number,walkers:Walker[],arrivals:ActorPose[],tint:number,lights:number,town:Container,motors?:MotorPose[],wet=0,cover=0)=>{
    root.visible=outer(city);
    const air=project(terminals(city).air),port=project(terminals(city).port);
    const near=(p:Point,pad=400)=>Math.abs(p.x-focus.x)<w+pad && Math.abs(p.y-focus.y)<h+pad;
    const delta=(focus.x-air.x)/128,rise=(focus.y-air.y)/64,pad=w/128+h/64+8;
    const showAir=Math.abs(delta+rise)<68+pad && Math.abs(rise-delta+28)<28+pad;
    harbour.visible=city==="town-square" && (showAir || near(port,2600));
    const s=clock/1000;
    if(harbour.visible) {
      portArt??=terminalsArt(harbour,city,dolls);
      portArt(s,city,showAir);
    }
    links??=linkTraffic(town,depth,upper,textures,dolls);
    if(!root.visible) {
      links(city,s,near,tint,lights,motors,[],[],wet);
      return;
    }
    if(!current) {
      // A reconnect can start at the destination without an approach.
      const scene=pending??build(city);
      while(!scene.next().done) continue;
      pending=undefined;
    }
    const theme=islands.find(i=>i.id===city)!;
    ground.tint=tint;
    snowfield.visible=slush.visible=cover>0;
    snowfield.alpha=.81*cover;
    slush.alpha=.21*cover;
    animate?.(s,city,showAir);
    for(const item of props) {
      item.root.visible=near(item.at??item.root,item.art?650:330);
      if(item.art) item.art.tint=tint;
      item.light.visible=item.root.visible && lights>0;
      item.light.alpha=lights;
    }
    for(const tree of trees) tree.visible=near(tree,300);
    for(const {at,root,lamp,vertical} of crossingLights) {
      root.visible=near(at,100);
      if(root.visible) lamp.tint=walkSignal(s,vertical)?0x44ff98:0xff4a3d;
    }
    for(const signal of signals) {
      signal.root.visible=near(signal.at,176);
      if(!signal.root.visible) continue;
      signal.east.tint=green(s,false)?0x4eff95:0xff4233;
      signal.north.tint=green(s,true)?0x4eff95:0xff4233;
    }
    const used=new Set<string>();
    function sprite(id:string,p:Point,texture:()=>Texture,width:number,flip=false,z=0,above=false) {
      const at=project(p,z);
      if(!near(at)) return;
      let view=fleet.get(id);
      if(!view) {
        view=(above?upper:depth).addChild(new Sprite());
        fleet.set(id,view);view.anchor.set(.5,.7);
      }
      used.add(id);
      view.visible=true;
      view.texture=texture();
      view.position.copyFrom(at);
      const host=above?upper:depth;
      if(view.parent!==host) host.addChild(view);
      view.zIndex=above?at.y+z:streetDepth(p,18);
      view.scale.set((flip?-1:1)*width/view.texture.width,width/view.texture.width);
      view.tint=tint;
      return view;
    }
    const extra:MotorPose[]=[],skyway:MotorPose[]=[];
    if(!motors) for(const road of avenues) for(const vertical of [false,true]) for(const side of [-1,1]) {
      for(let lane=0;lane<4;lane++) for(let k=0;k<6;k++) {
        const p=avenueVehicle(s,vertical,side,road,lane,k);
        const id=[road,vertical,side,lane,k].join();
        const kind=lane===3?"cycle":lane===1 && k%2===0?"motorbike":lane===2?"bus":"private";
        extra.push([id,p.x,p.y,p.heading,kind,(k*7+lane+road)%37,1]);
      }
    }
    for(const side of [1,-1]) for(let i=0;i<12;i++) {
      const d=(s/121+i/12)%1;
      const p=follow(skyRoad,side>0?d:1-d);
      if(side<0) p.heading+=Math.PI;
      p.x-=Math.sin(p.heading)*.82;p.y+=Math.cos(p.heading)*.82;
      skyway.push(["express"+side+"/"+i,p.x,p.y,p.heading,"private",i,1]);
    }
    for(let n=-1;n<=1;n++) {
      const p=shuttle(s,n*3.23);
      const carriage=sprite("metro"+n,p,()=>transportArt("metro",p.heading),280,false,222,true);
      if(carriage) {
        carriage.anchor.y=.63;
        if(lights) {
          const windows=sprite("metroGlass"+n,p,()=>transportArt("metroGlass",p.heading),280,false,222,true)!;
          windows.anchor.y=.63;windows.tint=0xffffff;windows.alpha=lights;
        }
      }
      if(n===0) continue;
      let rig=trainEnds.get(n);
      if(!rig && carriage) {
        rig=roadLamps(upper);
        upper.addChild(rig.lamps);
        trainEnds.set(n,rig);
      }
      if(rig) {
        rig.update(carriage?lights:0,wet);
        if(carriage && lights) {
          rig.orient("metro",p.heading,280);
          rig.beams.position.copyFrom(carriage.position);
          rig.lamps.position.copyFrom(carriage.position);
          if(n<0) rig.beams.visible=false;
          if(n!==p.dir) rig.lamps.visible=false;
        }
      }
    }
    if(!motors) for(const i of companies.keys()) {
      const v=deliveryAt(i,s);
      extra.push(["delivery"+i,v.x,v.y,v.side<0?Math.PI:0,"truck",i,v.parked?0:1,v.parked?v.progress:undefined]);
    }
    for(let i=0;i<110;i++) {
      const p=islandWalker(i,s);
      const row=facingRow(p.dx-p.dy,p.dx+p.dy);
      sprite("ped"+i,p,()=>dolls("visitor"+i,i%6?"blue":"red",row,Math.floor(s*8+i)%6),78,false,bridgeHeight(p),bridgeHeight(p)>0);
    }
    for(const a of arrivals) {
      if(a.action==="transfer") {
        const owned=a.sprite==="ownedcar";
        const kind=owned?"private":a.sprite==="bus"?"bus":a.sprite==="police"?"police":"taxi";
        const angle=owned?Math.atan2(a.dy??0,a.facing):a.dy?a.facing*Math.PI/2:a.facing<0?Math.PI:0;
        extra.push([a.id,a.x,a.y,angle,kind,a.vehicleModel??0,owned?0:1]);
      } else {
        const person=sprite(a.id,a,()=>dolls(a.id,a.sprite,facingRow(a.facing,a.dy??a.facing),a.action==="walk"?Math.floor(a.phase*8)%6:0),78);
        if(person) person.alpha=a.opacity??1;
      }
    }
    links(city,s,near,tint,lights,motors,extra,skyway,wet);
    for(const a of walkers) {
      const z=bridgeHeight(a);
      const row=facingRow(a.dx-a.dy,a.dx+a.dy,facing.get(a.id));
      facing.set(a.id,row);
      const person=sprite("user"+a.id,a,()=>dolls("member/"+a.id,a.role,row,a.dx||a.dy?Math.floor(s*8)%6:0),78,false,z,z>0);
      if(!person) continue;
      const parent=z>0?upper:depth;
      person.anchor.y=1;
      person.tint=0xffffff;
      const key="name"+a.id;
      const label=sprite(key,a,()=>vesselTexture("label",1,theme.color,a.name),114,false,z+96,z>0);
      if(label) {
        if(label.parent!==parent) parent.addChild(label);
        label.zIndex=person.zIndex+.0001;label.tint=0xffffff;
      }
    }
    for(const [id,sprite] of fleet) if(!used.has(id)) sprite.visible=false;
  };
  return Object.assign(render,{depth,prepare});
}
