import { fixedInk, ellipse } from "./ink.js";
import {placeAtDepth} from "./streetLayer.js";
import { ocean, sand } from "./coast.js";
import { siteLights, streetLights } from "./nightFX.js";
import { garageViews } from "./garages.js";
import type { CityFrame } from "../../../src/world/city/frame.js";
import type { climateAt } from "../../../src/world/city/climate.js";
import { Container, Graphics, Sprite, Texture } from "pixi.js";
import type { Point } from "../../../src/protocol.js";
import {
  COAST_START, BOULEVARDS, SIDE_CROSSINGS, PARK, scenery, TOWN_SQUARE_BUILDING_FOOTPRINTS, TOWN_SQUARE_BUS_TERMINAL,
  TOWN_SQUARE_HEIGHT, TOWN_SQUARE_WIDTH, townSquareTiles
} from "../../../src/world/townSquareLayout.js";
import { depthKey, streetDepth, projectWorldPoint } from "./projection.js";
import type { Visit } from "./visits.js";
import { apartmentWindows, opaque } from "./atlas.js";
import { TRAFFIC_ROADS } from "../../../src/world/city/cityLayout.js";

import { depotArt } from "./depots.js";
import { blocksInView, BLOCK, blockKey } from "./streaming.js";
const project = (p: Point) => projectWorldPoint(p, TOWN_SQUARE_HEIGHT);
const darken=(a:number,b:number)=>[16,8,0].reduce((rgb,k)=>
  rgb | Math.round(((a>>k)&255)*((b>>k)&255)/255)<<k,0);
function pavement(x: number, y: number) {
  const kind = townSquareTiles[y][x];
  if(y>=COAST_START && kind!=="boardwalk") return "sand"+((x*7+y*13+x*y)%6);
  if (["road", "roadMark", "crosswalk", "busTerminal"].includes(kind)) return "asphalt";
  if (kind==="plaza" && (x>71 || y>71)) return "plaza";
  if (kind==="platform") return "cobblestone";
  if (kind==="boardwalk") return "brick-pavers";
  if (x>=24 && x<31 && y>=30 && y<=42) return x===27 || x===30 ? "brick-pavers":"sidewalk";
  if (x >= 28 && x <= 44 && y >= 30 && y <= 42) {
    const distance = Math.hypot(x - PARK.x, y - PARK.y);
    if (distance < 3.5) return "plaza";
    if (x === 36 || y === 36 || Math.abs(x - 36) === 6 || Math.abs(y - 36) === 6) return "brick-pavers";
    if (["tree", "pink", "flowers", "lamp", "birds", "sun"].includes(kind)) return "grass";
    return "sidewalk";
  }
  if (["tree", "pink", "grass", "palm", "flowers"].includes(kind)) return "grass";
  return "sidewalk";
}

function painter(g:Graphics) {
  return (x:number,y:number,w:number,h:number,color:number)=>{
    g.poly([[x,y],[x+w,y],[x+w,y+h],[x,y+h]].flatMap(([x,y])=>{
      const p=project({x,y});
      return [p.x,p.y];
    })).fill(color);
  };
}

function streetPaint(left:number,top:number) {
  const g=fixedInk(), strip=painter(g);
  const right=left+BLOCK,bottom=top+BLOCK;
  for (const road of TRAFFIC_ROADS) {
    const y=road.centerY;
    if (y<top || y>=bottom) continue;
    for (let i=left;i<right;i++) {
      if (BOULEVARDS.some(x=>Math.abs(x-i)<2)) continue;
      strip(i-.5,y-1.78,1,3.56,0x454451);
      if (road.crossings.includes(i)) {
        for (let k=0;k<10;k++) strip(i-.44,y-1.59+.33*k,.88,.16,0xfffaea);
        strip(i-.86,y+.03,.075,1.52,0xfffaea);
        strip(i+.79,y-1.55,.075,1.52,0xfffaea);
      } else if (i%2===0) strip(i-.45,y-.035,.9,.07,0xfff8e8);
      if (y!==27 || i<31 || i>41) strip(i-.5,y-1.76,1,.06,0xfff6d6);
      strip(i-.5,y+1.7,1,.06,0xfff6d6);
    }
  }
  for (const x of BOULEVARDS) {
    if (x<left || x>=right) continue;
    for (let y=top;y<Math.min(bottom,COAST_START);y++) {
      strip(x-1.78,y-.5,3.56,1,0x454451);
      if (TRAFFIC_ROADS.some(r=>Math.abs(r.centerY-y)<2)) continue;
      if (SIDE_CROSSINGS.includes(y)) {
        for (let k=0;k<10;k++) strip(x-1.59+.33*k,y-.44,.16,.88,0xfffaea);
        strip(x-1.55,y-.86,1.52,.075,0xfffaea);
        strip(x+.03,y+.79,1.52,.075,0xfffaea);
      } else if (y%2===0) strip(x-.035,y-.45,.07,.9,0xfff8e8);
      for (const offset of [-1.76,1.7]) strip(x+offset,y-.5,.06,1,0xfff6d6);
    }
  }
  if (left===0 || top===0 || right===TOWN_SQUARE_WIDTH) {
    for(let i=0;i<BLOCK;i++) {
      if(top===0) {
        const y=-.95;
        strip(left+i-.5,y,1,.45,0xb88256); strip(left+i-.5,y+.14,1,.07,0xf3c895);
      }
      for(const x of [left===0?-.95:undefined,right===TOWN_SQUARE_WIDTH?right-.5:undefined]) {
        if(x===undefined) continue;
        strip(x,top+i-.5,.45,1,0xb88256); strip(x+.14,top+i-.5,.07,1,0xf3c895);
      }
    }
  }
  if (!(left<=55 && right>55 && top<=36 && bottom>36)) return g;
  for (let y=30;y<=42;y++) for (const x of [53.4,57.43]) {
    if (x>54 && y>=40 || y===36) continue;
    strip(x,y-.5,.12,1,0x7b5541);
    strip(x+.06,y-.5,.06,1,0xf6d49a);
  }
  for (let x=58;x<71;x++) if (x!==64) strip(x-.5,39.36,1,.18,0x926843);
  return g;
}

function busBay() {
  const g=fixedInk(), strip=painter(g);
  const b = TOWN_SQUARE_BUS_TERMINAL;
  strip(b.x - .5, b.y - .5, b.width, 1.37, 0xb9aea0);
  strip(b.x - .5, b.y + .87, b.width, .08, 0xffc35c);
  strip(b.x + 2.3, b.y + 1.05, .06, 1.3, 0xfff6d6);
  strip(b.x + 7.7, b.y + 1.05, .06, 1.3, 0xfff6d6);
  return g;
}

function mosaic() {
  const center = project(PARK);
  const g = new Graphics();
  g.position.copyFrom(center);
  for (const [r, color, w] of [[263,0x9e664f,12],[262,0xffe6a5,6],[248,0x89755b,3],[168,0x4a938a,9],[166,0xffe4a1,3]]) {
    g.ellipse(0,0,r,r/2).stroke({ width:w, color });
  }
  for (let i = 0; i < 24; i++) {
    const a = i * Math.PI / 12;
    const point = (r:number, angle:number) => [r * Math.cos(angle), .5 * r * Math.sin(angle)];
    g.poly([...point(174,a),...point(208,a+.065),...point(241,a),...point(208,a-.065)])
      .fill({ color: i % 2 ? 0xc38354 : 0x518e87, alpha:.83 }).stroke({ width:2, color:0xffedbd });
  }
  return g;
}

export function createTown(ground: Container, depth: Container, textures: Map<string, Texture>,lighting:Graphics) {
  type Site=Visit & {width:number;building?:boolean;address?:string};
  type Target=Site & {art:Sprite;windows?:ReturnType<typeof apartmentWindows>;glow?:ReturnType<typeof siteLights>;lit?:Sprite;frost?:Sprite};
  type Block={active:boolean;depots:Container[];floor:Container;ink:Container;
    paintBounds?:{minX:number;minY:number;maxX:number;maxY:number};
    objects:Container[];sites:Target[];snow?:Graphics;rain?:Graphics;x0:number;y0:number;water:boolean};
  // Pools sit below every sortable object. A passing car cannot change
  // their order, even when it overtakes another car.
  const pools=depth.addChild(new Container());
  pools.zIndex=-3;
  pools.enableRenderGroup();
  pools.sortableChildren=true;
  const lamps=streetLights(depth,pools);
  const parking=garageViews(depth);
  const grass=new Map<Sprite,number>();
  let currentSeason="",lastLampFrame=-1,hasLampImage=false;
  function lawnColor(base:number) {
    return currentSeason==="Winter"?0xccbbb7:currentSeason==="Autumn"?0xffc578:currentSeason==="Summer"?0xdbeb99:base;
  }
  const chunks=new Map<string,Block>();
  const catalog=new Map<string,Site[]>();
  const targets:Site[]=[];
  const fountains=new Map<Sprite,{root:Container;streams:Container[][]}>();
  const terrain=ground.addChild(new Container()),paint=ground.addChild(new Container());
  // Street paint extends into neighboring blocks. Put precipitation above
  // the entire road pass so streaming order cannot clear stripes of snow.
  const surface=ground.addChild(new Container());
  // Keep static ground batches intact when an actor changes depth.
  terrain.enableRenderGroup();
  paint.enableRenderGroup();
  surface.enableRenderGroup();
  const tide=ocean(ground);
  for(let i=0;i<6;i++) textures.set("sand"+i,sand(i));
  const sizes:Record<string,number>={policeHQ:404,hospital:403,house:276,museum:359,tower:291,office:340,hotel:338,mall:362,cinema:321,apartment:332,wheel:356};
  function register(site:Site) {
    targets.push(site);
    const key=blockKey(site.tile);
    if (!catalog.has(key)) catalog.set(key,[]);
    catalog.get(key)!.push(site);
  }
  for (const b of TOWN_SQUARE_BUILDING_FOOTPRINTS)
    register({address:b.id,sprite:b.sprite,tile:{x:b.x+1,y:b.y+1},width:sizes[b.sprite]??305,building:true});
  for (const item of scenery) register({sprite:item.sprite,tile:item,width:item.width});
  register({sprite:"boat",tile:{x:55.5,y:33},width:132});
  register({sprite:"bridge",tile:{x:55.5,y:36},width:334});
  function precipitation(block:Block,frozen:boolean) {
    const {x0,y0}=block;
    const layer=surface.addChild(fixedInk());
    const snow=frozen?layer:undefined,rain=frozen?undefined:layer;
    for(let y=y0;y<y0+BLOCK;y++) for(let x=x0;x<x0+BLOCK;x++){
      // Cache the drainage pattern with its terrain block. Water recedes
      // from high spots first and snow stays thinner on salted lanes.
      if(townSquareTiles[y][x]==="water") continue;
      const kind=pavement(x,y);
      const {x:u,y:v}=project({x,y});
      const road=kind==="asphalt",lawn=kind==="grass";
      snow?.poly([u-64,v,u,v-32,u+64,v,u,v+32]).fill({color:0xf5fbff,alpha:road?.31:lawn?.93:.68});
      const seed=(x*71+y*23+x*y)%19;
      if(road && rain) {
        rain.poly([u-64,v,u,v-32,u+64,v,u,v+32]).fill({color:0x29476a,alpha:.27});
        if(seed%3===1) {
          const left=u+seed-8,top=v-5+seed%11;
          const edge=Array.from({length:16},(_,i)=>{
            const a=i*Math.PI/8,r=20+seed+6*Math.sin(a*3+seed)+3*Math.cos(a*5);
            return [Math.round(left+Math.cos(a)*r),Math.round(top+Math.sin(a)*r*.33)];
          }).flat();
          rain.poly(edge).fill({color:0x81aec9,alpha:.4});
          rain.rect(left-13,top-3,13,1.6).rect(left+3,top-3,6,1.6).rect(left-4,top+2,16,1.6)
            .fill({color:0xc2ebff,alpha:.72});
        }
      }
    }
    return layer;
  }
  function makeBlock(x0:number,y0:number,key:string) {
    const floor=terrain.addChild(new Container()),ink=paint.addChild(new Container());
    const block:Block={active:true,floor,ink,depots:[],objects:[],sites:[],x0,y0,water:false};
    chunks.set(key,block);
    for(let y=y0;y<y0+BLOCK;y++) for(let x=x0;x<x0+BLOCK;x++){
      if (townSquareTiles[y][x]==="water") {block.water=true;continue;}
      const kind=pavement(x,y);
      const tile=floor.addChild(new Sprite(textures.get(kind)));
      tile.anchor.set(.5);
      tile.position.copyFrom(project({x,y}));
      tile.setSize(131,66);
      if (kind==="asphalt") tile.tint=0xfff1dd;
      if (kind==="sidewalk") tile.tint=0xffefd7;
      if (kind==="grass") {
        const base=(x*7+y)%3===0?0xe9f5cb:0xffffff;
        grass.set(tile,base);
        tile.tint=lawnColor(base);
      }
    }
    ink.addChild(streetPaint(x0,y0));
    if(y0>=COAST_START) {
      const rugs=ink.addChild(new Graphics()),piece=painter(rugs);
      for(let x=x0;x<x0+BLOCK;x++) if(x%8===2) {
        const index=(x-2)/8,y=COAST_START+6+(index*5%7);
        if(y<y0 || y>=y0+BLOCK) continue;
        const col=[0xed6757,0x35a6b6,0xf7a539,0x967ac4][index%4];
        piece(x-.02,y+.04,.79,1.47,0xd3ad85);
        piece(x,y,.76,1.44,0xfff9e9);
        for(let i=0;i<4;i++) piece(x+.03,y+.13+i*.35,.7,.16,col);
        const p=project({x:x+.93,y:y+.25});
        rugs.ellipse(p.x,p.y+8,13,6).fill(0xdfbd8c);
        rugs.circle(p.x,p.y,11).fill(0xee6744);
        rugs.circle(p.x-4,p.y-2,7).fill(0xfffcdf);
        rugs.circle(p.x-4,p.y-5,4).fill(0x419abd);
      }
    }
    if (key===blockKey(PARK)) ink.addChild(mosaic());
    if (key===blockKey(TOWN_SQUARE_BUS_TERMINAL)) ink.addChild(busBay());
    depotArt(key,depth,block.depots);
    block.objects.push(...block.depots);
    parking.load(key,block.objects);
    lamps.load(key,block.objects);
    const shadows=ink.addChild(fixedInk());
    for (const site of catalog.get(key)??[]) {
      const {sprite,tile:p,width,building}=site;
      const art=depth.addChild(new Sprite(textures.get(sprite)));
      block.objects.push(art);

      const center=project(p);
      const lift=textures.has(sprite+"1")?width*.22:width*(building ? .21:sprite==="fountain" ? .145:.09);
      art.anchor.set(.5,1);
      art.position.set(center.x,center.y+lift+(sprite==="bridge"?33:0));
      art.scale.set(width/art.texture.width);
      art.zIndex=textures.has(sprite+"1")?depthKey(p,-205):streetDepth(p,4);
      const mask=(suffix:string)=>{
        const texture=textures.get(sprite+suffix);
        if(!texture) return;
        const overlay=depth.addChild(new Sprite(texture));
        overlay.position.copyFrom(art.position);
        overlay.scale.copyFrom(art.scale);
        overlay.anchor.copyFrom(art.anchor);
        overlay.zIndex=art.zIndex+.0001;
        overlay.visible=false;
        block.objects.push(overlay);
        return overlay;
      };
      const glow=siteLights(depth,pools,art,sprite,!!building);
      if(glow) block.objects.push(glow.light,glow.pool);
      const lit=mask("Lit");
      const windows=sprite==="apartment" && lit?apartmentWindows(lit.texture):undefined;
      block.sites.push({...site,art,glow,lit,windows,frost:mask("Snow")});
      if(building || sprite==="tree" || sprite==="pink" || sprite==="palm") {
        const x=center.x,y=center.y,a=width*.45,b=width*.19;
        const reach=Math.min(art.height*.39,178);
        shadows.poly([x-a,y,x-a-reach,y-reach*.21,x-reach,y-b-reach*.21,
          x+a-reach,y-reach*.21,x+a,y,x,y+b]).fill({color:0x301f3a,alpha:.14});
        ink.addChild(ellipse(a,b,0x41212a,.16)).position.set(x-6,y+4);
      }
      if (sprite!=="boat") ink.addChild(ellipse(width*.47,width*(building ? .23:.12),0x382f28,.18))
        .position.set(center.x+width*.065,center.y);
      if (sprite==="fountain") {
        const root=depth.addChild(new Container());
        block.objects.push(root);
        root.position.copyFrom(art.position);
        root.enableRenderGroup();
        root.zIndex=art.zIndex+1;
        root.scale.set(width/225);
        const streams=Array.from({length:10},()=>[
          ...Array.from({length:4},(_,i)=>root.addChild(ellipse(1.9,2,i%2?0xffffff:0x9cefff,.88))),
          root.addChild(new Graphics().ellipse(0,0,14,5).stroke({width:1.7,color:0xffffff}))
        ]);
        fountains.set(art,{root,streams});
      }
    }
    // Painted lines, shadows and the plaza mosaic never move. Their extent
    // differs from both the tall roofs in this block and its paving.
    const {minX,minY,maxX,maxY}=ink.getLocalBounds();
    block.paintBounds={minX,minY,maxX,maxY};
    return block;
  }
  function unload(key:string,block:Block) {
    for (const {art,windows} of block.sites) {
      windows?.release();
      fountains.delete(art);
      lights.get(art)?.destroy();
      lights.delete(art);
    }
    for (const item of block.objects) {lamps.remove(item);parking.remove(item);item.destroy({children:true});}
    for(const tile of block.floor.children) grass.delete(tile as Sprite);
    block.floor.destroy({children:true});
    block.rain?.destroy();
    block.snow?.destroy();
    block.ink.destroy({children:true});
    chunks.delete(key);
  }
  let shown:Target[]=[];
  let inRange:Target[]=[];
  let region="";
  let pending:ReturnType<typeof blocksInView>=[];
  let keep=new Set<string>();
  function display(block:Block,visible:boolean,paving:boolean,showInk=visible) {
    block.floor.visible=paving;
    block.ink.visible=showInk;
    if(block.active===visible) return;
    block.active=visible;
    for(const obj of block.objects) obj.visible=visible;
  }
  function stream(focus:Point,w:number,h:number,wet:number,cover:number) {
    const id=[Math.floor(focus.x/32),Math.floor(focus.y/24),Math.ceil(w/32),Math.ceil(h/24)].join("/");
    if(id!==region) {
      region=id;
      keep=new Set();
      shown=[];
      pending=[];
      for(const cell of blocksInView(focus,w,h)) {
        const {x,y,visible,paving}=cell;
        const key=blockKey(cell);
        keep.add(key);
        let block=chunks.get(key);
        if(!block && !visible) {pending.push(cell);continue;}
        block??=makeBlock(x,y,key);
        const box=block.paintBounds;
        // Include two camera buckets for simultaneous zoom and pan.
        const showInk=visible && (!box || (box.maxX>=focus.x-w-68 && box.minX<=focus.x+w+68 &&
          box.maxY>=focus.y-h-52 && box.minY<=focus.y+h+52));
        display(block,visible,paving,showInk);
        if(visible) shown.push(...block.sites);
      }
      // Build the nearest edge first, even when reversing a zoom.
      const gap=(p:Point)=>Math.max(Math.abs((p.x-p.y+TOWN_SQUARE_HEIGHT)*64-focus.x)-w,
        Math.abs((p.x+p.y+8)*32-focus.y)-h);
      pending.sort((a,b)=>gap(b)-gap(a));
      for(const [key,block] of chunks) if(!keep.has(key)) display(block,false,false);
      // The streaming margin includes neighboring blocks. Avoid updating
      // hundreds of hidden roofs while retaining them for the next pan.
      inRange=shown.filter(site=>{
        const {art,sprite,lit,frost,glow}=site;
        if(sprite==="boat" || Math.abs(focus.x-art.x)<w+Math.max(art.width*.83,125)+72 &&
          art.y-focus.y > -h-145 && art.y-focus.y < h+art.height+105) return true;
        art.visible=false;
        if(lit) lit.visible=false;
        if(frost) frost.visible=false;
        if(glow) glow.light.visible=glow.pool.visible=false;
        return false;
      });
    }
    // Preserve a bounded ring through zoom reversals. Spend at most one
    // speculative build and one eviction per tick, never delay visible art.
    const next=pending.pop();
    if(next) warm(next,wet,cover);
    if(chunks.size>Math.max(96,keep.size+12)) {
      for(const [key,block] of chunks) if(!keep.has(key)) {unload(key,block);break;}
    }
  }
  function warm(p:Point,wet:number,cover:number) {
    const key=blockKey(p);
    if(chunks.has(key)) return;
    const block=makeBlock(p.x,p.y,key);
    display(block,false,false);
    if(wet>.005) block.rain=precipitation(block,false);
    if(cover>.005) block.snow=precipitation(block,true);
  }
  let arrival="",approach:Point[]=[];
  const sparkles = depth.addChild(new Graphics());
  sparkles.zIndex=65000;
  const lights = new Map<Sprite, Graphics>();
  let burst: {p:Point; start:number; color:number} | undefined;
  return {
    targets,
    // While another shore is visible, build one hidden receiving block
    // per frame. Use the portal, port or air terminal, not the final curb.
    prepare(at:Point,w:number,h:number,wet:number,cover:number) {
      const key=blockKey(at);
      if(arrival!==key) {
        arrival=key;
        const focus=project(at);
        approach=blocksInView(focus,w,h).filter(p=>p.visible && !chunks.has(blockKey(p)));
        const gap=(p:Point)=>Math.abs(p.x-at.x)+Math.abs(p.y-at.y);
        approach.sort((a,b)=>gap(b)-gap(a));
      }
      const next=approach.pop();
      if(next) warm(next,wet,cover);
    },
    celebrate(v:Visit) {
      const color = ["pink","flowers","planter"].includes(v.sprite)?0xff91bc:
        ["fountain","boat"].includes(v.sprite)?0x87ffff:v.sprite==="tree"?0xc0f059:0xffdd57;
      burst={p:project(v.tile),start:performance.now(),color};
    },
    light(v:Visit) {
      const art=shown.find(t=>t.tile===v.tile)?.art;
      if (!art) return false;
      const current=lights.get(art);
      if (current) {
        current.destroy();
        lights.delete(art);
        return false;
      }
      const bulbs = depth.addChild(new Graphics());
      bulbs.zIndex=art.zIndex+1;
      bulbs.position.copyFrom(art.position);
      const count=v.sprite==="lamp"?1:13;
      for (let i=0;i<count;i++) {
        const x=count===1?-art.width*.24:art.width*.78*(i/12-.5);
        const y=count===1?-art.height*.83:-art.height*(.58+.12*Math.cos(i*Math.PI/6));
        bulbs.circle(x,y,28).fill({color:0xffbd39,alpha:.22});
        bulbs.rect(x-7,y-7,14,14).fill(i%2?0xff845b:0xffde5b);
        bulbs.rect(x-4,y-4,8,8).fill(0xfffee6);
      }
      lights.set(art,bulbs);
      return true;
    },
    pick(p: Point) {
      return shown.filter(({art}) => art.visible && art.alpha > .6 &&
        opaque(art.texture,(p.x-art.x)/art.width+.5,1+(p.y-art.y)/art.height))
        .sort((a,b)=>b.art.zIndex-a.art.zIndex)[0];
    },
    update(focus: Point, halfWidth: number, halfHeight: number, time: number, following:boolean, subject:Point, sky?:ReturnType<typeof climateAt>,frame?:CityFrame) {
      const cover=sky?.cover??0,wet=sky?.wet??0;
      arrival="";
      stream(focus,halfWidth,halfHeight,wet,cover);
      parking.update(focus,halfWidth,halfHeight,frame);
      let water=false;
      for(const block of chunks.values()) {
        const show=block.floor.visible;
        if(show && block.water) water=true;
        if(block.active) for(const yard of block.depots) yard.tint=sky?.tint??0xffffff;
        if(show && cover>.005) block.snow??=precipitation(block,true);
        if(show && wet>.005) block.rain??=precipitation(block,false);
        if(block.snow) {block.snow.visible=show && cover>.005;block.snow.alpha=cover;}
        if(block.rain) {block.rain.visible=show && wet>.005;block.rain.alpha=wet;}
      }
      tide(time,focus,halfWidth,halfHeight,water);
      const season=sky?.season??"Spring";
      if(season!==currentSeason) {
        currentSeason=season;
        for(const [tile,base] of grass) tile.tint=lawnColor(base);
      }
      const intensity=sky?.lights??0;
      lamps.update(intensity,wet,focus,halfWidth,halfHeight);
      const night=!!sky?.night;
      const lampFrame=night?Math.floor(time/420):-1;
      const drawLamps=lampFrame!==lastLampFrame;
      if(drawLamps && (night || hasLampImage)) {
        lighting.clear();
        hasLampImage=night;
      }
      lastLampFrame=lampFrame;
      for(const {art,sprite,tile,lit,frost,glow,windows,address} of inRange) {
        art.tint=sky?.tint??0xffffff;
        if(textures.has(sprite+"1")) {
          const frame=Math.floor(time/260+tile.y)%6;
          const texture=textures.get(sprite+(frame||""))!;
          if(art.texture!==texture) art.texture=texture;
        }
        if(sprite==="tree" || sprite==="pink" || sprite==="palm") {
          const texture=textures.get(sprite==="tree" && season==="Spring" && tile.x%3===0?"pink":sprite==="pink" && season!=="Spring"?"tree":sprite)!;
          if(art.texture!==texture) art.texture=texture;
          if(season==="Autumn" || season==="Winter") {
            const base=season==="Winter"?0xc7e1ff:tile.y%2?0xff8743:0xffce58;
            art.tint=darken(base,sky?.tint??0xffffff);
          }
        }
        if(sprite==="boat") {
          const river={x:55.5,y:35.7+4.86*Math.sin(time/3700)};
          art.position.copyFrom(project(river));
          placeAtDepth(depth,art,Math.abs(river.y-36)<1.25?depthKey({x:55.5,y:36},3):depthKey(river,10));
        }
        const dx = Math.abs(focus.x - art.x), dy = art.y - focus.y;
        art.visible = dx < halfWidth + Math.max(art.width*.83,125) && dy>-halfHeight-90 && dy<halfHeight+art.height+50;
        if(lit) lit.visible=art.visible && intensity>0;
        if(glow) glow.light.visible=glow.pool.visible=art.visible && intensity>0;
        if(frost) frost.visible=art.visible && cover>.005;
        if (!art.visible) continue;
        if(textures.has(sprite+"1")) {
          // The animal and its entire pen are the subject of a viewing
          // action. Keep the animal opaque and the visitor in front of it.
          art.alpha=1;
          if(drawLamps && night) {
            lighting.ellipse(art.x,art.y-105,155,85).fill({color:0xffd07f,alpha:.13});
            for(const side of [-1,1]) lighting.rect(art.x+side*137-4,art.y-134,8,9).fill(0xffe290);
          }
          continue;
        }
        if(drawLamps && night && sprite==="wheel") {
          for(let i=0;i<36;i++) {
            const a=i*Math.PI/18;
            const x=art.x+art.width*.39*Math.cos(a),y=art.y-art.height*.55+art.width*.39*Math.sin(a);
            const c=[0xff6893,0xffdf61,0x73fff8][(i+Math.floor(time/580))%3];
            lighting.circle(x,y,15).fill({color:c,alpha:.22});
            lighting.rect(x-4,y-4,8,8).fill(c);
          }
        }
        // Opaque foreground art occludes anything behind its footprint.
        art.alpha=1;
        if(lit && intensity>0) {
          if(windows && address) lit.texture=windows.update(frame?.windows?.[address]??0);
          lit.alpha=art.alpha*intensity;
        }
        if(glow) {
          glow.light.alpha=art.alpha*intensity;
          glow.pool.alpha=.36*art.alpha*intensity;
        }
        if(frost) {
          if(sprite==="pink" || sprite==="tree")
            frost.texture=textures.get((art.texture===textures.get("tree")?"tree":"pink")+"Snow")!;
          frost.tint=sky?.tint??0xffffff;
          frost.alpha=art.alpha*cover;
        }
      }
      for (const [art,bulbs] of lights) {
        bulbs.visible=art.visible;
        bulbs.alpha=art.alpha*(.86+.14*Math.sin(time*.006));
      }
      if (burst) {
        sparkles.clear();
        const t=(performance.now()-burst.start)/1600;
        if (t>=1 || !time) burst=undefined;
        else for (let i=0;i<32;i++) {
          const a=i*Math.PI/16, r=90+(i%4)*27;
          sparkles.rect(burst.p.x+Math.sin(a)*r*t-5,burst.p.y+Math.cos(a)*r*t*.5-95-115*Math.sin(t*Math.PI),11,11)
            .fill({color:i%3?burst.color:0xffffff,alpha:1-t});
        }
      }
      for (const [art,{root,streams}] of fountains) {
        root.visible = art.visible;
        root.alpha = art.alpha;
        if (!root.visible) continue;
        for (let i=0; i<10; i++) {
          const a = i * Math.PI / 5;
          for (let k=0; k<4; k++) {
            const t = (time / 960 + i * .37 + k * .25) % 1;
            const x = Math.cos(a) * (14 + 64*t);
            const y = -170 + 120*t*t + Math.sin(a) * 24*t;
            streams[i][k].position.set(x,y);
            streams[i][k].height = 4*(1+t*1.5);
          }
          const ripple = (time/1450 + i*.37)%1;
          const ring = streams[i][4];
          ring.position.set(74*Math.cos(a),-51+21*Math.sin(a));
          ring.scale.set(ripple);
          ring.alpha = 1-ripple;
        }
      }
    }
  };
}
