import { Container, Graphics, Sprite, Texture, TilingSprite } from "pixi.js";
import type { Point } from "../../../src/protocol.js";
import {
  BOULEVARDS, RAIL_X, SIDE_CROSSINGS, PARK, scenery, TOWN_SQUARE_BUILDING_FOOTPRINTS, TOWN_SQUARE_BUS_TERMINAL,
  TOWN_SQUARE_HEIGHT, TOWN_SQUARE_WIDTH, townSquareTiles
} from "../../../src/world/townSquareLayout.js";
import { depthKey, projectWorldPoint } from "./projection.js";
import type { Visit } from "./visits.js";
import { opaque } from "./atlas.js";
import { TRAFFIC_ROADS } from "./cityLayout.js";

const project = (p: Point) => projectWorldPoint(p, TOWN_SQUARE_HEIGHT);
const waterColor = 0x3faac2;

function sea() {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#" + waterColor.toString(16);
  ctx.fillRect(0, 0, 512, 256);
  for (let i = 0; i < 132; i++) {
    const x = i * 197 % 477, y = i * 43 % 250;
    ctx.fillStyle = i % 3 ? "#23869b40" : "#fff9ce77";
    ctx.beginPath();
    ctx.ellipse(x + 14, y + 3, 4 + i % 11, 1 + i % 2, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  const water = new TilingSprite({ texture: Texture.from(canvas), width: 20000, height: 16000 });
  water.position.set(-5000, -5000);
  return water;
}

function pavement(x: number, y: number) {
  const kind = townSquareTiles[y][x];
  if (["road", "roadMark", "crosswalk", "busTerminal"].includes(kind)) return "asphalt";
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

function streetPaint() {
  const g = new Graphics();
  function strip(x: number, y: number, w: number, h: number, color: number) {
    const points = [[x,y],[x+w,y],[x+w,y+h],[x,y+h]].flatMap(([x,y]) => {
      const p = project({x,y});
      return [p.x, p.y];
    });
    g.poly(points).fill(color);
  }
  // A timber promenade and stone coping follow the shore, including the corners.
  for (let i=0;i<TOWN_SQUARE_WIDTH;i++) {
    for (const y of [-1.25,TOWN_SQUARE_HEIGHT-.5]) {
      strip(i-.5,y,1,.75,0xb88256);
      for (let j=0;j<4;j++) strip(i-.5+j*.25,y,.021,.75,0x855535);
      strip(i-.5,y+.28,1,.06,0xe6bd88);
    }
    if (TRAFFIC_ROADS.some(r => Math.abs(r.centerY-i)<2)) continue;
    for (const x of [-1.25,TOWN_SQUARE_WIDTH-.5]) {
      strip(x,i-.5,.75,1,0xb88256);
      for (let j=0;j<4;j++) strip(x,i-.5+j*.25,.75,.021,0x855535);
      strip(x+.3,i-.5,.06,1,0xe6bd88);
    }
  }
  for (const road of TRAFFIC_ROADS) {
    const y = road.centerY;
    for (let i = -29; i < TOWN_SQUARE_WIDTH + 29; i++) {
      if (i < 0 || i >= TOWN_SQUARE_WIDTH) strip(i - .51, y - 1.56, 1.02, 3.12, 0x363039);
      if (BOULEVARDS.some(x=>Math.abs(x-i)<2)) continue;
      if (road.crossings.includes(i)) {
        for (let k = 0; k < 10; k++) strip(i - .44, y - 1.44 + .3 * k, .88, .16, 0xfffaea);
        strip(i - .72, y - 1.4, .066, 1.35, 0xfffaea);
        strip(i + .66, y + .05, .066, 1.35, 0xfffaea);
      } else if (i % 2 === 0) strip(i - .45, y - .035, .9, .07, 0xfff8e8);
      if (y !== 27 || i < 31 || i > 41) strip(i - .5, y - 1.52, 1, .065, 0xfff6d6);
      strip(i - .5, y + 1.48, 1, .065, 0xfff6d6);
    }
  }
  for (const x of BOULEVARDS) {
    for (let y=-23;y<96;y++) {
      if (TRAFFIC_ROADS.some(r=>Math.abs(r.centerY-y)<2)) continue;
      if (y<0 || y>=72) strip(x-1.54,y-.51,3.08,1.02,0x424857);
      if (SIDE_CROSSINGS.includes(y)) {
        for (let k=0;k<10;k++) strip(x-1.44+.3*k,y-.44,.16,.88,0xfffaea);
      } else if (y%2===0) strip(x-.035,y-.45,.07,.9,0xfff8e8);
      for (const offset of [-1.51,1.46]) strip(x+offset,y-.51,.06,1.02,0xfff6d6);
    }
  }
  for (let y=30;y<=42;y++) for (const x of [53.4,57.43]) {
    if (x>54 && y>=40 || y===36) continue;
    strip(x,y-.5,.12,1,0x7b5541);
    strip(x+.06,y-.5,.06,1,0xf6d49a);
  }
  for (let x=58;x<71;x++) if (x!==64) strip(x-.5,39.36,1,.18,0x926843);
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

export function createTown(ground: Container, depth: Container, textures: Map<string, Texture>) {
  const chunks: Array<{ root: Container; center: Point }> = [];
  const props: Sprite[] = [];
  const fountains: Array<{ root: Container; art: Sprite; streams: Graphics[][] }> = [];
  const targets: Array<{art:Sprite; tile:Point; sprite:string}> = [];
  ground.addChild(sea());
  for (let j = 0; j < TOWN_SQUARE_HEIGHT; j += 6) {
    for (let i = 0; i < TOWN_SQUARE_WIDTH; i += 6) {
      const root = ground.addChild(new Container());
      chunks.push({ root, center: project({x:i+2.5, y:j+2.5}) });
      for (let y = j; y < j+6; y++) for (let x = i; x < i+6; x++) {
        if (townSquareTiles[y][x]==="water") continue;
        const key = pavement(x,y);
        const tile = root.addChild(new Sprite(textures.get(key)));
        tile.anchor.set(.5);
        tile.position.copyFrom(project({x,y}));
        tile.setSize(131,66);
        if (key==="asphalt") tile.tint=0xfff1dd;
        else if (key==="sidewalk") tile.tint=0xffefd7;
        if (key === "grass" && (x * 7 + y) % 3 === 0) tile.tint = 0xe9f5cb;
      }
    }
  }
  ground.addChild(streetPaint(), mosaic());
  const shadows = ground.addChild(new Graphics());
  function place(sprite: string, p: Point, width: number, building = false) {
    const art = depth.addChild(new Sprite(textures.get(sprite)));
    const center = project(p);
    const lift = width * (building ? .21 : sprite === "fountain" ? .145 : .09);
    art.anchor.set(.5, 1);
    art.position.set(center.x, center.y + lift);
    art.scale.set(width / art.texture.width);
    art.zIndex = depthKey(p, building ? 145 : 4);
    props.push(art);
    if (sprite!=="train" && sprite!=="boat") shadows.ellipse(center.x + width * .065, center.y, width * .47, width * (building ? .23 : .12))
      .fill({color:0x382f28,alpha:.18});
    if (sprite!=="train" && sprite!=="boat") shadows.ellipse(center.x, center.y + lift / 3, width * .32, width * .076).fill({color:0x3e3028,alpha:.19});
    if (sprite === "fountain") {
      const spray = depth.addChild(new Container());
      spray.position.copyFrom(art.position);
      spray.zIndex = art.zIndex + 1;
      spray.scale.set(width / 225);
      // Reuse the geometry. Only droplet transforms and ripple opacity change each frame.
      const streams = Array.from({ length:10 }, () => [
        ...Array.from({ length:4 }, (_, i) => spray.addChild(new Graphics()
          .ellipse(0,0,1.9,2).fill({color:i%2 ? 0xffffff : 0x9cefff,alpha:.88}))),
        spray.addChild(new Graphics().ellipse(0,0,14,5).stroke({width:1.7,color:0xffffff}))
      ]);
      fountains.push({root:spray, art, streams});
    }
    targets.push({art,tile:p,sprite});
    return art;
  }
  const viaduct = new Graphics();
  const start = project({x:RAIL_X,y:12}), end = project({x:RAIL_X,y:46});
  const tracks = (offset:number, width:number,color:number) => {
    viaduct.moveTo(start.x,start.y+offset).lineTo(end.x,end.y+offset).stroke({width,color});
  };
  for (let y=13;y<=45;y+=4) {
    const p = project({x:RAIL_X,y});
    viaduct.rect(p.x-13,p.y-101,26,103).fill(0x7d7476);
    viaduct.rect(p.x-13,p.y-101,12,103).fill(0xd6cbbb);
  }
  tracks(-96,109,0x5d5356);
  tracks(-108,106,0xdfcdb5);
  tracks(-108,96,0x766871);
  for (const o of [-26,26]) {
    tracks(-108+o,36,0x443946);
    tracks(-108+o-10,4,0xffecd1);
    tracks(-108+o+10,4,0xffecd1);
  }
  ground.addChild(viaduct);
  const train = place("train",{x:RAIL_X,y:33},340);
  const boat = place("boat",{x:55.5,y:33},132);
  const bridge = place("bridge",{x:55.5,y:36},334);
  bridge.y+=33;
  const sizes:Record<string,number> = {museum:359,station:395,tower:291,office:340,
    hotel:338,mall:362,cinema:321,apartment:332,wheel:356};
  for (const b of TOWN_SQUARE_BUILDING_FOOTPRINTS) {
    place(b.sprite, {x:b.x+1,y:b.y+1}, sizes[b.sprite] ?? 305, true);
  }
  for (const item of scenery) place(item.sprite, item, item.width);
  for (let x = 4; x < TOWN_SQUARE_WIDTH; x += 5) {
    for (const y of [-.88, TOWN_SQUARE_HEIGHT-.1]) place("lamp",{x,y},49);
  }
  let nextTrain=0;
  const sparkles = depth.addChild(new Graphics());
  sparkles.zIndex=20000;
  const lights = new Map<Sprite, Graphics>();
  let burst: {p:Point; start:number; color:number} | undefined;
  return {
    targets,
    timetable() {
      return nextTrain===0 ? "The train is at the platform." : "Next train in "+nextTrain+" s.";
    },
    celebrate(v:Visit) {
      const color = ["pink","flowers","planter"].includes(v.sprite)?0xff91bc:
        ["fountain","boat"].includes(v.sprite)?0x87ffff:v.sprite==="tree"?0xc0f059:0xffdd57;
      burst={p:project(v.tile),start:performance.now(),color};
    },
    light(v:Visit) {
      const art=targets.find(t=>t.tile===v.tile)?.art;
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
      return targets.filter(({art}) => art.visible && art.alpha > .6 &&
        opaque(art.texture,(p.x-art.x)/art.width+.5,1+(p.y-art.y)/art.height))
        .sort((a,b)=>b.art.zIndex-a.art.zIndex)[0];
    },
    update(focus: Point, halfWidth: number, halfHeight: number, time: number, following:boolean) {
      for (const { root, center } of chunks) {
        root.visible = Math.abs(focus.x - center.x) < halfWidth + 400 && Math.abs(focus.y - center.y) < halfHeight + 205;
      }
      const phase = (time/1000+5)%19;
      nextTrain=phase<10 ? Math.ceil(10-phase) : phase<13 ? 0 : Math.ceil(29-phase);
      const trainY = phase<10 ? 12+21*(1-(1-phase/10)**2) :
        phase<13 ? 33 : 33+13*((phase-13)/6)**2;
      const rail = {x:RAIL_X,y:trainY};
      const railPoint = project(rail);
      train.position.set(railPoint.x,railPoint.y-40);
      train.zIndex = depthKey(rail,30);
      const river = {x:55.5,y:35.7+4.86*Math.sin(time/3700)};
      boat.position.copyFrom(project(river));
      boat.zIndex = Math.abs(river.y-36)<1.25 ? bridge.zIndex-1 : depthKey(river,10);
      for (const art of props) {
        const dx = Math.abs(focus.x - art.x), dy = art.y - focus.y;
        art.visible = dx < halfWidth + 200 && Math.abs(dy) < halfHeight + 650;
        if (!art.visible) continue;
        const overlap = Math.min(art.width * .45 - dx, dy + 4, art.height - dy - 4);
        art.alpha = 1 - Math.min(following ? .93 : .72, Math.max(0, overlap / 30));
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
      train.alpha *= Math.min(1,phase,19-phase);
      for (const {root,art,streams} of fountains) {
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
            streams[i][k].scale.y = 1+t*1.5;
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
