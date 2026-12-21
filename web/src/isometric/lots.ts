import { shutter } from "./garages.js";
import type { Point } from "../../../src/protocol.js";
const windows=new WeakMap<PIXI.Container,PIXI.Container>();
const gates=new WeakMap<PIXI.Container,{owner:string;at:Point;move:ReturnType<typeof shutter>}>();
export function updateHouseGate(root:PIXI.Container,find:(id:string)=>Point|undefined,ms:number,light=0,tint=0xffffff) {
  for(const item of root.children) if(item instanceof PIXI.Sprite) item.tint=tint;
  const panes=windows.get(root);
  if(panes?.parent) {
    panes.visible=light>0;panes.alpha=light;
    for(const item of panes.parent.children) if(item!==panes) item.tint=tint;
  }
  const gate=gates.get(root);
  if(!gate) return;
  const p=find(gate.owner);
  gate.move(!!p && Math.hypot(p.x-gate.at.x,p.y-gate.at.y)<3.2,ms);
}
import * as PIXI from "pixi.js";
import type { SceneSpec } from "../scene.js";
import { LOT_SPECS, lotBounds } from "../../../src/world/homes.js";
import { createIsoBuilding, type IsoBuildingSpec } from "./buildings.js";
import { projectWorldPoint, projectTile, depthKey, ISO_HALF_WIDTH } from "./projection.js";

export interface IsoLotView {
  id: string;
  name: string;
  owner: string | null;
  ownerName: string | null;
  house: {
    state: "awaiting-blueprint" | "building" | "finished";
    stage: number;
    stageName: string;
    stageEndsAt: number | null;
    remainingMs: number;
    styleId: string | null;
  } | null;
}

function isoHouse(lot: IsoLotView, spec: IsoBuildingSpec, mapHeight: number): PIXI.Container {
  const palettes: Record<string, Pick<IsoBuildingSpec, "front" | "side" | "roof" | "trim" | "sign" | "floors" | "label">> = {
    cottage: { front: 0xd8c69f, side: 0xb59e78, roof: 0x875044, trim: 0xf1dcad, sign: 0x5a815f, floors: 1, label: "HOME" },
    townhouse: { front: 0xb88469, side: 0x93664e, roof: 0x576c70, trim: 0xedd4a8, sign: 0x496f70, floors: 2, label: "HOME" },
    "shop-house": { front: 0xbdd0b4, side: 0x8ea88d, roof: 0x47624d, trim: 0xf0c36c, sign: 0x5a7660, floors: 2, label: "HOME" }
  };
  const appearance = lot.house?.state === "building"
    ? { front: 0xc8a36c, side: 0xa18155, roof: 0x8d7049, trim: 0xf1d79b, sign: 0x725b3c, floors: Math.max(1, lot.house.stage + 1), label: "BUILDING" }
    : palettes[lot.house?.styleId ?? ""] ?? palettes.cottage;
  const home: IsoBuildingSpec = {
    ...spec,
    ...appearance,
    id: `home-${lot.id}`,
    x: spec.x,
    y: spec.y
  };
  return createIsoBuilding(home, mapHeight);
}
export function drawLots(
  scene: SceneSpec,
  textures: Map<string, PIXI.Texture>,
  lots: readonly IsoLotView[]
): PIXI.Container[] {
  const lotSprites: PIXI.Container[] = [];
  const specifications = LOT_SPECS.map((lot) => {
    const bounds = lotBounds(lot);
    return { ...bounds, id: lot.id, name: lot.id.slice(-2).toUpperCase() };
  });
  for (const spec of specifications) {
    const view = lots.find((lot) => lot.id === spec.id);
    const root = new PIXI.Container();
    const ground = textures.get("cobblestone");
    if (ground) {
      for (let y = spec.minY; y < spec.minY + spec.height; y += 1) {
        for (let x = spec.minX; x < spec.minX + spec.width; x += 1) {
          const sprite = new PIXI.Sprite(ground);
          const tile = projectTile({ x, y }, scene.height);
          sprite.position.set(tile.x, tile.y);
          sprite.width = 128;
          sprite.height = 64;
          sprite.zIndex = depthKey({ x, y });
          root.addChild(sprite);
        }
      }
    }
    const marker = new PIXI.Graphics();
    const corners = [
      { x: projectTile({ x: spec.minX, y: spec.minY }, scene.height).x + ISO_HALF_WIDTH, y: projectTile({ x: spec.minX, y: spec.minY }, scene.height).y },
      { x: projectTile({ x: spec.minX + spec.width, y: spec.minY }, scene.height).x + ISO_HALF_WIDTH, y: projectTile({ x: spec.minX + spec.width, y: spec.minY }, scene.height).y },
      { x: projectTile({ x: spec.minX + spec.width, y: spec.minY + spec.height }, scene.height).x + ISO_HALF_WIDTH, y: projectTile({ x: spec.minX + spec.width, y: spec.minY + spec.height }, scene.height).y },
      { x: projectTile({ x: spec.minX, y: spec.minY + spec.height }, scene.height).x + ISO_HALF_WIDTH, y: projectTile({ x: spec.minX, y: spec.minY + spec.height }, scene.height).y }
    ];
    marker.poly(corners.flatMap((point) => [point.x, point.y]), true);
    marker.stroke({ color: 0x947753, width: 3, pixelLine: true });
    root.addChild(marker);
    const title = new PIXI.Text({
      text: view?.owner ? view.ownerName ?? view.owner : `${spec.name} LOT`,
      style: { fontFamily: "system-ui, sans-serif", fontSize: 12, fontWeight: "700", fill: 0x40382d, align: "center" }
    });
    title.anchor.set(0.5, 0.5);
    const center = projectWorldPoint({ x: spec.minX + spec.width / 2 - 0.5, y: spec.minY + spec.height / 2 - 0.5 }, scene.height);
    title.position.set(center.x, center.y - 6);
    root.addChild(title);
    if (view?.house && (view.house.state === "finished" || view.house.state === "building")) {
      const houseSpec: IsoBuildingSpec = {
        id: `home-${spec.id}`,
        label: "HOME",
        x: spec.minX,
        y: spec.minY,
        width: spec.width,
        depth: spec.height,
        floors: 1,
        front: 0xd8c69f,
        side: 0xb59e78,
        roof: 0x875044,
        trim: 0xf1dcad,
        sign: 0x5a815f
      };
      const house = isoHouse(view, houseSpec, scene.height);
      root.addChild(house);
      if(view.house.state==="finished" && view.owner) {
        const panes=house.getChildByLabel("room lights");
        if(panes) windows.set(root,panes);
        const gate=root.addChild(new PIXI.Container());
        gate.position.set(center.x-12,center.y+57);
        gate.scale.set(.88);
        const at={x:spec.minX+.5,y:spec.minY+.5};
        gates.set(root,{owner:view.owner,at,move:shutter(gate,"house")});
      }
      if (view.house.state === "building") {
        const remaining = view.house.stageEndsAt === null
          ? view.house.remainingMs
          : Math.max(0, view.house.stageEndsAt - Date.now());
        const progress = new PIXI.Text({
          text: `${view.house.stageName} · ${Math.ceil(remaining / 60000)} min`,
          style: { fontFamily: "system-ui, sans-serif", fontSize: 11, fontWeight: "700", fill: 0x3b3025 }
        });
        progress.anchor.set(0.5, 1);
        progress.position.set(center.x, center.y - 64);
        root.addChild(progress);
      }
    }
    root.zIndex = depthKey({ x: spec.minX + spec.width - 1, y: spec.minY + spec.height - 1 }, 1);
    lotSprites.push(root);
  }
  return lotSprites;
}
