import {facade} from "./civic.js";
import type {ActorPose} from "../../../src/world/city/frame.js";
import {Container,Graphics,Sprite,Text,Texture} from "pixi.js";
import type {Point} from "../../../src/protocol.js";
import {companies,landmarks,extent,avenues,outer,islands,crossings,metroStops,terminals} from "../../../src/world/city/archipelago.js";
import {green,walkSignal,deliveryAt,bridgeHeight,trafficAt,shuttle,lampSites,supplyY} from "../../../src/world/city/islandSchedule.js";
import {TOWN_SQUARE_HEIGHT} from "../../../src/world/townSquareLayout.js";
import {projectWorldPoint} from "./projection.js";
import {turnFrame} from "./atlas.js";
import type {loadDolls} from "./dolls.js";
import {fixedInk,ellipse} from "./ink.js";
import {glow} from "./nightFX.js";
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
function street(g:Graphics,road:number,vertical:boolean) {
  const paint=(a:number,b:number,w:number,d:number,c:number)=>vertical?
    slab(g,road+b,a,d,w,c):slab(g,a,road+b,w,d,c);
  paint(0,-6.65,extent,13.3,0xe0cda9);
  paint(0,-5.76,extent,11.52,0x454c58);
  for(const side of [-1,1]) {
    const marking=(a:number,b:number,w:number,d:number,c:number)=>paint(a,side*b-(side<0?d:0),w,d,c);
    marking(0,4.84,extent,.86,0x45877c);
    marking(0,3.39,extent,1.4,0x8a5151);
    marking(0,3.33,extent,.065,sand);
    marking(0,4.76,extent,.065,0xfff7df);
    for(let x=1;x<extent;x+=2) if(Math.abs(x%40-20)<14.5)
      marking(x,1.9,1.13,.079,0xf7efd6);
  }
  for(let x=0;x<extent;x+=40) {
    paint(x+5.8,-.5,28.4,1,0xecd7a3);
    paint(x+6,-.39,28,.78,0x619157);
  }
  for(const x of crossings) {
    paint(x-1.48,-.6,3,1.2,0x454c58);
    for(let n=0;n<22;n++) paint(x-1.17,-5.4+n*.5,2.34,.23,0xfff1d9);
  }
}

function terminalsArt(layer:Container,city:string) {
  const {air,port}=terminals(city);
  const runway=fixedInk();
  const start=air.x+5,y=air.y;
  const span=outer(city)?58:14;
  if(outer(city)) {
    slab(runway,173,174,59,12,0x677481);
    for(const edge of [174,185.6]) slab(runway,194,edge,12,.4,ink);
  }
  slab(runway,start,y-4,span,7,0x374556);
  for(const d of [-3.8,2.7]) slab(runway,start,y+d,span,.09,sand);
  for(let x=0;x<span-1;x+=2) slab(runway,start+x,y-.5,1,.08,sand);
  for(let i=0;i<6;i++) slab(runway,start+.6,y-3+i*.85,.9,.4,0xf8ebce);
  layer.addChild(runway);
  const put=(p:Point,t:Texture,w:number,z=0)=>{
    const a=layer.addChild(new Sprite(t));a.anchor.set(.5,.68);
    a.position.copyFrom(project(p,z));a.scale.set(w/t.width);
    return a;
  };
  for(let j=0;j<5;j++) {
    const p={x:start+j*(outer(city)?4.2:2.65),y:y-5.6};
    slab(runway,p.x-1,p.y-1.1,2.15,.06,sand);
    put(p,vesselTexture(j===4?"helicopter":j%2?"jet":"flight"),outer(city)?215:175);
  }
  const plane=put(air,vesselTexture("flight"),348);
  const building=put({x:air.x+2.6,y:y-2.75},vesselTexture("airport"),456);
  building.anchor.y=.83;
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
  return (s:number)=>{
    const u=s%38/38,f=u<.5?u*2:2-u*2;
    plane.position.copyFrom(project({x:start+(span-2)*f*f,y:y-.5},Math.max(0,f-.6)*650));
    plane.scale.x=Math.abs(plane.scale.x)*(u<.5?1:-1);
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
  const crossingLights:{at:Point;lamp:Graphics;vertical:boolean}[]=[];
  const signals:{east:Graphics;north:Graphics}[]=[];
  const fleet=new Map<string,Sprite>();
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
  function build(city:string) {
    current=city;
    const land=ground.addChild(fixedInk());
    slab(land,-250,-250,740,740,0x297f99);
    slab(land,-.5,-.5,extent+1,extent+1,0xffe5b6);
    slab(land,2,2,extent-4,extent-4,0x86b36b);
    for(let x=8;x<extent;x+=8) for(let y=8;y<extent;y+=8) {
      const seed=(x*7+y*11+x*y)%41;
      slab(land,x-3.9,y-3.9,7.83,7.83,[0x93bb6b,0x87b867,0x98bf70][seed%3]);
      if(seed%3===0) slab(land,x+1,y-1,2,.17,0xb1ce72);
    }
    // Paving seams follow the two world axes. Shared geometry keeps them
    // aligned with the building entrances and the cycle lanes at any zoom.
    for(let x=7;x<234;x+=8) for(let y=7;y<234;y+=8) {
      if(x>82 && x<156 && y>82 && y<156) continue;
      if((x*y+x+y)%7===2) {
        const tree=ground.addChild(new Sprite(textures.get((x+y)%3?"tree":"pink")));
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
    for(let i=0;i<4;i++) slab(land,85,supplyY(i)+2.23,68,2.23,0x5b5b65);
    const roads=ground.addChild(fixedInk());
    for(const vertical of [true,false]) for(const road of avenues) street(roads,road,vertical);
    for(const x of avenues) for(const y of avenues) {
      slab(roads,x-5.8,y-6.67,11.6,13.34,0x434b59);
      for(const side of [-1,1]) for(let i=-5;i<=5;i++) {
        slab(roads,x-5.6,y+i,.56,.13,0xfff1d1);
        slab(roads,x+5.1,y+i,.56,.13,0xfff1d1);
        slab(roads,x+i,y+side*5.4,.13,.55,0xfff1d1);
      }
      const p=project({x:x+6,y:y-6});
      const mast=ground.addChild(fixedInk());
      mast.rect(p.x-4,p.y-127,8,129).rect(p.x-27,p.y-151,54,43).fill(ink);
      const lamp=(offset:number)=>ground.addChild(new Graphics().circle(p.x+offset,p.y-129,9).fill(0xffffff));
      signals.push({east:lamp(-12),north:lamp(12)});
    }
    for(const road of avenues) for(const v of [false,true]) for(const a of crossings) {
      const at=project(v?{x:road,y:a+1.65}:{x:a+1.65,y:road});
      roads.rect(at.x-3,at.y-68,6,68).rect(at.x-12,at.y-82,24,29).fill(ink);
      const lamp=ground.addChild(new Graphics().circle(at.x,at.y-68,8).fill(0xffffff));
      crossingLights.push({at,lamp,vertical:v});
    }
    for(const {x,y} of lampSites()) {
      const p=project({x,y});
      const post=ground.addChild(fixedInk());
      post.rect(p.x-4,p.y-159,8,161).rect(p.x-8,p.y-16,16,16).fill(ink);
      const light=ground.addChild(new Container());
      for(const side of [-1,1]) {
        post.moveTo(p.x,p.y-115).lineTo(p.x+side*33,p.y-160).lineTo(p.x+side*52,p.y-160).stroke({width:5,color:ink});
        post.rect(p.x+side*49-10,p.y-161,20,7).fill(0xffe7a7);
        glow(light,p.x+side*49,p.y-158,117,98,0xffbc58,.71);
        glow(light,p.x+side*85,p.y,300,170,0xffad42,.37);
      }
      props.push({root:post,light,at:p});
    }
    for(const x of [86,93,99,104,110,129,135,141,152]) for(const y of [86,96,106,113,126,136,141,151]) {
      if(landmarks.some(b=>Math.abs(b.x-x)<3 && Math.abs(b.y-y)<3)) continue;
      const p=project({x,y});
      const name=["tree","pink","bench","planter","palm","flowers","lamp"][(x*13+y*17)%7];
      const item=depth.addChild(new Container());item.zIndex=p.y;item.position.copyFrom(p);
      item.addChild(ellipse(53,26,0x4a3848,.19));
      const art=item.addChild(new Sprite(textures.get(name)));
      art.anchor.set(.5,.94);art.scale.set((name==="lamp"?68:name==="bench"?105:158)/art.texture.width);
      const light=item.addChild(new Container());
      if(name==="lamp") glow(light,0,-art.height*.74,159,153,0xffbc6c,.86);
      props.push({root:item,light,art});
    }
    for(const b of landmarks) {
      if(b.name==="Airport") continue;
      const p=project(b);
      const item=depth.addChild(new Container());item.zIndex=p.y;item.position.copyFrom(p);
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
    for(const [x,y] of [[6,120],[234,120],[120,6],[120,234]]) {
      const p=project({x,y},76);
      const toll=ground.addChild(fixedInk());
      for(let j=-3;j<=3;j++) {
        const dx=j*94,dy=(x===120?1:-1)*dx*.5;
        toll.rect(p.x+dx-6,p.y+dy-28,12,104).fill(ink).rect(p.x+dx-10,p.y+dy-28,20,12).fill(0x42f2a1);
      }
      sign(ground,"E-PASS · 0",p.x,p.y-40,ink);
    }
    const deck=upper.addChild(fixedInk());
    for(const x of [107,109]) for(const y of [113,127]) {
      const p=project({x,y});
      deck.rect(p.x-9,p.y-133,18,133).fill(ink);
    }
    for(let y=110;y<130;y+=.25) {
      const h=bridgeHeight({x:108,y:y+.125});
      slab(deck,106.5,y,3,.27,ink,h);
      slab(deck,106.65,y,2.7,.27,0xe8bb78,h+4);
      for(const x of [106.55,109.33]) {
        slab(deck,x,y,.12,.27,0x27706e,h+37);
        if(Number.isInteger(y)) {
          const rail=project({x,y},h);
          deck.rect(rail.x-3,rail.y-37,6,37).fill(ink);
        }
      }
    }
    // The metro runs on its own north-south viaduct and the expressway
    // crosses east-west north of the developed district.
    for(let n=8;n<=232;n+=8) {
      if(n%40) {
        const p=project({x:n,y:65});deck.rect(p.x-10,p.y-141,20,141).fill(ink);
      }
    }
    for(const y of [72,87,97,107,127,137,147,153,167,177,187,192]) {
      const q=project({x:113.25,y});
      deck.rect(q.x-13,q.y-215,26,215).fill(0x566174);
    }
    slab(deck,2,63.1,236,3.8,ink,137);
    slab(deck,2,63.2,236,3.6,0x657081,142);
    for(let n=4;n<238;n+=2) slab(deck,n,65,1,.06,sand,143);
    slab(deck,112,69,2.5,126,ink,216);
    for(let n=70;n<195;n+=.6) slab(deck,112.1,n,2.32,.19,0x705854,217);
    for(const x of [112.32,112.98,113.52,114.17]) slab(deck,x,69,.07,126,0xdce3da,218);
    for(const p of metroStops) {
      slab(deck,114.5,p.y-3,1.4,6,sand,219);
      const at=project(p,282);
      sign(upper,"M · "+p.y,at.x,at.y,ink);
    }
    animate=terminalsArt(ground,city);
  }
  type Walker=Point & {id:string;name:string;role:string;moving:boolean};
  return (city:string,clock:number,focus:Point,w:number,h:number,walkers:Walker[],arrivals:ActorPose[],tint:number,lights:number)=>{
    root.visible=outer(city);
    const air=project(terminals(city).air),port=project(terminals(city).port);
    const near=(p:Point,pad=400)=>Math.abs(p.x-focus.x)<w+pad && Math.abs(p.y-focus.y)<h+pad;
    harbour.visible=city==="town-square" && (near(air,1700) || near(port,2600));
    const s=clock/1000;
    if(harbour.visible) {
      portArt??=terminalsArt(harbour,city);
      portArt(s);
    }
    if(!root.visible) return;
    if(!current) build(city);
    const theme=islands.find(i=>i.id===city)!;
    ground.tint=tint;
    animate?.(s);
    for(const item of props) {
      item.root.visible=near(item.at??item.root,item.art?650:330);
      if(item.art) item.art.tint=tint;
      item.light.visible=item.root.visible && lights>0;
      item.light.alpha=lights;
    }
    for(const {at,lamp,vertical} of crossingLights) {
      lamp.visible=near(at,90);
      if(lamp.visible) lamp.tint=walkSignal(s,vertical)?0x44ff98:0xff4a3d;
    }
    for(const signal of signals) {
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
      view.zIndex=at.y+z;
      view.scale.set((flip?-1:1)*width/view.texture.width,width/view.texture.width);
      view.tint=tint;
      return view;
    }
    const motor=(model:number,side:number,bus=false)=>textures.get(turnFrame(textures,model,side<0,0,bus?"bus":undefined))!;
    for(const road of avenues) for(const vertical of [false,true]) for(const side of [-1,1]) {
      for(let lane=0;lane<4;lane++) for(let k=0;k<6;k++) {
        const {along}=trafficAt(s,vertical,side,lane,k);
        const across=road+side*[1.21,2.61,4.05,5.31][lane]*(vertical?-1:1);
        const p=vertical?{x:across,y:along}:{x:along,y:across};
        // The north-south road dips under the airport apron.
        if(vertical && road===200 && along>174 && along<186) continue;
        const bike=lane===3,moto=lane===1 && k%2===0;
        const id=[road,vertical,side,lane,k].join();
        sprite(id,p,()=>bike || moto?vesselTexture(bike?"cycle":"motorbike",side):
          motor((k*7+lane+road)%37,side,lane===2),bike?84:moto?114:lane===2?350:195,vertical);
      }
    }
    for(const side of [1,-1]) for(let i=0;i<12;i++) {
      const d=(s*5.6+i*20)%240;
      sprite("express"+side+"/"+i,{x:side>0?d:240-d,y:65+side*.86},()=>motor(i,side),175,false,145,true);
    }
    const train=shuttle(s);
    for(let n=-1;n<=1;n++) sprite("metro"+n,{x:train.x,y:train.y+n*3.23},
      ()=>vesselTexture("metro",train.dir),260,true,222,true);
    for(const [i,c] of companies.entries()) {
      const v=deliveryAt(i,s);
      sprite("delivery"+i,v,()=>vesselTexture("truck",v.side,c.brand,c.supplier),247);
      if(v.parked) {
        const p={x:v.x+1.55,y:v.y-.62-1.45*Math.sin(v.progress*Math.PI)};
        sprite("box"+i,p,()=>vesselTexture("crate"),39,false,17);
        sprite("loader"+i,p,()=>dolls("loader"+i,"cashier",0,Math.floor(s*8)%6),78);
      }
    }
    for(let i=0;i<110;i++) {
      const u=(s*(1+i%4*.13)+i*9.73)%48,side=u<24?1:-1;
      const p={x:(i%2?86:126)+Math.abs(24-u),y:[86,96,106,113,126,136,151][i%7]};
      if(i%12===0) {
        const t=(s+i*1.65)%36;
        p.x=108+((i/12)%3-1)*.52;p.y=110+20*(1-Math.abs(t-18)/18);
      }
      sprite("ped"+i,p,()=>dolls("visitor"+i,i%6?"blue":"red",side>0?1:5,Math.floor(s*8+i)%6),78,false,bridgeHeight(p),i%12===0);
    }
    for(const a of arrivals) {
      if(a.action==="transfer") {
        const role=a.sprite==="bus"?"bus":a.sprite==="police"?"police":"taxi";
        const car=sprite(a.id,a,()=>textures.get(turnFrame(textures,0,a.facing<0,0,role))!,role==="bus"?350:186,!!a.dy);
        if(car) car.alpha=Math.min(1,a.phase,92-a.phase);
      } else {
        const person=sprite(a.id,a,()=>dolls(a.id,a.sprite,a.facing>0?1:5,a.action==="walk"?Math.floor(a.phase*8)%6:0),78);
        if(person) person.alpha=a.opacity??1;
      }
    }
    for(const a of walkers) {
      const z=bridgeHeight(a);
      const person=sprite("user"+a.id,a,()=>dolls("member/"+a.id,a.role,0,a.moving?Math.floor(s*8)%6:0),78,false,z,true);
      if(!person) continue;
      const parent=upper;
      if(person.parent!==parent) parent.addChild(person);
      person.anchor.y=1;
      person.tint=0xffffff;
      const key="name"+a.id;
      const label=sprite(key,a,()=>vesselTexture("label",1,theme.color,a.name),114,false,z+96,true);
      if(label) {
        if(label.parent!==parent) parent.addChild(label);
        label.zIndex=person.zIndex+.1;label.tint=0xffffff;
      }
    }
    for(const [id,sprite] of fleet) if(!used.has(id)) sprite.visible=false;
  };
}
