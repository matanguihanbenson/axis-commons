/// <reference types="vite/client" />

import "./style.css";

import * as PIXI from "pixi.js";

import { cafeMap, townSquareMap, maps } from "./map.js";

import { cafeScene, townSquareScene } from "./scene.js";

import type { SceneSpec } from "./scene.js";

import { easeCameraPosition, positionAlongWalk } from "./motion.js";

import { BUILD_STAGES, HOUSE_BLUEPRINTS, LOT_SPECS, lotBounds } from "../../src/world/homes.js";

import {

  completedWalkSteps,

  elapsedWalkStepMs,

  resolveWalkStepDurations

} from "../../src/world/movement.js";

import { TOWN_SQUARE_SPAWN } from "../../src/world/townSquareLayout.js";

import {

  depthKey,

  ISO_VERTICAL_OFFSET,

  isoWorldBounds,

  pickTile,

  projectTile,

  projectWorldPoint

} from "./isometric/projection.js";

import { createTraffic as createTrafficFleet, stepTraffic, type TrafficVehicle } from "./isometric/traffic.js";

import { TRAFFIC_ROADS } from "./isometric/cityLayout.js";

import {

  directionFromKeyboard,

  directionFromOrthographicVector,

  directionFromScreenVector

} from "./isometric/keyboard.js";

import { loadIsometricTextures, renderIsometricScene } from "./isometric/renderer.js";

import {

  makePixelTexture,

  floorA,

  floorB,

  wallTile,

  counterTile,

  tableTile,

  chairTile,

  cupTile,

  stampTile,

  blueprintArt,

  paintPixelGrid,

  palettes

} from "./pixelArt.js";



const TILE = 48;

const CITY_ART_SCALE = TILE / 16;

const CAMERA_FOLLOW_SPEED = 7;

const BASE_DIRECTIONS = [

  "south",

  "south-west",

  "west",

  "north-west",

  "north",

  "north-east",

  "east",

  "south-east"

] as const;

type BaseDirection = (typeof BASE_DIRECTIONS)[number];

const BASE_DIRECTION_BY_DELTA: Record<string, BaseDirection> = {

  "0,1": "south-west",

  "-1,1": "west",

  "-1,0": "north-west",

  "-1,-1": "north",

  "0,-1": "north-east",

  "1,-1": "east",

  "1,0": "south-east",

  "1,1": "south"

};

const CITY_TILE_ALIASES: Record<string, string> = {

  grassAlt: "grass",

  paving: "city-plaza-paving",

  path: "city-concrete-sidewalk",

  road: "city-asphalt-road",

  roadMark: "road-lane-dash-horizontal",

  crosswalk: "road-crosswalk-horizontal"

};

const CITY_ATLAS_FRAMES: Record<string, [number, number, number, number]> = {

  fountain: [112, 0, 16, 16],

  building: [128, 0, 16, 16],

  doorCafe: [144, 0, 16, 16],

  doorLocked: [160, 0, 16, 16],

  tree: [176, 0, 16, 16],

  bench: [192, 0, 16, 16],

  lamp: [208, 0, 16, 16],

  flower: [224, 0, 16, 16],

  planter: [240, 0, 16, 16],

  lotDirt: [0, 16, 16, 16],

  lotMarker: [16, 16, 16, 16],

  "house-cottage": [0, 96, 32, 32],

  "house-townhouse": [32, 96, 32, 32],

  "house-shop-house": [64, 96, 32, 32],

  "stage-0": [0, 128, 32, 32],

  "stage-1": [32, 128, 32, 32],

  "stage-2": [64, 128, 32, 32],

  "stage-3": [96, 128, 32, 32],

  "stage-4": [128, 128, 32, 32],

  "building-upper-a": [0, 48, 16, 16],

  "building-lower-a": [16, 48, 16, 16],

  "building-upper-b": [32, 48, 16, 16],

  "building-lower-b": [48, 48, 16, 16],

  "bench-long": [64, 48, 32, 16],

  "fountain-large": [96, 96, 32, 32],

  "tree-large": [128, 64, 24, 32],

  "lamp-large": [152, 64, 16, 32]

};

const scenes = new Map([

  ["town-square", townSquareScene],

  ["cafe-corner", cafeScene]

]);

const canvas = document.querySelector<HTMLCanvasElement>("#world")!;

if (!canvas) {

  throw new Error("Missing canvas.");

}



// Local-only test identity picker. Ignored in production builds.

const params = new URLSearchParams(window.location.search);

const memberId = import.meta.env.PROD ? "ana" : (params.get("member") ?? "ana");

const actionSessionId = crypto.randomUUID();



const statusEl = document.querySelector<HTMLElement>("#status")!;

const identityEl = document.querySelector<HTMLElement>("#identity")!;

const presentEl = document.querySelector<HTMLElement>("#present")!;

const chatEl = document.querySelector<HTMLElement>("#chat")!;

const refusalsEl = document.querySelector<HTMLElement>("#refusals")!;

const reconnectEl = document.querySelector<HTMLElement>("#reconnect")!;

const orbitStateEl = document.querySelector<HTMLElement>("#orbitState")!;

const chatInput = document.querySelector<HTMLInputElement>("#chatInput")!;

const seatSelect = document.querySelector<HTMLSelectElement>("#seatSelect")!;

const orbitTarget = document.querySelector<HTMLSelectElement>("#orbitTarget")!;

const lotSelect = document.querySelector<HTMLSelectElement>("#lotSelect")!;

const claimLotButton = document.querySelector<HTMLButtonElement>("#claimLot")!;

const homesStatusEl = document.querySelector<HTMLElement>("#homesStatus")!;

const blueprintPicker = document.querySelector<HTMLElement>("#blueprintPicker")!;

const blueprintChoices = document.querySelector<HTMLElement>("#blueprintChoices")!;

const locationNameEl = document.querySelector<HTMLElement>("#locationName")!;



if (!statusEl || !identityEl || !presentEl || !chatEl || !refusalsEl || !reconnectEl || !orbitStateEl || !chatInput || !seatSelect || !orbitTarget || !lotSelect || !claimLotButton || !homesStatusEl || !blueprintPicker || !blueprintChoices || !locationNameEl) {

  throw new Error("Missing UI elements.");

}



identityEl.textContent = `You are ${memberId}. Open another profile with ?member=ben`;



interface MemberView {

  id: string;

  displayName: string;

  position?: { x: number; y: number };

  seatId?: string | null;

  drink?: { status: string } | null;

  awards?: string[];

  path?: { x: number; y: number }[];

  pathStart?: { x: number; y: number };

  pathStartedAt?: number;

  stepMs?: number;

  stepDurationsMs?: number[];

}



let socket: WebSocket | null = null;

let seq = 0;

let actionCounter = 0;

interface PendingAction {

  kind: string;

  movementDirection?: string;

  movementBarrier?: boolean;

}

const pendingActions: PendingAction[] = [];

let heldMovementDirection: string | null = null;

let movementReadyAt = 0;

let movementTimer: number | null = null;

let movementPending = false;

let myPosition = { ...TOWN_SQUARE_SPAWN };

let currentPlace = "town-square";

let currentMap = townSquareMap;

let currentScene = townSquareScene;

let currentRevision = townSquareMap.revision;

let mySeat: string | null = null;

let plans: Array<{ id: string; with: string; slot: string }> = [];

let planRequests: Array<{ from: string; to: string; slot: string }> = [];

let orbitPairs: Array<[string, string]> = [];

let desiredSeat: string | null = null;

let reconnectTimer: number | null = null;

let reconnecting = false;

let members: MemberView[] = [];
let npcs: any[] = [];

const localPreviewMember: MemberView = {

  id: memberId,

  displayName: "You",

  position: { ...TOWN_SQUARE_SPAWN }

};

let hasJoined = false;

let chatMessages: Array<{ memberId: string; text: string; audience: string }> = [];

let orbitState: "none" | "pending" | "mutual" = "none";

interface HouseView {

  id: string;

  lotId: string;

  ownerId: string;

  styleId: string | null;

  state: "awaiting-blueprint" | "building" | "finished";

  stage: number;

  stageName: string;

  stageStartedAt: number | null;

  stageEndsAt: number | null;

  remainingMs: number;

  startedAt: number | null;

  finishedAt: number | null;

}

interface LotView {

  id: string;

  name: string;

  owner: string | null;

  ownerName: string | null;

  houseId: string | null;

  house: HouseView | null;

}

let lots: LotView[] = [];

const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;



let app: PIXI.Application;

let worldLayer: PIXI.Container;

let sceneLayer: PIXI.Container;

let depthLayer: PIXI.Container;

let markerLayer: PIXI.Container;

let destinationMarker: PIXI.Graphics;

const textures = new Map<string, PIXI.Texture>();

const scenePropSprites: PIXI.Container[] = [];

const trafficSprites: Array<{ sprite: PIXI.Sprite; vehicle: TrafficVehicle }> = [];

let trafficVehicles: TrafficVehicle[] = [];

let isometricTextures = new Map<string, PIXI.Texture>();

const actorSprites: Array<{

  member: (typeof members)[number];

  root: PIXI.Container;

  shadow: PIXI.Graphics;

  avatar: PIXI.Sprite;

  nameplate: PIXI.Graphics;

  name: PIXI.Text;

  facing: BaseDirection;

}> = [];

const npcSprites: Array<{
  npc: any;
  root: PIXI.Container;
  shadow: PIXI.Graphics;
  avatar: PIXI.Sprite;
  name: PIXI.Text;
  overlay: PIXI.Graphics;
  facing: BaseDirection;
}> = [];

const baseTextures = new Map<string, PIXI.Texture>();

const lastBaseFacing = new Map<string, BaseDirection>();

function npcRoleColor(role: string): number {
  const map: Record<string, number> = {
    "Barista": 0xc07a3a,
    "Waiter": 0x3a7ac0,
    "Cashier": 0x7a3ac0,
    "Taxi driver": 0xc0c03a,
    "Construction worker": 0xc03a3a,
    "Architect": 0x3ac07a,
    "Engineer": 0x7ac0c0
  };
  return map[role] ?? 0x888888;
}

let lastRendererSize = { width: 0, height: 0 };

let cameraInitialized = false;

let cameraMaxScale = 0.32;

let introEstablishUntil = 0;

let introEaseUntil = 0;

let introFromX = 0;

let introFromY = 0;

let introFromScale = 0;

let introToX = 0;

let introToY = 0;

let introToScale = 0;

let lastCameraUpdateAt = 0;

let renderedScene: SceneSpec | null = null;

let renderedLotSignature = "";



function wsUrl(): string {

  return import.meta.env.VITE_WS_URL ?? "ws://127.0.0.1:8080";

}



function newActionId(): string {

  actionCounter += 1;

  return `${memberId}-${actionSessionId}-${actionCounter}`;

}



function send(intention: Record<string, unknown>, metadata: Omit<PendingAction, "kind"> = {}): boolean {

  if (!socket || socket.readyState !== WebSocket.OPEN) {

    return false;

  }

  seq += 1;

  const kind = String(intention.kind ?? "");

  pendingActions.push({ kind, ...metadata });

  const actionId = newActionId();

  socket.send(JSON.stringify({ seq, actionId, intention }));

  return true;

}



function clearMovementTimer(): void {

  if (movementTimer !== null) {

    window.clearTimeout(movementTimer);

    movementTimer = null;

  }

}



function requestHeldMovementStep(): void {

  if (!heldMovementDirection || movementPending) {

    return;

  }

  movementPending = send(

    { kind: "move", direction: heldMovementDirection, mapRevision: currentRevision },

    { movementDirection: heldMovementDirection }

  );

}



function scheduleHeldMovementStep(): void {

  clearMovementTimer();

  if (!heldMovementDirection || movementPending) {

    return;

  }

  const delay = Math.max(0, movementReadyAt - Date.now());

  movementTimer = window.setTimeout(() => {

    movementTimer = null;

    requestHeldMovementStep();

  }, delay);

}



function setHeldMovementDirection(direction: string | null): void {

  if (direction === heldMovementDirection) {

    return;

  }

  heldMovementDirection = direction;

  clearMovementTimer();

  if (direction) {

    scheduleHeldMovementStep();

  }

}



function stopHeldMovementImmediately(): void {

  heldMovementDirection = null;

  clearMovementTimer();

  movementPending = send({ kind: "stop" }, { movementBarrier: true });

}



function setRefusal(message: string): void {

  refusalsEl.textContent = message;

}



function clearRefusal(): void {

  refusalsEl.textContent = "";

}



async function ensureTextures(): Promise<void> {

  const atlas = await PIXI.Assets.load<PIXI.Texture>("/assets/city-atlas.svg");


  atlas.source.scaleMode = "nearest";

  for (const [name, [x, y, width, height]] of Object.entries(CITY_ATLAS_FRAMES)) {

    textures.set(name, new PIXI.Texture({

      source: atlas.source,

      frame: new PIXI.Rectangle(x, y, width, height)

    }));

  }

  const cityTiles = await PIXI.Assets.load<PIXI.Spritesheet>(

    "/assets/tiles/city/axis-commons-tiles.json"

  );

  cityTiles.textureSource.scaleMode = "linear";

  for (const [name, texture] of Object.entries(cityTiles.textures)) {

    textures.set(name, texture);

  }

  for (const path of [

    "/assets/vehicles/taxi/taxi-movement.json",

    "/assets/vehicles/ambulance/ambulance-movement.json"

  ]) {

    const vehicleSheet = await PIXI.Assets.load<PIXI.Spritesheet>(path);

    vehicleSheet.textureSource.scaleMode = "nearest";

    for (const [name, texture] of Object.entries(vehicleSheet.textures)) {

      textures.set(name, texture);

    }

  }

  const busTexture = await PIXI.Assets.load<PIXI.Texture>("/assets/vehicles/bus/commons-bus.svg");

  busTexture.source.scaleMode = "linear";

  textures.set("bus", busTexture);

  for (const action of ["pickup", "dropoff"] as const) {

    const actionDirectory = action === "pickup" ? "taxi-passenger-pickup" : "taxi-passenger-pickup-reverse";

    const actionSheet = await PIXI.Assets.load<PIXI.Texture>(

      `/assets/vehicles/taxi/actions/${actionDirectory}.png`

    );

    actionSheet.source.scaleMode = "nearest";

    for (let frame = 0; frame < 8; frame += 1) {

      textures.set(`taxi-${action}-${frame}`, new PIXI.Texture({

        source: actionSheet.source,

        frame: new PIXI.Rectangle(frame * 320, 0, 320, 192)

      }));

    }

  }

  for (const [name, sourceName] of Object.entries(CITY_TILE_ALIASES)) {

    const texture = cityTiles.textures[sourceName];

    if (!texture) {

      throw new Error(`Missing city tile texture ${sourceName}.`);

    }

    textures.set(name, texture);

  }

  const baseSheet = await PIXI.Assets.load<PIXI.Spritesheet>(

    "/assets/characters/female/base/walk/axis-commons-female-base-walk.json"

  );

  baseSheet.textureSource.scaleMode = "nearest";

  for (const [name, texture] of Object.entries(baseSheet.textures)) {

    baseTextures.set(name, texture);

  }

  isometricTextures = await loadIsometricTextures();

  for (const [name, texture] of isometricTextures) {

    textures.set(name, texture);

  }

  textures.set("floorA", makePixelTexture(floorA, palettes.floor, "floorA"));

  textures.set("floorB", makePixelTexture(floorB, palettes.floorB, "floorB"));

  textures.set("wall", makePixelTexture(wallTile, palettes.wall, "wall"));

  textures.set("counter", makePixelTexture(counterTile, palettes.counter, "counter"));

  textures.set("table", makePixelTexture(tableTile, palettes.table, "table"));

  textures.set("chair", makePixelTexture(chairTile, palettes.chair, "chair"));

  textures.set("cup", makePixelTexture(cupTile, palettes.cup, "cup"));

  textures.set("stamp", makePixelTexture(stampTile, palettes.stamp, "stamp"));

}



function tileTexture(kind: string): PIXI.Texture {

  const texture = textures.get(kind);

  if (!texture) {

    throw new Error(`Missing texture ${kind}.`);

  }

  return texture;

}



function buildingTextureName(x: number, y: number): string {

  if (currentPlace !== "town-square" || y > 1 || x < 4 || x > 11) {

    return "building";

  }

  const side = x < 8 ? "a" : "b";

  return `building-${y === 0 ? "upper" : "lower"}-${side}`;

}



function addTile(textureName: string, x: number, y: number, tileSize: number): void {

  const sprite = new PIXI.Sprite(tileTexture(textureName));

  sprite.x = x * tileSize;

  sprite.y = y * tileSize;

  sprite.width = tileSize;

  sprite.height = tileSize;

  sceneLayer.addChild(sprite);

}



function currentPosition(member: (typeof members)[number]): { x: number; y: number } | undefined {

  return positionAlongWalk(member, Date.now(), reducedMotion);

}





function baseTexture(direction: BaseDirection, frame: number): PIXI.Texture {

  const texture = baseTextures.get(`female-base-${direction}-${frame}`);

  if (!texture) {

    throw new Error(`Missing female base sprite ${direction}-${frame}.`);

  }

  return texture;

}



function baseAnimation(

  member: (typeof members)[number],

  now: number,

  fallback: BaseDirection

): { direction: BaseDirection; frame: number } {

  if (!member.path || !member.pathStart || typeof member.pathStartedAt !== "number" || member.path.length === 0) {

    return { direction: fallback, frame: 0 };

  }



  const elapsed = Math.max(0, now - member.pathStartedAt);

  const durations = resolveWalkStepDurations(member.path.length, member.stepDurationsMs, member.stepMs);

  if (durations.length !== member.path.length) {

    return { direction: fallback, frame: 0 };

  }

  const step = completedWalkSteps(durations, elapsed);

  if (step >= member.path.length) {

    return { direction: fallback, frame: 0 };

  }



  const previous = step === 0 ? member.pathStart : member.path[step - 1];

  const next = member.path[step];

  const delta = `${Math.sign(next.x - previous.x)},${Math.sign(next.y - previous.y)}`;

  const direction = BASE_DIRECTION_BY_DELTA[delta] ?? fallback;

  const progress = Math.min(

    1,

    Math.max(0, (elapsed - elapsedWalkStepMs(durations, step)) / durations[step])

  );

  return {

    direction,

    frame: reducedMotion ? 0 : Math.min(5, Math.floor(progress * 6))

  };

}



function formatRemaining(ms: number): string {

  const left = Math.max(0, ms);

  if (left >= 60_000) {

    return `${Math.ceil(left / 60_000)} min`;

  }

  return `${Math.ceil(left / 1000)} s`;

}



function drawLots(tileSize: number): void {

  for (const spec of LOT_SPECS) {

    const view = lots.find((lot) => lot.id === spec.id);

    const bounds = lotBounds(spec);

    const lotX = bounds.minX * tileSize;

    const lotY = bounds.minY * tileSize;

    const lotWidth = bounds.width * tileSize;

    const lotHeight = bounds.height * tileSize;



    for (const tile of spec.tiles) {

      const sprite = new PIXI.Sprite(tileTexture("lotDirt"));

      sprite.x = tile.x * tileSize;

      sprite.y = tile.y * tileSize;

      sprite.width = tileSize;

      sprite.height = tileSize;

      sceneLayer.addChild(sprite);

    }



    const outline = new PIXI.Graphics();

    outline.rect(lotX + 2, lotY + 2, lotWidth - 4, lotHeight - 4);

    outline.stroke({ width: 3, color: 0x6b5a3a, alpha: 0.5 });

    sceneLayer.addChild(outline);



    const owner = view?.owner ?? null;

    if (!owner) {

      const prompt = new PIXI.Text({

        text: "Claim lot",

        style: {

          fontFamily: "system-ui, sans-serif",

          fontSize: 11,

          fill: 0x3b2a1a

        }

      });

      prompt.anchor.set(0.5, 0.5);

      prompt.x = lotX + lotWidth / 2;

      prompt.y = lotY + lotHeight / 2;

      sceneLayer.addChild(prompt);

      continue;

    }



    const ownerLabel = new PIXI.Text({

      text: view?.ownerName ?? owner,

      style: {

        fontFamily: "system-ui, sans-serif",

        fontSize: 11,

        fill: 0x2b1f14

      }

    });

    ownerLabel.anchor.set(0.5, 1);

    ownerLabel.x = lotX + lotWidth / 2;

    ownerLabel.y = lotY + lotHeight - 4;

    sceneLayer.addChild(ownerLabel);



    const marker = new PIXI.Sprite(tileTexture("lotMarker"));

    marker.x = lotX + lotWidth - 28;

    marker.y = lotY + 4;

    marker.width = 24;

    marker.height = 24;

    sceneLayer.addChild(marker);



    const house = view?.house;

    if (!house) {

      continue;

    }

    if (house.state === "building" && house.stage >= 0 && house.stage < BUILD_STAGES.length) {

      const stageTexture = textures.get(`stage-${house.stage}`);

      if (stageTexture) {

        const stageSprite = new PIXI.Sprite(stageTexture);

        stageSprite.x = lotX;

        stageSprite.y = lotY;

        stageSprite.width = lotWidth;

        stageSprite.height = lotHeight;

        sceneLayer.addChild(stageSprite);

      }

      const remaining = house.stageEndsAt !== null

        ? Math.max(0, house.stageEndsAt - Date.now())

        : house.remainingMs;

      const stageName = house.stageName || BUILD_STAGES[house.stage] || "Building";

      const progress = new PIXI.Text({

        text: `${stageName} - ${formatRemaining(remaining)} left`,

        style: {

          fontFamily: "system-ui, sans-serif",

          fontSize: 10,

          fill: 0x2b1f14

        }

      });

      progress.anchor.set(0.5, 1);

      progress.x = lotX + lotWidth / 2;

      progress.y = lotY + lotHeight - 18;

      sceneLayer.addChild(progress);

    } else if (house.state === "finished" && house.styleId) {

      const houseTexture = textures.get(`house-${house.styleId}`);

      if (houseTexture) {

        const houseSprite = new PIXI.Sprite(houseTexture);

        houseSprite.x = lotX;

        houseSprite.y = lotY;

        houseSprite.width = lotWidth;

        houseSprite.height = lotHeight;

        sceneLayer.addChild(houseSprite);

      }

    }

  }

}



function renderScene(): void {

  if (scenePropSprites.length > 0) {

    depthLayer.removeChild(...scenePropSprites);

    scenePropSprites.length = 0;

  }

  sceneLayer.removeChildren();

  if (currentScene.projection === "isometric") {

    sceneLayer.position.set(0, ISO_VERTICAL_OFFSET);

    depthLayer.position.set(0, ISO_VERTICAL_OFFSET);

    markerLayer.position.set(0, ISO_VERTICAL_OFFSET);

    scenePropSprites.push(...renderIsometricScene(

      currentScene,

      sceneLayer,

      depthLayer,

      isometricTextures,

      lots

    ));

    for (const car of trafficSprites) {

      car.sprite.visible = currentPlace === "town-square";

    }

    return;

  }

  sceneLayer.position.set(0, 0);

  depthLayer.position.set(0, 0);

  markerLayer.position.set(0, 0);

  const tileSize = currentScene.tileSize;

  const props: PIXI.Sprite[] = [];

  for (let y = 0; y < currentScene.height; y += 1) {

    for (let x = 0; x < currentScene.width; x += 1) {

      let kind = currentScene.tiles[y][x];

      const grass = (x * 7 + y * 13) % 4 === 0 ? "grassAlt" : "grass";

      if (kind === "grass" && (x * 7 + y * 13) % 4 === 0) {

        kind = "grassAlt";

      }

      if (kind === "roadMark") {

        addTile("road", x, y, tileSize);

        addTile("roadMark", x, y, tileSize);

        continue;

      }

      if (kind === "tree") {

        addTile(grass, x, y, tileSize);

        const tree = new PIXI.Sprite(tileTexture("tree-large"));

        tree.anchor.set(0.5, 1);

        tree.width = 24 * CITY_ART_SCALE;

        tree.height = 32 * CITY_ART_SCALE;

        tree.position.set(x * tileSize + tileSize / 2, (y + 1) * tileSize);

        props.push(tree);

        continue;

      }

      if (kind === "lamp") {

        addTile("paving", x, y, tileSize);

        const lamp = new PIXI.Sprite(tileTexture("lamp-large"));

        lamp.anchor.set(0.5, 1);

        lamp.width = 16 * CITY_ART_SCALE;

        lamp.height = 32 * CITY_ART_SCALE;

        lamp.position.set(x * tileSize + tileSize / 2, (y + 1) * tileSize);

        props.push(lamp);

        continue;

      }

      if (kind === "bench") {

        if (currentScene.tiles[y][x - 1] === "bench") {

          continue;

        }

        const longBench = currentScene.tiles[y][x + 1] === "bench";

        addTile(grass, x, y, tileSize);

        if (longBench) {

          addTile(grass, x + 1, y, tileSize);

        }

        const bench = new PIXI.Sprite(tileTexture(longBench ? "bench-long" : "bench"));

        bench.width = (longBench ? 24 : 16) * CITY_ART_SCALE;

        bench.height = 10 * CITY_ART_SCALE;

        const benchSpan = longBench ? tileSize * 2 : tileSize;

        bench.position.set(

          x * tileSize + (benchSpan - bench.width) / 2,

          y * tileSize + (tileSize - bench.height) / 2

        );

        props.push(bench);

        continue;

      }

      if (kind === "fountain") {

        addTile("paving", x, y, tileSize);

        if (

          currentScene.tiles[y][x + 1] === "fountain" &&

          currentScene.tiles[y + 1]?.[x] === "fountain" &&

          currentScene.tiles[y + 1]?.[x + 1] === "fountain"

        ) {

          const fountain = new PIXI.Sprite(tileTexture("fountain-large"));

          fountain.x = x * tileSize;

          fountain.y = y * tileSize;

          fountain.width = 32 * CITY_ART_SCALE;

          fountain.height = 32 * CITY_ART_SCALE;

          props.push(fountain);

        }

        continue;

      }

      const textureName = kind === "building" ? buildingTextureName(x, y) : kind;

      addTile(textureName, x, y, tileSize);

    }

  }



  if (currentPlace === "town-square") {

    drawLots(tileSize);

  }



  for (const furniture of currentScene.furniture) {

    const textureName = furniture.type === "table" ? "table" : "counter";

    const sprite = new PIXI.Sprite(tileTexture(textureName));

    sprite.x = furniture.x * tileSize;

    sprite.y = furniture.y * tileSize;

    sprite.width = furniture.width * tileSize;

    sprite.height = furniture.height * tileSize;

    sceneLayer.addChild(sprite);

  }



  if (currentScene.labels) {

    for (const seat of currentScene.seats) {

      const chair = new PIXI.Sprite(tileTexture("chair"));

      chair.x = seat.position.x * tileSize;

      chair.y = seat.position.y * tileSize;

      chair.width = tileSize;

      chair.height = tileSize;

      sceneLayer.addChild(chair);



      const label = new PIXI.Text({

        text: seat.id,

        style: {

          fontFamily: "system-ui, sans-serif",

          fontSize: 10,

          fill: 0x5f4b32

        }

      });

      label.x = seat.position.x * tileSize + tileSize / 2;

      label.y = seat.position.y * tileSize + 2;

      label.anchor.set(0.5, 0);

      sceneLayer.addChild(label);

    }

  }

  for (const prop of props) {

    prop.zIndex = prop.y + (1 - prop.anchor.y) * prop.height;

  }

  scenePropSprites.push(...props);

  depthLayer.addChild(...props);

  depthLayer.sortChildren();

  for (const car of trafficSprites) {

    car.sprite.visible = currentPlace === "town-square";

  }

}



function renderActors(): void {

  for (const actor of actorSprites) {

    depthLayer.removeChild(actor.root);

  }

  actorSprites.length = 0;

  const selfIsPresent = members.some((member) => member.id === memberId);

  const renderMembers =

    selfIsPresent || (import.meta.env.PROD && !hasJoined)

      ? members

      : [...members, localPreviewMember];

  for (const member of renderMembers) {

    const position = currentPosition(member);

    if (!position) {

      continue;

    }

    const root = new PIXI.Container();

    const shadow = new PIXI.Graphics();

    shadow.ellipse(0, 0, 13, 4).fill({ color: 0x21342e, alpha: 0.3 });

    const facing = lastBaseFacing.get(member.id) ?? "south";

    const avatar = new PIXI.Sprite(baseTexture(facing, 0));

    avatar.anchor.set(0.5, 0.92);

    const avatarSize = currentScene.projection === "isometric" ? 56 : 64;

    avatar.width = avatarSize;

    avatar.height = avatarSize;

    const name = new PIXI.Text({

      text: member.displayName,

      style: {

        fontFamily: "system-ui, sans-serif",

        fontSize: 10,

        fill: 0xfff4df,

        fontWeight: "600"

      }

    });

    name.anchor.set(0.5, 1);

    const nameplate = new PIXI.Graphics();

    const nameplateY = currentScene.projection === "isometric" ? -68 : -63;

    nameplate.roundRect(-name.width / 2 - 5, nameplateY, name.width + 10, 15, 5);

    nameplate.fill({ color: 0x20312d, alpha: 0.9 });

    name.position.set(0, currentScene.projection === "isometric" ? -69 : -64);

    root.addChild(shadow, avatar);



    if (member.awards && member.awards.length > 0) {

      const badge = new PIXI.Sprite(tileTexture("stamp"));

      badge.width = 16;

      badge.height = 16;

      badge.position.set(4, -18);

      root.addChild(badge);

    }



    if (member.drink?.status === "delivered") {

      const cup = new PIXI.Sprite(tileTexture("cup"));

      cup.width = 16;

      cup.height = 16;

      cup.position.set(-20, -18);

      root.addChild(cup);

    }

    root.addChild(nameplate, name);

    depthLayer.addChild(root);

    actorSprites.push({ member, root, shadow, avatar, nameplate, name, facing });

  }

  // NPC sprites
  for (const ns of npcSprites) {
    depthLayer.removeChild(ns.root);
  }
  npcSprites.length = 0;
  for (const npc of npcs) {
    const root = new PIXI.Container();
    const shadow = new PIXI.Graphics();
    shadow.ellipse(0, 0, 13, 4).fill({ color: 0x21342e, alpha: 0.3 });
    const avatar = new PIXI.Sprite(baseTexture("south", 0));
    avatar.anchor.set(0.5, 0.92);
    const avatarSize = currentScene.projection === "isometric" ? 56 : 64;
    avatar.width = avatarSize;
    avatar.height = avatarSize;
    // colour per role
    const roleColor = npcRoleColor(npc.role);
    avatar.tint = roleColor;
    const name = new PIXI.Text({
      text: npc.role,
      style: { fontFamily: "system-ui, sans-serif", fontSize: 10, fill: 0xfff4df, fontWeight: "600" }
    });
    name.anchor.set(0.5, 1);
    const overlay = new PIXI.Graphics();
    overlay.position.set(0, -24);
    root.addChild(shadow, avatar, overlay, name);
    name.position.set(0, currentScene.projection === "isometric" ? -69 : -64);
    depthLayer.addChild(root);
    npcSprites.push({ npc, root, shadow, avatar, name, overlay, facing: "south" });
  }

  updateActorPositions();

}



function updateActorPositions(): void {

  const tileSize = currentScene.tileSize;

  for (const actor of actorSprites) {

    const position = currentPosition(actor.member);

    if (!position) {

      actor.root.visible = false;

      continue;

    }

    actor.root.visible = true;

    const worldPoint = currentScene.projection === "isometric"

      ? projectWorldPoint(position, currentScene.height)

      : { x: position.x * tileSize + tileSize / 2, y: position.y * tileSize + tileSize - 4 };

    actor.root.position.set(worldPoint.x, worldPoint.y);

    actor.root.zIndex = currentScene.projection === "isometric"

      ? depthKey(position, 5)

      : actor.root.y;

    depthLayer.sortChildren();

    const animation = baseAnimation(actor.member, Date.now(), actor.facing);

    actor.facing = animation.direction;

    lastBaseFacing.set(actor.member.id, animation.direction);

    const texture = baseTexture(animation.direction, animation.frame);

    if (actor.avatar.texture !== texture) {

      actor.avatar.texture = texture;

    }

  }

  // NPC positions
  for (const ns of npcSprites) {
    const pos = ns.npc.position;
    if (!pos) {
      ns.root.visible = false;
      continue;
    }
    ns.root.visible = true;
    const worldPoint = currentScene.projection === "isometric"
      ? projectWorldPoint(pos, currentScene.height)
      : { x: pos.x * tileSize + tileSize / 2, y: pos.y * tileSize + tileSize - 4 };
    ns.root.position.set(worldPoint.x, worldPoint.y);
    ns.root.zIndex = currentScene.projection === "isometric"
      ? depthKey(pos, 5)
      : ns.root.y;
    // idle bob
    const bob = Math.sin(Date.now() / 400) * 2;
    ns.avatar.y = bob;
    // action overlay
    const ov = ns.overlay;
    ov.clear();
    const action = ns.npc.action ?? ns.npc.step?.action;
    if (action === "carry-cup") {
      ov.circle(8, -4, 4).fill({ color: 0xffffff });
    } else if (action === "steam" || action === "pull-coffee") {
      ov.circle(0, -18, 3).fill({ color: 0xffffff, alpha: 0.7 });
      ov.circle(4, -22, 2).fill({ color: 0xffffff, alpha: 0.5 });
    } else if (action === "hammer") {
      ov.rect(6, -10, 2, 8).fill({ color: 0x8a6a3a });
    } else if (action === "look-plan" || action === "check") {
      ov.rect(-6, -12, 12, 8).fill({ color: 0xe8d9a0 });
    }
    // facing from step
    const step = ns.npc.step;
    if (step && step.tile) {
      const dx = step.tile.x - pos.x;
      const dy = step.tile.y - pos.y;
      if (Math.abs(dx) > Math.abs(dy)) {
        ns.facing = dx > 0 ? "east" : "west";
      } else if (dy !== 0) {
        ns.facing = dy > 0 ? "south" : "north";
      }
    }
  }
  depthLayer.sortChildren();

}



function createTraffic(): void {

  trafficVehicles = createTrafficFleet(TRAFFIC_ROADS, currentScene.width);

  trafficSprites.length = 0;

  for (const vehicle of trafficVehicles) {

    const texture = vehicle.kind === "bus" ? tileTexture("bus") : tileTexture(`${vehicle.kind}-${vehicle.heading}-0`);

    const sprite = new PIXI.Sprite(texture);

    sprite.anchor.set(0.5, 0.9);

    const scale = vehicle.kind === "taxi" ? 0.72 : vehicle.kind === "ambulance" ? 0.82 : 1;

    sprite.scale.set(scale);

    depthLayer.addChild(sprite);

    trafficSprites.push({ sprite, vehicle });

  }

}



function updateTraffic(now: number): void {

  if (currentPlace !== "town-square" || currentScene.projection !== "isometric") {

    for (const car of trafficSprites) car.sprite.visible = false;

    return;

  }

  const pedestrians = members.flatMap((member) => {

    const position = currentPosition(member);

    return position ? [position] : [];

  });

  const poses = reducedMotion

    ? new Map(trafficVehicles.map((vehicle) => [vehicle.id, {

        x: vehicle.x,

        y: vehicle.y,

        speedMps: 0,

        frame: vehicle.animationFrame,

        heading: vehicle.heading,

        state: vehicle.state,

        visible: vehicle.state !== "offscreen",

        rotation: Math.atan2(

          (vehicle.lastMoveDirection.x + vehicle.lastMoveDirection.y) * 32,

          (vehicle.lastMoveDirection.x - vehicle.lastMoveDirection.y) * 64

        ),

        actionFrame: Math.min(7, Math.max(0, Math.floor((now - vehicle.actionStartedAt) / 420)))

      }]))

    : stepTraffic(trafficVehicles, TRAFFIC_ROADS, pedestrians, now);

  for (const car of trafficSprites) {

    const pose = poses.get(car.vehicle.id);

    if (!pose) continue;

    const point = projectWorldPoint(pose, currentScene.height);

    car.sprite.position.set(point.x, point.y);

    car.sprite.zIndex = depthKey(pose, 2);

    car.sprite.visible = pose.visible;

    if (car.vehicle.kind === "bus") {

      const flip = car.vehicle.lastMoveDirection.x < 0 ? -1 : 1;

      car.sprite.scale.set(flip, 1);

    }

    const action = car.vehicle.kind === "taxi" && (pose.state === "pickup" || pose.state === "dropoff")

      ? pose.state

      : null;

    const texture = car.vehicle.kind === "bus"

      ? tileTexture("bus")

      : action

        ? tileTexture(`taxi-${action}-${pose.actionFrame}`)

        : tileTexture(`${car.vehicle.kind}-${pose.heading}-${pose.frame}`);

    if (car.vehicle.kind === "taxi") {

      const scale = action ? 0.5 : 0.72;

      car.sprite.scale.set(scale * (action && car.vehicle.direction === -1 ? -1 : 1), scale);

    }

    if (car.sprite.texture !== texture) {

      car.sprite.texture = texture;

    }

  }

  depthLayer.sortChildren();

}



function updateLocationLabel(): void {

  locationNameEl.textContent = currentScene.name;

}



function render(): void {

  const lotSignature = JSON.stringify(lots.map((lot) => [

    lot.id,

    lot.owner,

    lot.ownerName,

    lot.house?.state,

    lot.house?.stage,

    lot.house?.styleId,

    Math.ceil((lot.house?.remainingMs ?? 0) / 60_000)

  ]));

  if (renderedScene !== currentScene || lotSignature !== renderedLotSignature) {

    renderScene();

    renderedScene = currentScene;

    renderedLotSignature = lotSignature;

  }

  renderActors();

  updateNpcHint();

  layoutView();

}



function updateNpcHint(): void {
  const help = document.querySelector<HTMLElement>("#movementHelp");
  if (!help) return;
  const defaultText = "Focus the world, then hold arrows or WASD. Space stops. Click or tap a tile to walk there.";
  if (!myPosition || npcs.length === 0) {
    help.textContent = defaultText;
    return;
  }
  let nearest: any = null;
  let best = 2;
  for (const npc of npcs) {
    const pos = npc.position;
    if (!pos) continue;
    const d = Math.abs(pos.x - myPosition.x) + Math.abs(pos.y - myPosition.y);
    if (d <= 1 && d < best) {
      best = d;
      nearest = npc;
    }
  }
  if (nearest) {
    help.textContent = `${nearest.role ?? "NPC"}: ${nearest.id}`;
  } else {
    help.textContent = defaultText;
  }
}

function updatePresent(): void {

  presentEl.innerHTML = "";

  for (const member of members) {

    const item = document.createElement("li");

    const seat = member.seatId ? ` seated at ${member.seatId}` : "";

    const drink = member.drink?.status === "delivered" ? ", drink delivered" : "";

    const stamp = member.awards && member.awards.length > 0 ? ", First Round stamp" : "";

    item.textContent = `${member.displayName}${seat}${drink}${stamp}`;

    presentEl.appendChild(item);

  }

}



function updateChat(): void {

  chatEl.innerHTML = "";

  for (const message of chatMessages) {

    const item = document.createElement("li");

    item.textContent = `${message.memberId}: ${message.text} (${message.audience})`;

    chatEl.appendChild(item);

  }

}



function updateSeats(): void {

  seatSelect.innerHTML = "";

  for (const seat of cafeMap.seats.values()) {

    const option = document.createElement("option");

    option.value = seat.id;

    option.textContent = `${seat.id} (${seat.tableId})`;

    seatSelect.appendChild(option);

  }

}



function buildBlueprintPreview(blueprintId: string): HTMLCanvasElement {

  const preview = document.createElement("canvas");

  const art = blueprintArt[blueprintId];

  if (art) {

    paintPixelGrid(preview, art.grid, art.palette);

  }

  preview.setAttribute("aria-hidden", "true");

  return preview;

}



function updateHomesUI(): void {

  const previous = lotSelect.value;

  lotSelect.innerHTML = "";

  for (const lot of lots) {

    const option = document.createElement("option");

    option.value = lot.id;

    option.textContent = `${lot.name} (${lot.owner ? "claimed" : "empty"})`;

    lotSelect.appendChild(option);

  }

  const myLot = lots.find((lot) => lot.owner === memberId) ?? null;

  if (previous && lots.some((lot) => lot.id === previous)) {

    lotSelect.value = previous;

  } else if (myLot) {

    lotSelect.value = myLot.id;

  }

  const selected = lots.find((lot) => lot.id === lotSelect.value) ?? null;

  const canClaim = Boolean(selected && !selected.owner && !myLot && currentPlace === "town-square");

  claimLotButton.hidden = !canClaim;

  claimLotButton.disabled = !canClaim;



  let status = "Go to the town square to claim a lot.";

  if (currentPlace === "town-square") {

    if (lots.length === 0) {

      status = "No lots loaded yet.";

    } else if (myLot) {

      const house = myLot.house;

      if (!house || house.state === "awaiting-blueprint") {

        status = `${myLot.name}: claimed. Pick a blueprint.`;

      } else if (house.state === "building") {

        const remaining = house.stageEndsAt !== null

          ? Math.max(0, house.stageEndsAt - Date.now())

          : house.remainingMs;

        status = `${myLot.name}: ${house.stageName} - ${formatRemaining(remaining)} left.`;

      } else {

        status = `${myLot.name}: house finished.`;

      }

    } else if (selected?.owner) {

      status = `${selected.name} is claimed by ${selected.ownerName ?? selected.owner}.`;

    } else {

      status = "Stand next to an empty lot and claim it.";

    }

  }

  homesStatusEl.textContent = status;



  const pickerFor = myLot && myLot.house?.state === "awaiting-blueprint" ? myLot : null;

  blueprintPicker.hidden = !pickerFor;

  if (pickerFor) {

    blueprintChoices.innerHTML = "";

    for (const blueprint of HOUSE_BLUEPRINTS) {

      const button = document.createElement("button");

      button.type = "button";

      button.className = "blueprint-choice";

      button.setAttribute("aria-label", `Choose ${blueprint.name} blueprint`);

      const preview = buildBlueprintPreview(blueprint.id);

      const label = document.createElement("span");

      label.textContent = blueprint.name;

            const meta = document.createElement("span");
      meta.className = "blueprint-meta";
      meta.textContent = `${blueprint.width} x ${blueprint.height} tiles, free`;
      const build = document.createElement("span");
      build.className = "blueprint-build";
      build.textContent = "Build this";
      button.append(preview, label, meta, build);

      button.addEventListener("click", () => {

        send({ kind: "chooseBlueprint", lotId: pickerFor.id, blueprintId: blueprint.id });

      });

      blueprintChoices.appendChild(button);

    }

  }

}



function updateOrbitTargets(): void {

  orbitTarget.innerHTML = "";

  for (const member of members) {

    if (member.id === memberId) {

      continue;

    }

    const option = document.createElement("option");

    option.value = member.id;

    option.textContent = member.displayName;

    orbitTarget.appendChild(option);

  }

}



function layoutView(now = performance.now()): void {

  if (!app?.renderer) {

    return;

  }

  const viewportWidth = Math.max(1, Math.round(window.visualViewport?.width ?? window.innerWidth));

  const viewportHeight = Math.max(1, Math.round(window.visualViewport?.height ?? window.innerHeight));

  if (viewportWidth !== lastRendererSize.width || viewportHeight !== lastRendererSize.height) {

    app.renderer.resize(viewportWidth, viewportHeight, window.devicePixelRatio || 1);

    lastRendererSize = { width: viewportWidth, height: viewportHeight };

  }

  const bounds = currentScene.projection === "isometric"

    ? isoWorldBounds(currentMap.width, currentMap.height)

    : { x: currentMap.width * TILE, y: currentMap.height * TILE };

  const mapWidth = bounds.x;

  const mapHeight = bounds.y;

    let scale = Math.min(

    0.72,

    Math.max(0.32, Math.min(viewportWidth / 1800, viewportHeight / 1100))

  );

  if (currentScene.projection === "isometric" && currentPlace === "town-square") {

    scale = Math.max(scale, 40 / 56);

  }

  worldLayer.scale.set(scale);

  const me = members.find((member) => member.id === memberId);

  const pos = me ? currentPosition(me) : undefined;

  const fallback = { x: (currentMap.width - 1) / 2, y: (currentMap.height - 1) / 2 };

  const playerPoint = currentScene.projection === "isometric"

    ? projectWorldPoint(pos ?? fallback, currentMap.height)

    : { x: (pos?.x ?? fallback.x) * TILE + TILE / 2, y: (pos?.y ?? fallback.y) * TILE + TILE / 2 };

  const playerX = playerPoint.x;

  const playerY = playerPoint.y;

  const paddedPlayerY = playerY + (currentScene.projection === "isometric" ? ISO_VERTICAL_OFFSET : 0);
  (window as any).playerWorldPosition = { x: playerX, y: paddedPlayerY };

  const scaledMapWidth = mapWidth * scale;

  const scaledMapHeight = mapHeight * scale;

  let x = viewportWidth / 2 - playerX * scale;

  let y = viewportHeight / 2 - paddedPlayerY * scale;

  if (scaledMapWidth <= viewportWidth) {

    x = (viewportWidth - scaledMapWidth) / 2;

  } else {

    x = Math.min(0, Math.max(viewportWidth - scaledMapWidth, x));

  }

  if (scaledMapHeight <= viewportHeight) {

    y = (viewportHeight - scaledMapHeight) / 2;

  } else {

    y = Math.min(0, Math.max(viewportHeight - scaledMapHeight, y));

  }

  if (!cameraInitialized) {

    let startScale = currentScene.projection === "isometric"

      ? Math.min(scale, 0.32)

      : scale;

    let centerPoint: { x: number; y: number };

    if (currentScene.projection === "isometric") {

      const buildingRects = Array.isArray((window as any).buildingRects)

        ? ((window as any).buildingRects as Array<{ id: string; x: number; y: number; width: number; height: number }>)

        : [];

      if (buildingRects.length > 0) {

        let minX = Infinity;

        let minY = Infinity;

        let maxX = -Infinity;

        let maxY = -Infinity;

        for (const rect of buildingRects) {

          minX = Math.min(minX, rect.x);

          minY = Math.min(minY, rect.y);

          maxX = Math.max(maxX, rect.x + rect.width);

          maxY = Math.max(maxY, rect.y + rect.height);

        }

        const margin = 32;

        const contentWidth = Math.max(1, maxX - minX);

        const contentHeight = Math.max(1, maxY - minY);

        const fitScale = Math.min(

          (viewportWidth - margin * 2) / contentWidth,

          (viewportHeight - margin * 2) / contentHeight

        );

                startScale = Math.min(startScale, fitScale);

        cameraMaxScale = fitScale;

        centerPoint = {

          x: (minX + maxX) / 2,

          y: (minY + maxY) / 2 - ISO_VERTICAL_OFFSET

        };

        (window as any).startCameraBbox = { minX, minY, maxX, maxY, fitScale, margin };

      } else {

        centerPoint = projectWorldPoint({ x: 24, y: 26 }, currentMap.height);

      }

    } else {

      centerPoint = {

        x: (currentMap.width - 1) * TILE / 2 + TILE / 2,

        y: (currentMap.height - 1) * TILE / 2 + TILE / 2

      };

    }

    worldLayer.scale.set(startScale);

    const centerPaddedY = centerPoint.y + (currentScene.projection === "isometric" ? ISO_VERTICAL_OFFSET : 0);

    const scaledWidth = mapWidth * startScale;

    const scaledHeight = mapHeight * startScale;

    let startX = viewportWidth / 2 - centerPoint.x * startScale;

    let startYPosition = viewportHeight / 2 - centerPaddedY * startScale;

    if (scaledWidth <= viewportWidth) startX = (viewportWidth - scaledWidth) / 2;

    else startX = Math.min(0, Math.max(viewportWidth - scaledWidth, startX));

    if (scaledHeight <= viewportHeight) startYPosition = (viewportHeight - scaledHeight) / 2;

    else startYPosition = Math.min(0, Math.max(viewportHeight - scaledHeight, startYPosition));

    worldLayer.position.set(startX, startYPosition);

    (window as any).startCameraTransform = { x: startX, y: startYPosition, scale: startScale };

    const buildingContainers = Array.isArray((window as any).buildingContainers)

      ? (window as any).buildingContainers

      : [];

    (window as any).firstFrameBuildingBounds = buildingContainers.map((container: any) => {

      const bounds = container.getBounds();

      return {

        id: container.buildingId ?? container.name ?? "building",

        left: bounds.x,

        top: bounds.y,

        right: bounds.x + bounds.width,

        bottom: bounds.y + bounds.height

      };

    });

    const nowInit = performance.now();

    introFromX = startX;

    introFromY = startYPosition;

    introFromScale = startScale;

    if (currentScene.projection === "isometric") {

      const spawnPoint = projectWorldPoint({ x: 24, y: 27 }, currentMap.height);

      const spawnPaddedY = spawnPoint.y + ISO_VERTICAL_OFFSET;

      const playableScale = Math.max(scale, 40 / 56);

      const playableScaledMapWidth = mapWidth * playableScale;

      const playableScaledMapHeight = mapHeight * playableScale;

      let playableX = viewportWidth / 2 - spawnPoint.x * playableScale;

      let playableY = viewportHeight / 2 - spawnPaddedY * playableScale;

      if (playableScaledMapWidth <= viewportWidth) playableX = (viewportWidth - playableScaledMapWidth) / 2;

      else playableX = Math.min(0, Math.max(viewportWidth - playableScaledMapWidth, playableX));

      if (playableScaledMapHeight <= viewportHeight) playableY = (viewportHeight - playableScaledMapHeight) / 2;

      else playableY = Math.min(0, Math.max(viewportHeight - playableScaledMapHeight, playableY));

      introToX = playableX;

      introToY = playableY;

      introToScale = playableScale;

      if (reducedMotion) {

        introEstablishUntil = nowInit;

        introEaseUntil = nowInit;

        worldLayer.scale.set(playableScale);

        worldLayer.position.set(playableX, playableY);

        app.renderer.render(app.stage);

        (window as any).startCameraTransform = { x: playableX, y: playableY, scale: playableScale };

      } else {

        introEstablishUntil = nowInit + 1200;

        introEaseUntil = nowInit + 1200 + 600;

      }

    } else {

      introEstablishUntil = nowInit;

      introEaseUntil = nowInit;

    }


    cameraInitialized = true;

  } else if (now < introEstablishUntil) {


    // establishing shot: hold fit-all frame

    worldLayer.scale.set(introFromScale);

    worldLayer.position.set(introFromX, introFromY);

    } else if (now < introEaseUntil) {
    const t = Math.min(1, (now - introEstablishUntil) / 600);
    const eased = t * t * (3 - 2 * t); // smoothstep
    const s = introFromScale + (scale - introFromScale) * eased;
    worldLayer.scale.set(s);
    worldLayer.position.set(
      introFromX + (x - introFromX) * eased,
      introFromY + (y - introFromY) * eased
    );
  } else {


    const elapsed = Math.max(0, now - lastCameraUpdateAt);

    worldLayer.position.set(

      easeCameraPosition(worldLayer.x, x, elapsed, CAMERA_FOLLOW_SPEED, reducedMotion),

      easeCameraPosition(worldLayer.y, y, elapsed, CAMERA_FOLLOW_SPEED, reducedMotion)

    );

    worldLayer.scale.set(scale);

  }

  lastCameraUpdateAt = now;

}



function switchPlace(place: string, revision?: string): void {

  if (place && place !== currentPlace) {

    currentPlace = place;

    currentMap = maps.get(place) ?? cafeMap;

    currentScene = scenes.get(place) ?? currentScene;

    cameraInitialized = false;

  }

  if (revision) {

    currentRevision = revision;

  }

  updateLocationLabel();

}





function isMutualOrbit(otherId: string): boolean {

  return orbitPairs.some((pair) => pair.includes(memberId) && pair.includes(otherId));

}



function updatePlanTargets(): void {

  const targetSelect = document.querySelector<HTMLSelectElement>("#planTarget");

  if (!targetSelect) {

    return;

  }

  targetSelect.innerHTML = "";

  if (!mySeat) {

    const option = document.createElement("option");

    option.value = "";

    option.textContent = "Sit at a table first";

    targetSelect.appendChild(option);

    targetSelect.disabled = true;

    return;

  }

  const tableId = mySeat.split("-s")[0];

  const candidates = members.filter((member) => {

    if (member.id === memberId || !member.seatId) {

      return false;

    }

    const otherTable = member.seatId.split("-s")[0];

    return otherTable === tableId && isMutualOrbit(member.id);

  });

  targetSelect.disabled = candidates.length === 0;

  for (const member of candidates) {

    const option = document.createElement("option");

    option.value = member.id;

    option.textContent = member.displayName;

    targetSelect.appendChild(option);

  }

  if (candidates.length === 0) {

    const option = document.createElement("option");

    option.value = "";

    option.textContent = "No Orbit member at this table";

    targetSelect.appendChild(option);

  }

}



function updatePlansUI(): void {

  const requestsEl = document.querySelector<HTMLElement>("#planRequests");

  const listEl = document.querySelector<HTMLElement>("#plansList");

  const statusEl = document.querySelector<HTMLElement>("#plansStatus");

  if (requestsEl) {

    requestsEl.innerHTML = "";

    const incoming = planRequests.filter((request) => request.to === memberId);

    for (const request of incoming) {

      const proposer = members.find((member) => member.id === request.from)?.displayName ?? request.from;

      const line = document.createElement("p");

      line.textContent = `${proposer} proposes ${request.slot}.`;

      const acceptButton = document.createElement("button");

      acceptButton.type = "button";

      acceptButton.textContent = "Accept";

      acceptButton.addEventListener("click", () => {

        send({ kind: "acceptPlan", memberId: request.from });

      });

      const declineButton = document.createElement("button");

      declineButton.type = "button";

      declineButton.textContent = "Decline";

      declineButton.addEventListener("click", () => {

        send({ kind: "declinePlan", memberId: request.from });

      });

      requestsEl.appendChild(line);

      requestsEl.appendChild(acceptButton);

      requestsEl.appendChild(declineButton);

    }

    const outgoing = planRequests.filter((request) => request.from === memberId);

    for (const request of outgoing) {

      const partner = members.find((member) => member.id === request.to)?.displayName ?? request.to;

      const line = document.createElement("p");

      line.textContent = `Pending with ${partner} (${request.slot}).`;

      requestsEl.appendChild(line);

    }

  }

  if (listEl) {

    listEl.innerHTML = "";

    for (const plan of plans) {

      const partner = members.find((member) => member.id === plan.with)?.displayName ?? plan.with;

      const item = document.createElement("li");

      item.textContent = `${partner}: ${plan.slot}`;

      const cancelButton = document.createElement("button");

      cancelButton.type = "button";

      cancelButton.textContent = "Cancel";

      cancelButton.addEventListener("click", () => {

        send({ kind: "cancelPlan", memberId: plan.with });

      });

      item.appendChild(cancelButton);

      listEl.appendChild(item);

    }

  }

  if (statusEl) {

    statusEl.textContent = plans.length === 0 && planRequests.length === 0

      ? "No plans yet."

      : "Plans update quietly.";

  }

}



function handlePresence(payload: any): void {

  if (payload.place) {

    switchPlace(String(payload.place), payload.revision ? String(payload.revision) : undefined);

  }

  members = Array.isArray(payload.members) ? payload.members : [];

  const me = members.find((item) => item.id === memberId);

  if (me?.position) {

    myPosition = me.position;

    localPreviewMember.position = me.position;

  }

  if (me) {

    hasJoined = true;

  }

  if (me?.seatId) {

    mySeat = me.seatId;

  }

  orbitPairs = Array.isArray(payload.orbitPairs) ? payload.orbitPairs : orbitPairs;

  lots = Array.isArray(payload.lots) ? payload.lots : [];
  npcs = Array.isArray(payload.npcs) ? payload.npcs : [];
  (window as any).__npcs = npcs;
  (window as any).__npcTiles = npcs.map((n: any) => ({ id: n.id, role: n.role, position: n.position }));

  plans = Array.isArray(payload.plans) ? payload.plans : plans;

  planRequests = Array.isArray(payload.planRequests) ? payload.planRequests : planRequests;

  updatePresent();

  updateHomesUI();

  updateOrbitTargets();

  updatePlanTargets();

  updatePlansUI();

  render();

}



function handleChat(payload: any): void {

  chatMessages.push({

    memberId: String(payload.memberId ?? ""),

    text: String(payload.text ?? ""),

    audience: String(payload.audience ?? "Table only")

  });

  updateChat();

}



function updateLocalRenderState(data: any, kind: string | null): void {

  if (!["join", "move", "walk", "stop", "reconnect"].includes(kind ?? "")) {

    return;

  }

  const pathStart = localPreviewMember.position ?? myPosition;

  if (data.position) {

    myPosition = data.position;

    localPreviewMember.position = data.position;

  }

  if (kind === "join" || kind === "reconnect") {

    hasJoined = true;

  }

  if (kind === "move" || kind === "walk") {

    const path = Array.isArray(data.path) ? data.path : [];

    localPreviewMember.path = path.length > 0 ? path : undefined;

    localPreviewMember.pathStart = path.length > 0 ? pathStart : undefined;

    localPreviewMember.pathStartedAt =

      typeof data.startedAt === "number" ? data.startedAt : undefined;

    localPreviewMember.stepMs = typeof data.stepMs === "number" ? data.stepMs : undefined;

    localPreviewMember.stepDurationsMs = Array.isArray(data.stepDurationsMs)

      ? data.stepDurationsMs

      : undefined;

  } else {

    localPreviewMember.path = undefined;

    localPreviewMember.pathStart = undefined;

    localPreviewMember.pathStartedAt = undefined;

    localPreviewMember.stepMs = undefined;

    localPreviewMember.stepDurationsMs = undefined;

  }

}



function applyResult(result: any): void {

  if (!result || typeof result !== "object") {

    return;

  }

  const pendingAction = pendingActions.shift();

  if (!pendingAction) {

    return;

  }

  const resultKind = pendingAction.kind;

  if (result.ok === false) {

    setRefusal(String(result.message ?? "Request refused."));

    if (pendingAction.movementDirection || pendingAction.movementBarrier) {

      movementPending = false;

      if (pendingAction.movementDirection) {

        heldMovementDirection = null;

        clearMovementTimer();

      } else {

        movementReadyAt = Date.now() + 40;

        scheduleHeldMovementStep();

      }

    }

    return;

  }

  clearRefusal();

  const data = result.data ?? {};

  updateLocalRenderState(data, resultKind);

  if (resultKind === "join") {

    if (data.place) {

      switchPlace(String(data.place), data.revision ? String(data.revision) : undefined);

    }

    if (data.position) {

      myPosition = data.position;

    }

    statusEl.textContent = "Connected";

    if (desiredSeat) {

      send({ kind: "claimSeat", seatId: desiredSeat });

      desiredSeat = null;

    }

  }

  if (resultKind === "move") {

    if (data.place) {

      switchPlace(String(data.place), data.revision ? String(data.revision) : undefined);

    }

    if (data.position) {

      myPosition = data.position;

    }

  }

  if (resultKind === "walk") {

    if (data.place) {

      switchPlace(String(data.place), data.revision ? String(data.revision) : undefined);

    }

    if (data.position) {

      myPosition = data.position;

    }

  }

  if (resultKind === "stop" && data.position) {

    myPosition = data.position;

  }

  if (resultKind === "claimSeat") {

    mySeat = data.seatId ?? mySeat;

    desiredSeat = null;

    updatePlanTargets();

  }

  if (resultKind === "releaseSeat") {

    mySeat = null;

    updatePlanTargets();

    updatePlansUI();

  }

  if (resultKind === "chooseCheers" && data.awarded === true) {

    statusEl.textContent = "Connected. Cheers stamp earned.";

  }

  if (resultKind === "reconnect" && data.position) {

    myPosition = data.position;

    if (data.seatId) {

      mySeat = data.seatId;

    }

  }

  if (pendingAction.movementDirection) {

    movementPending = false;

    const stepDuration = Array.isArray(data.stepDurationsMs)

      ? data.stepDurationsMs[0]

      : data.stepMs;

    movementReadyAt = (typeof data.startedAt === "number" ? data.startedAt : Date.now()) +

      (typeof stepDuration === "number" ? stepDuration : 0) + 40;

    scheduleHeldMovementStep();

  } else if (pendingAction.movementBarrier) {

    movementPending = false;

    movementReadyAt = (typeof data.nextMoveAt === "number" ? data.nextMoveAt : Date.now()) + 40;

    scheduleHeldMovementStep();

  } else if (resultKind === "walk" && Array.isArray(data.stepDurationsMs)) {

    movementReadyAt = (typeof data.startedAt === "number" ? data.startedAt : Date.now()) +

      data.stepDurationsMs.reduce((sum: number, duration: number) => sum + duration, 0) + 40;

    scheduleHeldMovementStep();

  } else if (resultKind === "join" || resultKind === "reconnect") {

    scheduleHeldMovementStep();

  }

  render();

}



document.querySelector("#planPropose")?.addEventListener("click", () => {

  const target = document.querySelector<HTMLSelectElement>("#planTarget")?.value;

  const slot = document.querySelector<HTMLSelectElement>("#planSlot")?.value ?? "morning";

  if (!target) {

    return;

  }

  send({ kind: "planMeeting", memberId: target, slot });

});



function connect(): void {


  pendingActions.length = 0;

  heldMovementDirection = null;

  movementPending = false;

  clearMovementTimer();

  reconnecting = false;

  reconnectEl.hidden = true;

  socket = new WebSocket(wsUrl());

  socket.addEventListener("open", () => {

    statusEl.textContent = "Joining...";

    send({ kind: "join", memberId });

  });

  socket.addEventListener("message", (event) => {


    let payload: any;

    try {

      payload = JSON.parse(String(event.data));

    } catch {

      return;

    }

    if (payload && payload.type === "presence") {

      handlePresence(payload);

      return;

    }

    if (payload && payload.type === "chat") {

      handleChat(payload);

      return;

    }

    applyResult(payload);

  });

  socket.addEventListener("close", (ev) => {


    statusEl.textContent = "Disconnected";

    reconnecting = true;

    reconnectEl.hidden = false;

    if (mySeat) {

      desiredSeat = mySeat;

    }

    if (reconnectTimer !== null) {

      window.clearTimeout(reconnectTimer);

    }

    reconnectTimer = window.setTimeout(() => {

      connect();

    }, 1000);

  });

  socket.addEventListener("error", () => {

    socket?.close();

  });

}



const pressedKeys = new Set<string>();



function directionFromKeys(): string | null {

  return directionFromKeyboard(pressedKeys, currentScene.projection === "isometric");

}



function updateKeyboardMovement(): void {

  setHeldMovementDirection(directionFromKeys());

}



function clearKeyboardIntent(): void {

  pressedKeys.clear();

  updateKeyboardMovement();

}



canvas.addEventListener("keydown", (event) => {

  if (event.code === "Space") {

    event.preventDefault();

    if (!event.repeat) {

      clearKeyboardIntent();

      stopHeldMovementImmediately();

    }

    return;

  }

  const key = event.key.toLowerCase();

  if (

    key === "arrowup" ||

    key === "arrowdown" ||

    key === "arrowleft" ||

    key === "arrowright" ||

    key === "w" ||

    key === "a" ||

    key === "s" ||

    key === "d"

  ) {

    event.preventDefault();

    if (!pressedKeys.has(key)) {

      pressedKeys.add(key);

      updateKeyboardMovement();

    }

  }

});



canvas.addEventListener("keyup", (event) => {

  const key = event.key.toLowerCase();

  if (pressedKeys.delete(key)) {

    updateKeyboardMovement();

  }

});

window.addEventListener("keyup", (event) => {

  const key = event.key.toLowerCase();

  if (pressedKeys.delete(key)) {

    updateKeyboardMovement();

  }

});

canvas.addEventListener("blur", clearKeyboardIntent);

window.addEventListener("blur", clearKeyboardIntent);

document.addEventListener("visibilitychange", () => {

  if (document.hidden) {

    clearKeyboardIntent();

  }

});



document.querySelector("#sit")?.addEventListener("click", () => {

  send({ kind: "claimSeat", seatId: seatSelect.value });

});

claimLotButton.addEventListener("click", () => {

  if (lotSelect.value) {

    send({ kind: "claimLot", lotId: lotSelect.value });

  }

});

document.querySelector("#stand")?.addEventListener("click", () => {

  send({ kind: "releaseSeat" });

});

document.querySelector("#order")?.addEventListener("click", () => {

  send({ kind: "orderDrink" });

});

document.querySelector("#cheers")?.addEventListener("click", () => {

  send({ kind: "chooseCheers" });

});

document.querySelector("#wave")?.addEventListener("click", () => {

  send({ kind: "wave" });

});

document.querySelector("#stop")?.addEventListener("click", () => {

  clearKeyboardIntent();

  stopHeldMovementImmediately();

});

document.querySelector("#chatSend")?.addEventListener("click", () => {

  const text = chatInput.value.trim();

  if (!text) {

    return;

  }

  send({ kind: "tableChat", text });

  chatInput.value = "";

});

document.querySelector("#orbitInvite")?.addEventListener("click", () => {

  send({ kind: "orbitInvite", memberId: orbitTarget.value });

});

document.querySelector("#orbitAccept")?.addEventListener("click", () => {

  send({ kind: "orbitAccept", memberId: orbitTarget.value });

});

document.querySelector("#orbitDecline")?.addEventListener("click", () => {

  send({ kind: "orbitDecline", memberId: orbitTarget.value });

});

document.querySelector("#orbitRemove")?.addEventListener("click", () => {

  send({ kind: "orbitRemove", memberId: orbitTarget.value });

});



const menuButton = document.querySelector<HTMLButtonElement>("#menuButton");

const closePanelButton = document.querySelector<HTMLButtonElement>("#closePanel");

const panel = document.querySelector<HTMLElement>("#panel");

const fullscreenButton = document.querySelector<HTMLButtonElement>("#fullscreenButton");

const joystick = document.querySelector<HTMLElement>("#joystick");

const joystickBase = joystick?.querySelector<HTMLElement>(".joystick-base") ?? null;

const joystickKnob = joystick?.querySelector<HTMLElement>(".joystick-knob") ?? null;



function openPanel(): void {

  if (!panel || !menuButton) {

    return;

  }

  panel.hidden = false;

  menuButton.setAttribute("aria-expanded", "true");

  closePanelButton?.focus({ preventScroll: true });

}



function closePanel(): void {

  if (!panel || !menuButton) {

    return;

  }

  panel.hidden = true;

  menuButton.setAttribute("aria-expanded", "false");

  canvas.focus({ preventScroll: true });

}



menuButton?.addEventListener("click", openPanel);

closePanelButton?.addEventListener("click", closePanel);

document.addEventListener("keydown", (event) => {

  if (event.key === "Escape") {

    closePanel();

  }

});



if (fullscreenButton) {

  const canFullscreen = Boolean(document.documentElement.requestFullscreen || (document.documentElement as any).webkitRequestFullscreen);

  if (!canFullscreen) {

    fullscreenButton.hidden = true;

  } else {

    fullscreenButton.addEventListener("click", async () => {

      try {

        if (document.fullscreenElement) {

          await document.exitFullscreen();

        } else if (document.documentElement.requestFullscreen) {

          await document.documentElement.requestFullscreen();

        } else if ((document.documentElement as any).webkitRequestFullscreen) {

          (document.documentElement as any).webkitRequestFullscreen();

        }

      } catch {

        // Full screen is optional. Ignore unsupported or blocked requests.

      }

    });

    const updateFullscreenLabel = (): void => {

      const active = Boolean(document.fullscreenElement);

      fullscreenButton.textContent = active ? "Exit full screen" : "Full screen";

      fullscreenButton.setAttribute("aria-pressed", String(active));

    };

    document.addEventListener("fullscreenchange", updateFullscreenLabel);

    updateFullscreenLabel();

  }

}



let joystickPointerId: number | null = null;

let joystickDirection: string | null = null;



function stopJoystick(): void {

  if (joystickKnob) {

    joystickKnob.style.transform = "translate(0px, 0px)";

  }

  if (joystickDirection !== null) {

    joystickDirection = null;

    setHeldMovementDirection(null);

  }

  joystickPointerId = null;

}



function updateJoystick(event: PointerEvent): void {

  if (!joystickBase || !joystickKnob) {

    return;

  }

  const rect = joystickBase.getBoundingClientRect();

  const centerX = rect.left + rect.width / 2;

  const centerY = rect.top + rect.height / 2;

  let dx = event.clientX - centerX;

  let dy = event.clientY - centerY;

  const radius = rect.width / 2 - joystickKnob.offsetWidth / 2;

  const distance = Math.hypot(dx, dy);

  if (distance > radius && distance > 0) {

    dx = (dx / distance) * radius;

    dy = (dy / distance) * radius;

  }

  joystickKnob.style.transform = `translate(${dx}px, ${dy}px)`;

  const nextDirection = currentScene.projection === "isometric"

    ? directionFromScreenVector(dx, dy, 8)

    : directionFromOrthographicVector(dx, dy, 8);

  if (nextDirection !== joystickDirection) {

    joystickDirection = nextDirection;

    setHeldMovementDirection(nextDirection);

  }

}



if (joystickBase) {

  joystickBase.addEventListener("pointerdown", (event) => {

    joystickPointerId = event.pointerId;

    joystickBase.setPointerCapture(event.pointerId);

    updateJoystick(event);

  });

  joystickBase.addEventListener("pointermove", (event) => {

    if (joystickPointerId === event.pointerId) {

      updateJoystick(event);

    }

  });

  const endPointer = (event: PointerEvent): void => {

    if (joystickPointerId === event.pointerId) {

      stopJoystick();

    }

  };

  joystickBase.addEventListener("pointerup", endPointer);

  joystickBase.addEventListener("pointercancel", endPointer);

}





async function start(): Promise<void> {

  app = new PIXI.Application();

  await app.init({

    canvas,

    width: townSquareMap.width * TILE,

    height: townSquareMap.height * TILE,

    background: 0xdfe7d6,

    antialias: false,

    resolution: window.devicePixelRatio || 1,

    autoDensity: true

  });



  worldLayer = new PIXI.Container();

  sceneLayer = new PIXI.Container();

  depthLayer = new PIXI.Container();

  depthLayer.sortableChildren = true;

  markerLayer = new PIXI.Container();

  destinationMarker = new PIXI.Graphics();

  destinationMarker.visible = false;

  markerLayer.addChild(destinationMarker);

  worldLayer.addChild(sceneLayer, depthLayer, markerLayer);

  app.stage.addChild(worldLayer);

  (window as any).worldLayer = worldLayer;

    await ensureTextures();

  createTraffic();

  updateSeats();



  canvas.addEventListener("click", (event) => {

    canvas.focus({ preventScroll: true });

    clearKeyboardIntent();

    const rect = canvas.getBoundingClientRect();

    const localPoint = {

      x: (event.clientX - rect.left - worldLayer.x) / worldLayer.scale.x,

      y: (event.clientY - rect.top - worldLayer.y) / worldLayer.scale.y

    };

    const tilePoint = currentScene.projection === "isometric"

      ? pickTile(localPoint, currentScene.height)

      : {

          x: Math.floor(localPoint.x / TILE),

          y: Math.floor(localPoint.y / TILE)

        };

    const tileX = tilePoint.x;

    const tileY = tilePoint.y;

    if (tileX < 0 || tileY < 0 || tileX >= currentMap.width || tileY >= currentMap.height) {

      return;

    }

    if (currentScene.tiles[tileY]?.[tileX] === "doorLocked") {

      setRefusal("Closed for now.");

      return;

    }

    const clickedKind = currentScene.tiles[tileY]?.[tileX] ?? "";

    const walkableSurface = new Set([

      "road", "roadMark", "crosswalk", "sidewalk", "grass", "grassAlt", "plaza"

    ]);

    destinationMarker.visible = false;

    if (!walkableSurface.has(clickedKind)) {

      destinationMarker.clear();

      destinationMarker.ellipse(0, 0, 9, 5);

      destinationMarker.stroke({ width: 2, color: 0xffe39a, alpha: 0.9 });

      destinationMarker.visible = true;

      const markerPosition = currentScene.projection === "isometric"

        ? projectWorldPoint({ x: tileX, y: tileY }, currentScene.height)

        : { x: tileX * TILE + TILE / 2, y: tileY * TILE + TILE / 2 };

      destinationMarker.position.set(markerPosition.x, markerPosition.y);

    }

    send({ kind: "walk", destination: { x: tileX, y: tileY }, mapRevision: currentRevision });

  });



  window.addEventListener("resize", () => layoutView());

  window.visualViewport?.addEventListener("resize", () => layoutView());

  document.addEventListener("fullscreenchange", () => layoutView());

  connect();

  updateLocationLabel();

  render();

  const animate = (now: number) => {

    updateTraffic(now);

    updateActorPositions();

    layoutView(now);

    window.requestAnimationFrame(animate);

  };

  window.requestAnimationFrame(animate);

}



start().catch((error) => {

  console.error(error);

});

