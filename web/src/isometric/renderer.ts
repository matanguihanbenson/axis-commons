import { Container, Graphics, Sprite, Texture, TilingSprite } from "pixi.js";
import type { Point } from "../../../src/protocol.js";
import {
  MARKET, PARK, scenery, TOWN_SQUARE_BUILDING_FOOTPRINTS, TOWN_SQUARE_BUS_TERMINAL,
  TOWN_SQUARE_HEIGHT, TOWN_SQUARE_WIDTH, townSquareTiles
} from "../../../src/world/townSquareLayout.js";
import { depthKey, projectWorldPoint } from "./projection.js";
import { TRAFFIC_ROADS } from "./cityLayout.js";

const project = (p: Point) => projectWorldPoint(p, TOWN_SQUARE_HEIGHT);
const waterColor = 0x53b9bb;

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
      if (i < 0 || i >= TOWN_SQUARE_WIDTH) strip(i - .51, y - 1.56, 1.02, 3.12, 0x424857);
      if (road.crossings.includes(i)) {
        for (let k = 0; k < 10; k++) strip(i - .44, y - 1.44 + .3 * k, .88, .16, 0xfffaea);
        strip(i - .72, y - 1.4, .066, 1.35, 0xfffaea);
        strip(i + .66, y + .05, .066, 1.35, 0xfffaea);
      } else if (i % 2 === 0) strip(i - .45, y - .035, .9, .07, 0xffda86);
      if (y !== 27 || i < 31 || i > 41) strip(i - .5, y - 1.52, 1, .065, 0xfff6d6);
      strip(i - .5, y + 1.48, 1, .065, 0xfff6d6);
    }
  }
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
  const targets: Array<{ art: Sprite; tile: Point }> = [];
  ground.addChild(sea());
  for (let j = 0; j < TOWN_SQUARE_HEIGHT; j += 6) {
    for (let i = 0; i < TOWN_SQUARE_WIDTH; i += 6) {
      const root = ground.addChild(new Container());
      chunks.push({ root, center: project({x:i+2.5, y:j+2.5}) });
      for (let y = j; y < j+6; y++) for (let x = i; x < i+6; x++) {
        const key = pavement(x,y);
        const tile = root.addChild(new Sprite(textures.get(key)));
        tile.anchor.set(.5);
        tile.position.copyFrom(project({x,y}));
        tile.setSize(131,66);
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
    shadows.ellipse(center.x + width * .065, center.y, width * .47, width * (building ? .23 : .12))
      .fill({color:0x382f28,alpha:.18});
    shadows.ellipse(center.x, center.y + lift / 3, width * .32, width * .076).fill({color:0x3e3028,alpha:.19});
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
    if (sprite === "kape" || MARKET.some(item => item.id === sprite)) targets.push({ art, tile:p });
  }
  for (const b of TOWN_SQUARE_BUILDING_FOOTPRINTS) {
    place(b.sprite, {x:b.x+1,y:b.y+1}, 331, true);
  }
  for (const item of scenery) place(item.sprite, item, item.width);
  for (let x = 4; x < TOWN_SQUARE_WIDTH; x += 5) {
    for (const y of [-.88, TOWN_SQUARE_HEIGHT-.1]) place("lamp",{x,y},49);
  }
  return {
    pick(p: Point) {
      return targets.find(({art}) => art.alpha > .7 && Math.abs(p.x-art.x) < art.width*.4 &&
        p.y < art.y && p.y > art.y-art.height*.86)?.tile;
    },
    update(focus: Point, halfWidth: number, halfHeight: number, time: number) {
      for (const { root, center } of chunks) {
        root.visible = Math.abs(focus.x - center.x) < halfWidth + 400 && Math.abs(focus.y - center.y) < halfHeight + 205;
      }
      for (const art of props) {
        const dx = Math.abs(focus.x - art.x), dy = art.y - focus.y;
        art.visible = dx < halfWidth + 200 && Math.abs(dy) < halfHeight + 395;
        if (!art.visible) continue;
        const overlap = Math.min(art.width * .45 - dx, dy + 4, art.height - dy - 4);
        art.alpha = 1 - Math.min(.72, Math.max(0, overlap / 30));
      }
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
