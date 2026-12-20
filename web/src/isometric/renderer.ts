import * as PIXI from "pixi.js";
import type { SceneSpec } from "../scene.js";
import type { IsoBuildingSpec } from "./buildings.js";
import { createIsoBuilding } from "./buildings.js";
import { createIsoDecoration, type IsoDecorationKind } from "./decorations.js";
import { depthKey, projectTile, projectWorldPoint, ISO_HALF_WIDTH } from "./projection.js";
import { CITY_BUILDINGS, TRAFFIC_ROADS } from "./cityLayout.js";
import { createBusTerminal } from "./busTerminal.js";
import { TOWN_SQUARE_BUS_TERMINAL } from "../../../src/world/townSquareLayout.js";
import { ISOMETRIC_TILE_FILES } from "./tiles.js";
import { LOT_SPECS, lotBounds } from "../../../src/world/homes.js";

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

export async function loadIsometricTextures(): Promise<Map<string, PIXI.Texture>> {
  const entries = await Promise.all(Object.entries(ISOMETRIC_TILE_FILES).map(async ([name, path]) => {
    const texture = await PIXI.Assets.load<PIXI.Texture>(path);
    texture.source.scaleMode = "nearest";
    return [name, texture] as const;
  }));
  return new Map(entries);
}

function textureForGround(
  kind: string,
  x: number,
  y: number,
  tiles: readonly (readonly string[])[]
): string {
  switch (kind) {
    case "road":
    case "crosswalk":
      return "asphalt";
    case "roadMark":
      return "asphalt-lane-se";
    case "sidewalk":
      if (["road", "roadMark", "crosswalk"].includes(tiles[y + 1]?.[x] ?? "")) return "sidewalk-curb-se";
      if (["road", "roadMark", "crosswalk"].includes(tiles[y - 1]?.[x] ?? "")) return "sidewalk-curb-nw";
      return "sidewalk";
    case "plaza":
    case "fountain":
      return "plaza";
    case "building":
    case "busTerminal":
      return "brick-pavers";
    case "tree":
    case "bench":
    case "lamp":
    case "flower":
    case "planter":
      return "grass";
    default:
      return (x * 11 + y * 7) % 5 === 0 ? "cobblestone" : "grass";
  }
}

function createCrosswalk(
  x: number,
  startY: number,
  endY: number,
  mapHeight: number
): PIXI.Graphics {
  const graphics = new PIXI.Graphics();
  const stripes = 6;
  const roadWidth = endY - startY + 1;
  for (let index = 0; index < stripes; index += 1) {
    const stripeCenterY = startY + ((index + 0.5) * roadWidth) / stripes;
    const stripeHalfLength = 0.55;
    const stripeHalfWidth = 0.07;
    const corners = [
      { x: x - stripeHalfLength, y: stripeCenterY - stripeHalfWidth },
      { x: x + stripeHalfLength, y: stripeCenterY - stripeHalfWidth },
      { x: x + stripeHalfLength, y: stripeCenterY + stripeHalfWidth },
      { x: x - stripeHalfLength, y: stripeCenterY + stripeHalfWidth }
    ].map((point) => {
      const projected = projectTile(point, mapHeight);
      return { x: projected.x + ISO_HALF_WIDTH, y: projected.y };
    });
    graphics.poly(corners.flatMap((point) => [point.x, point.y]), true);
    graphics.fill({ color: 0xe8e4d8 });
  }
  graphics.zIndex = depthKey({ x, y: startY + 2 }, 2);
  return graphics;
}

function createCafeDoor(x: number, y: number, mapHeight: number): PIXI.Container {
  const root = new PIXI.Container();
  const ground = new PIXI.Graphics();
  ground.ellipse(0, 1, 40, 18).fill({ color: 0x25372f, alpha: 0.22 });
  ground.poly([-15, 0, 0, -8, 15, 0, 0, 8], true).fill({ color: 0xd9c397 });
  ground.poly([-9, -2, 0, -7, 9, -2, 0, 3], true).fill({ color: 0x47634f });
  const sign = new PIXI.Text({
    text: "CAFÉ",
    style: { fontFamily: "system-ui, sans-serif", fontSize: 13, fontWeight: "800", fill: 0x314c3d, letterSpacing: 1 }
  });
  sign.anchor.set(0.5, 1);
  sign.position.set(0, -12);
  root.addChild(ground, sign);
  const point = projectWorldPoint({ x, y }, mapHeight);
  root.position.set(point.x, point.y);
  root.zIndex = depthKey({ x, y }, 4);
  return root;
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

function drawLots(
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
      (window as any).buildingContainers.push(house);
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

export function renderIsometricScene(
  scene: SceneSpec,
  sceneLayer: PIXI.Container,
  depthLayer: PIXI.Container,
  textures: Map<string, PIXI.Texture>,
  lots: readonly IsoLotView[]
): PIXI.Container[] {
  const props: PIXI.Container[] = [];
  sceneLayer.removeChildren();
  sceneLayer.sortableChildren = true;
  (window as any).buildingRects = [];
  (window as any).buildingContainers = [];
  for (let y = 0; y < scene.height; y += 1) {
    for (let x = 0; x < scene.width; x += 1) {
      const kind = scene.tiles[y]?.[x] ?? "grass";
      const groundName = textureForGround(kind, x, y, scene.tiles);
      const texture = textures.get(groundName);
      if (texture) {
        const sprite = new PIXI.Sprite(texture);
        const point = projectTile({ x, y }, scene.height);
        sprite.position.set(point.x, point.y);
        sprite.width = 128;
        sprite.height = 64;
        sprite.zIndex = depthKey({ x, y });
        sceneLayer.addChild(sprite);
      }
      if (kind === "fountain") {
        props.push(createIsoDecoration("fountain", x, y, scene.height));
      } else if (kind === "busTerminal") {
        if (x === TOWN_SQUARE_BUS_TERMINAL.x && y === TOWN_SQUARE_BUS_TERMINAL.y) {
          props.push(createBusTerminal(scene.height));
        }
      } else if (["tree", "bench", "lamp", "flower", "planter"].includes(kind)) {
        props.push(createIsoDecoration(kind as IsoDecorationKind, x, y, scene.height));
      } else if (kind === "doorCafe") {
        props.push(createCafeDoor(x, y, scene.height));
      }
    }
  }
  for (const road of TRAFFIC_ROADS) {
    for (const x of road.crossings) {
      sceneLayer.addChild(createCrosswalk(x, road.startY, road.endY, scene.height));
    }
  }
  for (const building of CITY_BUILDINGS) {
    const buildingSprite = createIsoBuilding(building, scene.height);
    props.push(buildingSprite);
    if ((buildingSprite as any).buildingRect) {
      (window as any).buildingRects.push((buildingSprite as any).buildingRect);
    }
    (window as any).buildingContainers.push(buildingSprite);
  }
  const lotSprites = drawLots(scene, textures, lots);
  for (const lotSprite of lotSprites) {
    for (const child of lotSprite.children ?? []) {
      if ((child as any)?.isBuilding && (child as any).buildingRect) {
        (window as any).buildingRects.push((child as any).buildingRect);
      }
    }
  }
  props.push(...lotSprites);
  depthLayer.addChild(...props);
  depthLayer.sortChildren();
  return props;
}
