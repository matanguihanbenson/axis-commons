import * as PIXI from "pixi.js";
import { depthKey, projectTile, ISO_HALF_WIDTH, ISO_VERTICAL_OFFSET } from "./projection.js";

export interface IsoBuildingSpec {
  id: string;
  label: string;
  x: number;
  y: number;
  width: number;
  depth: number;
  floors: number;
  front: number;
  side: number;
  roof: number;
  trim: number;
  sign: number;
}

interface Point {
  x: number;
  y: number;
}

function lerp(a: Point, b: Point, t: number, lift: number): Point {
  return {
    x: a.x + (b.x - a.x) * t,
    y: a.y + (b.y - a.y) * t - lift
  };
}

function quad(
  graphics: PIXI.Graphics,
  points: readonly Point[],
  color: number,
  stroke = 0x392c2b
): void {
  graphics.poly(points.flatMap((point) => [point.x, point.y]), true);
  graphics.fill({ color });
  graphics.stroke({ color: stroke, width: 2, pixelLine: true });
}

export function createIsoBuilding(spec: IsoBuildingSpec, mapHeight: number): PIXI.Container {
  const storeyHeight = 80;
  const root = new PIXI.Container();
  const left = -spec.depth * 64;
  const frontRight = (spec.width - spec.depth) * 64;
  const lift = spec.floors * storeyHeight;
  const a = { x: 0, y: 0 };
  const b = { x: spec.width * 64, y: spec.width * 32 };
  const c = { x: frontRight, y: (spec.width + spec.depth) * 32 };
  const d = { x: left, y: spec.depth * 32 };
  const at = { x: a.x, y: a.y - lift };
  const bt = { x: b.x, y: b.y - lift };
  const ct = { x: c.x, y: c.y - lift };
  const dt = { x: d.x, y: d.y - lift };

  const shadow = new PIXI.Graphics();
  shadow.ellipse(frontRight / 2, (spec.width + spec.depth) * 16 + 4, spec.width * 74, (spec.width + spec.depth) * 13);
  shadow.fill({ color: 0x17251f, alpha: 0.21 });
  root.addChild(shadow);

  const panes = new PIXI.Graphics();
  panes.label="room lights";
  panes.visible=false;
  panes.zIndex=1;
  const windowFace=(graphic:PIXI.Graphics,points:Point[],color:number,stroke:number)=>{
    quad(graphic,points,color,stroke);
    quad(panes,points,0xffd680,0xffedbb);
  };
  const walls = new PIXI.Graphics();
  quad(walls, [d, c, ct, dt], spec.front);
  quad(walls, [b, c, ct, bt], spec.side);
  quad(walls, [at, bt, ct, dt], spec.roof, 0x45352d);

  for (let floor = 0; floor < spec.floors; floor += 1) {
    const base = 7 + floor * storeyHeight;
    const windowTop = base + 42;
    const windowWidth = Math.min(0.105, 0.42 / spec.width);
    const windowsPerFace = floor === 0 ? 2 : (floor === spec.floors - 1 ? 2 : 3);
    for (let index = 0; index < windowsPerFace; index += 1) {
      const center = (index + 0.5) / windowsPerFace;
      const half = windowWidth / 2;
      const window = new PIXI.Graphics();
      windowFace(window, [
        lerp(d, c, center - half, base),
        lerp(d, c, center + half, base),
        lerp(d, c, center + half, windowTop),
        lerp(d, c, center - half, windowTop)
      ], floor === 0 ? 0x9fd5d0 : 0x86c8cd, 0xe8d4ac);
      const mullion = lerp(d, c, center, base);
      const mullionTop = lerp(d, c, center, windowTop);
      window.moveTo(mullion.x, mullion.y);
      window.lineTo(mullionTop.x, mullionTop.y);
      window.stroke({ color: 0xf2e2c2, width: 2, pixelLine: true });
      const sillA = lerp(d, c, center - half, windowTop);
      const sillB = lerp(d, c, center + half, windowTop);
      window.moveTo(sillA.x, sillA.y);
      window.lineTo(sillB.x, sillB.y);
      window.stroke({ color: 0xf2e2c2, width: 3, pixelLine: true });
      walls.addChild(window);
    }
    const corniceA = lerp(d, c, 0.02, base + 74);
    const corniceB = lerp(d, c, 0.98, base + 74);
    walls.moveTo(corniceA.x, corniceA.y);
    walls.lineTo(corniceB.x, corniceB.y);
    walls.stroke({ color: 0xf0d9b0, width: 6, pixelLine: true });
    const bandA = lerp(d, c, 0.02, base + 66);
    const bandB = lerp(d, c, 0.98, base + 66);
    walls.moveTo(bandA.x, bandA.y);
    walls.lineTo(bandB.x, bandB.y);
    walls.stroke({ color: 0x6f5a4c, width: 3, pixelLine: true });

    for (let index = 0; index < Math.max(1, Math.floor(spec.depth)); index += 1) {
      const center = (index + 0.5) / Math.max(1, Math.floor(spec.depth));
      const half = Math.min(0.16, 0.3 / spec.depth);
      const window = new PIXI.Graphics();
      windowFace(window, [
        lerp(b, c, center - half, base),
        lerp(b, c, center + half, base),
        lerp(b, c, center + half, windowTop),
        lerp(b, c, center - half, windowTop)
      ], floor === 0 ? 0x83bfc0 : 0x74adb7, 0xddcaa7);
      walls.addChild(window);
    }
  }

  const storefront = new PIXI.Graphics();
  const fascia = [d, c, ct, dt];
  const fasciaMidA = lerp(d, c, 0.02, 43);
  const fasciaMidB = lerp(d, c, 0.98, 43);
  storefront.moveTo(fasciaMidA.x, fasciaMidA.y);
  storefront.lineTo(fasciaMidB.x, fasciaMidB.y);
  storefront.stroke({ color: spec.trim, width: 10, pixelLine: true });
  const signCenter = lerp(d, c, 0.5, 56);
  storefront.roundRect(signCenter.x - 57, signCenter.y - 13, 114, 26, 3);
  storefront.fill(spec.sign);
  storefront.stroke({ color: 0xf3e0b9, width: 2, pixelLine: true });

  const title = new PIXI.Text({
    text: spec.label,
    style: {
      fontFamily: "system-ui, sans-serif",
      fontSize: 14,
      fontWeight: "800",
      fill: 0xfff8e8,
      align: "center",
      letterSpacing: 1
    }
  });
  title.anchor.set(0.5, 0.5);
  title.position.set(signCenter.x, signCenter.y);

  const doorT = spec.width > 3 ? 0.77 : 0.58;
  const doorA = lerp(d, c, doorT - 0.09, 0);
  const doorB = lerp(d, c, doorT + 0.09, 0);
  const door = new PIXI.Graphics();
  quad(door, [
    { x: doorA.x, y: doorA.y },
    { x: doorB.x, y: doorB.y },
    { x: doorB.x, y: doorB.y - 56 },
    { x: doorA.x, y: doorA.y - 56 }
  ], 0x314543, 0xf0cd91);

  const doorFrame = new PIXI.Graphics();
  doorFrame.moveTo(doorA.x - 3, doorA.y + 2);
  doorFrame.lineTo(doorA.x - 3, doorA.y - 60);
  doorFrame.lineTo(doorB.x + 3, doorB.y - 60);
  doorFrame.lineTo(doorB.x + 3, doorB.y + 2);
  doorFrame.stroke({ color: 0xf0cd91, width: 3, pixelLine: true });

  const doorStep = new PIXI.Graphics();
  quad(doorStep, [
    { x: doorA.x - 6, y: doorA.y + 2 },
    { x: doorB.x + 6, y: doorB.y + 2 },
    { x: doorB.x + 6, y: doorB.y + 9 },
    { x: doorA.x - 6, y: doorA.y + 9 }
  ], 0xb89a72, 0x392c2b);

  const roofTrim = new PIXI.Graphics();
  roofTrim.moveTo(at.x, at.y);
  roofTrim.lineTo(bt.x, bt.y);
  roofTrim.lineTo(ct.x, ct.y);
  roofTrim.lineTo(dt.x, dt.y);
  roofTrim.closePath();
  roofTrim.stroke({ color: spec.trim, width: 9, pixelLine: true });

  walls.zIndex = 0;
  storefront.zIndex = 2;
  door.zIndex = 3;
  doorFrame.zIndex = 3;
  doorStep.zIndex = 2;
  roofTrim.zIndex = 4;
  title.zIndex = 5;
  root.addChild(walls, panes, storefront, door, doorFrame, doorStep, roofTrim, title);
  const ground = projectTile({ x: spec.x, y: spec.y }, mapHeight);
  root.position.set(ground.x + ISO_HALF_WIDTH, ground.y);
  root.zIndex = depthKey({ x: spec.x + spec.width - 1, y: spec.y + spec.depth - 1 }, 1);
  root.sortableChildren = true;
  const bounds = root.getLocalBounds();
  (root as any).isBuilding = true;
  (root as any).buildingId = spec.id;
  (root as any).buildingRect = {
    id: spec.id,
    x: root.x + bounds.x,
    y: ISO_VERTICAL_OFFSET + root.y + bounds.y,
    width: bounds.width,
    height: bounds.height
  };
  return root;
}
