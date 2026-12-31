/// <reference types="vite/client" />
import {heartbeat as heartbeatAction,pilot} from "../../src/world/pilot.js";
import {yards} from "./isometric/depots.js";
import { poseCanvas } from "./isometric/spritePages.js";
import {islands,islandMap,outer,terminals,metroStops} from "../../src/world/city/archipelago.js";
import {TOWN_SQUARE_HEIGHT as projectionHeight} from "../../src/world/townSquareLayout.js";
import {metropolis} from "./isometric/metropolis.js";
import {islandRoutes} from "./isometric/islandRoutes.js";
import { survey } from "./isometric/survey.js";
import { citySounds } from "./isometric/citySounds.js";
import { viewCenter } from "./isometric/streaming.js";
import {districtCell} from "../../src/world/city/activity.js";
import {phoneApp} from "./isometric/phone.js";
import { buildings } from "./isometric/interiorControls.js";
import { inside, interiorMap, levelName } from "../../src/world/city/properties.js";
import { deckMap, deckAt } from "../../src/world/city/decks.js";
import { motoring } from "./isometric/motoring.js";
import { atmosphere } from "./isometric/atmosphere.js";
import "./style.css";
import "./hud.css";
import "./day.css";
import {dayBook} from "./lifeUI.js";
import * as PIXI from "pixi.js";
import "pixi.js/prepare";
import type { Direction, Point } from "../../src/protocol.js";
import { cafeMap, townSquareMap, maps } from "./map.js";
import { cafeScene, townSquareScene } from "./scene.js";
import { followCamera, positionAlongWalk } from "./motion.js";
import { HOUSE_BLUEPRINTS, LOT_SPECS } from "../../src/world/homes.js";
import { completedWalkSteps, totalWalkDurationMs } from "../../src/world/movement.js";
import { COAST_START, inZoo, inFair, DISTRICTS, districtIndex, MARKET, STATIONS, VISIT_TICKETS, TOWN_SQUARE_CAFE_DOOR, TOWN_SQUARE_SPAWN } from "../../src/world/townSquareLayout.js";
import { isWalkable, manhattan } from "../../src/world/map.js";
import { actors, foot, jobPose, type NpcView } from "./isometric/actors.js";
import { createCafe, seatLabel } from "./cafe.js";
import { railway, trainPoint, platformPoint } from "./isometric/railway.js";
import { concourse } from "./isometric/concourse.js";
import { stationFor } from "../../src/world/city/station.js";
import {restoreFrame} from "../../src/world/city/wire.js";
import type {CityFrame as StreetSnapshot} from "../../src/world/city/frame.js";
import { CityStream } from "./isometric/stream.js";
import {restoreRoster,type Presence} from "../../src/presenceWire.js";
import {presets} from "../../src/world/character.js";
import { nearStop } from "../../src/world/city/transit.js";
import { interactions } from "./isometric/interactions.js";
import { availableStall, stallAt } from "./isometric/visits.js";
import { loadCity } from "./isometric/atlas.js";
import { createTown } from "./isometric/renderer.js";
import {StreetLayer} from "./isometric/streetLayer.js";
import { drawLots, updateHouseGate } from "./isometric/lots.js";
import {journeyArt} from "./isometric/journeyView.js";
import { pickTile, projectWorldPoint } from "./isometric/projection.js";
import { directionFromKeyboard, directionFromOrthographicVector, directionFromScreenVector } from "./isometric/keyboard.js";
import { blueprintArt, paintPixelGrid } from "./pixelArt.js";

const TILE = 48;
const scenes = new Map([
  ["town-square", townSquareScene],
  ["cafe-corner", cafeScene]
]);
const canvas = document.querySelector<HTMLCanvasElement>("#world")!;
const surveying=survey(canvas,document.querySelector<HTMLButtonElement>("#recenter")!);
const soundscape=citySounds(document.querySelector<HTMLButtonElement>("#sound")!);
if (!canvas) {
  throw new Error("Missing canvas.");
}

const hosted = import.meta.env.PROD;
const account = hosted ? await (await import("./account.js")).authenticate() : undefined;
const memberId = hosted ? account!.id : (new URLSearchParams(location.search).get("member") ?? "ana");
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

identityEl.textContent = account?.handle ?? memberId.charAt(0).toUpperCase()+memberId.slice(1);
if(hosted) {
  document.getElementById("editCharacter")!.onclick=async()=>{
    const {editLook}=await import("./account.js");
    editLook(self().avatar,avatar=>send({kind:"setAvatar",avatar}));
  };
  chatInput.disabled=true;
  document.querySelector<HTMLButtonElement>("#chatSend")!.disabled=true;
  document.querySelector<HTMLElement>("#chatPaused")!.hidden=false;
}

interface MemberView {
  id: string;
  displayName: string;
  avatar?: string;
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
let lastSend=0;
let seq = 0;
let actionCounter = 0;
interface PendingAction {
  kind: string;
  movementDirection?: string;
  movementBarrier?: boolean;
}
const pendingActions: PendingAction[] = [];
let heldMovementDirection: Direction | null = null;
let movementReadyAt = 0;
let movementTimer: number | null = null;
let movementPending = false;
let strideInFlight=false;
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
let members: MemberView[] = [];
let npcs: NpcView[] = [];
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
let depthLayer: StreetLayer;

let town: ReturnType<typeof createTown>;
const cityStream=new CityStream();
let lamps:PIXI.Graphics;
let sky:ReturnType<typeof atmosphere>;
let rail:ReturnType<typeof railway>;
let railLayer:PIXI.Container;
const riderPins=new Map<string,PIXI.Text>();
let people: ReturnType<typeof actors>;
let travelling:ReturnType<typeof journeyArt>;
let islandScene:ReturnType<typeof metropolis>;
let passage:ReturnType<typeof islandRoutes>;
let explore: ReturnType<typeof interactions>;
let requestedStall: string|undefined;
let textures: Map<string, PIXI.Texture>;
let hallTime=0,hallArrival=0;
let camera:ReturnType<typeof followCamera>|undefined;
let lastFrame = 0;
let worldGround: PIXI.Container;
let propertyUI:ReturnType<typeof buildings>;
let driving:ReturnType<typeof motoring>;
let hall:ReturnType<typeof concourse>;
let cafeGround: PIXI.Container;
let coffee: PIXI.Sprite;
const exitCafe = document.querySelector<HTMLButtonElement>("#exitCafe")!;
exitCafe.addEventListener("click", () => walkTo(cafeMap.exits[0].from));
let destinationMarker: PIXI.Graphics;
let signature = "";
let lotSprites: PIXI.Container[] = [];
let bag: string[] = [];
const buy = document.querySelector<HTMLButtonElement>("#buy")!;
let phone:ReturnType<typeof phoneApp>;
let portrait:(look:string)=>void;
const notice = document.querySelector<HTMLElement>("#notice")!;
const isTown = () => currentPlace === townSquareMap.id;
const self = () => members.find(m => m.id === memberId) ?? localPreviewMember;
const here = () => positionAlongWalk(self(), Date.now(), false) ?? myPosition;
const journal=dayBook(memberId,send,()=>walkTo(TOWN_SQUARE_CAFE_DOOR),
  b=>propertyUI.visit({sprite:"apartment",tile:b.center}),here,toast,()=>canvas.focus({preventScroll:true}));
let noticeTimer: number;

function toast(message: string) {
  notice.textContent = message;
  notice.hidden = !message;
  clearTimeout(noticeTimer);
  noticeTimer = window.setTimeout(() => { notice.hidden = true; }, 3200);
}

function wsUrl(): string {
  if(hosted) return (location.protocol==="https:"?"wss://":"ws://")+location.host+"/ws";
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
  const kind = intention.kind==="stride" || intention.finishStep===true?"walk":String(intention.kind ?? "");
  pendingActions.push({ kind, ...metadata });
  if (kind==="walk" || kind==="move") buy.hidden=true;
  const actionId = newActionId();
  const resume=hosted && (kind==="join" || kind==="reconnect");
  socket.send(JSON.stringify({ seq, actionId, stream:resume?"delta-v2":undefined, roster:resume?1:undefined, intention:resume?{kind:"resume"}:intention }));
  lastSend=Date.now();
  return true;
}


function clearMovementTimer() {
  if (movementTimer !== null) clearTimeout(movementTimer);
  movementTimer = null;
}

function stopHeldMovementImmediately() {
  clearMovementTimer();
  heldMovementDirection = null;
  tap = null;
  const me = self();
  const done = completedWalkSteps(me.stepDurationsMs ?? [], Date.now() - (me.pathStartedAt ?? 0));
  const tile = me.path?.[done];
  if (tile) send({kind:"walk", destination:tile, mapRevision:currentRevision});
  else send({kind:"stop"}, {movementBarrier:true});
}

function setRefusal(message: string) {
  toast(message);
  refusalsEl.textContent = message;
}
function clearRefusal() {
  refusalsEl.textContent = "";
}

function open(p: Point) {
  const at = (other?: Point) => other && other.x === p.x && other.y === p.y;
  return isWalkable(currentMap,p) && !npcs.some(n => at(n.position)) &&
    !members.some(m => m.id !== memberId && at(m.position));
}

function nearby(target: Point, radius: number) {
  const options: Point[] = [];
  for (let i = -radius; i <= radius; i++) for (let j = -radius; j <= radius; j++) {
    const p = { x: target.x+i, y: target.y+j };
    if (manhattan(p, target) <= radius && open(p)) options.push(p);
  }
  const me = here();
  const cost = (p:Point) => manhattan(p,target)*5 + Math.hypot(p.x-me.x,p.y-me.y);
  return options.sort((a,b) => cost(a)-cost(b))[0];
}

function walkTo(target: Point) {
  if(driving?.seated || passage?.waiting.has(memberId)) return;
  driving?.cancel();
  hall?.cancel();
  if (explore.booked) return toast("Finish this trip or cancel your pickup first.");
  explore.cancel();
  requestedStall = isTown() ? stallAt(target)?.id : undefined;
  clearKeyboardIntent();
  canvas.focus({ preventScroll:true });
  if (!hasJoined) return toast("Still joining. Try again in a moment.");
  const kind = (outer(currentPlace) || inside(currentPlace) || deckAt(currentPlace))?'parking':currentScene.tiles[target.y]?.[target.x];
  if (!kind) return toast("That is beyond the waterfront. Pick a spot on land.");
  if (isTown() && kind === "building" && target.x >= 31 && target.x <= 33 && target.y >= 31 && target.y <= 33) {
    target = TOWN_SQUARE_CAFE_DOOR;
  }
  const destination = nearby(target, MARKET.some(s => s.id === kind) ? 1 : 3);
  if (!destination) return setRefusal("No open route there. Try the nearest path.");
  send({kind:"walk", destination, mapRevision:currentRevision});
}

let tap: Direction | null = null;
function scheduleHeldMovementStep() {
  clearMovementTimer();
  if (driving?.seated || explore?.booked || (!tap && !heldMovementDirection) || movementPending || !hasJoined) return;
  movementTimer = window.setTimeout(() => {
    const dir = tap ?? heldMovementDirection;
    tap = null;
    if (!dir) return;
    const single=!heldMovementDirection;
    movementPending=send({kind:"stride",direction:dir,single,mapRevision:currentRevision},{movementDirection:dir});
    strideInFlight=movementPending && !single;
  }, Math.max(0, movementReadyAt - Date.now()));
}

let chordTimer: number | undefined;
function setHeldMovementDirection(direction: Direction | null) {
  if(direction!==heldMovementDirection) movementReadyAt=0;
  heldMovementDirection = direction;
  if(!direction && strideInFlight) {
    // Ordered behind the initial stride even if its reply is still in flight.
    strideInFlight=false;
    send({kind:"stop",finishStep:true});
  }
  if (direction) {
    explore?.cancel();
    hall?.cancel();
    driving?.cancel();
    tap = direction;
    clearTimeout(chordTimer);
    chordTimer = window.setTimeout(scheduleHeldMovementStep, 32);
  } else if (!tap) clearMovementTimer();
}

function formatRemaining(ms: number): string {
  const left = Math.max(0, ms);
  if (left >= 60_000) {
    return `${Math.ceil(left / 60_000)} min`;
  }
  return `${Math.ceil(left / 1000)} s`;
}


function updateLocationLabel(mode?:string,trip?:import("../../src/world/city/voyage.js").View) {
  const p = trip??here();
  const place=trip?.place??currentPlace;
  const station=STATIONS.find(s=>nearStop(p,s));
  const room=inside(currentPlace);
  const submerged=trip?.distance!=null && !trip.onRoad;
  const label = submerged?"Glass passage":outer(place)?islands.find(i=>i.id===place)!.name:
    trip?"Liwasan":room?room.unit?"Room "+room.unit:levelName(room.floor):deckAt(currentPlace)?"Underground · B1":mode==="car"?"My car":!isTown() ? stationFor(currentPlace)?.name ?? "Kape" : mode ? (mode==="train"?"Skyline rail":mode==="taxi"?"Taxi":"City bus") :
    station ? station.name : p.y>=COAST_START?"Pearl Beach":inFair(p)?"Orchard Fair":inZoo(p)?"Canopy Zoo":districtIndex(p)>0 ? DISTRICTS[districtIndex(p)] : p.y < 14 ? "North Quarter" : p.y < 28 ? "Station Row" :
    p.y > 60 ? "South Quay" : p.y > 43 ? "Garden Walk" : p.x < 24 ? "West Gardens" :
    p.x >= 54 ? "Blossom Island" : p.x > 44 ? "Civic Square" : p.x<=30 ? "Market Street" : "Liwasan Park";
  if (locationNameEl.textContent !== label) locationNameEl.textContent = label;
}

function render() {
  worldGround.visible = isTown();
  cafeGround.visible = currentPlace===cafeMap.id;
  document.getElementById("events")!.hidden=!isTown();
  exitCafe.hidden = currentPlace!==cafeMap.id;
  const seat = cafeMap.seats.get(mySeat ?? "");
  coffee.visible = Boolean(seat && self().drink?.status === "delivered");
  if (seat) {
    const center = foot(seat.position,false);
    coffee.position.set(center.x + (seat.position.x % 5 === 1 ? 41 : -41),
      center.y + (seat.position.y === 1 ? 28 : -52));
  }
  for (const obj of lotSprites) obj.visible = isTown();
  const lotKey = JSON.stringify(lots.map(l => [l.owner,l.house?.stage,l.house?.state,l.house?.styleId]));
  if (isTown() && signature !== lotKey) {
    signature = lotKey;
    for (const lot of lotSprites) lot.destroy({children:true});
    lotSprites = drawLots(townSquareScene,textures,lots);
    for (const lot of lotSprites) depthLayer.addChild(lot);
  }
}

function drawRoute(me:MemberView, completed:number) {
  destinationMarker.clear();
  if (me.path?.length) {
    for (const tile of me.path.slice(completed)) {
      const point = foot(tile,isTown());
      destinationMarker.ellipse(point.x,point.y,6,3).fill(0x17695e);
    }
    const end = foot(me.path[me.path.length-1],isTown());
    destinationMarker.ellipse(end.x,end.y,23,12).stroke({width:8,color:0xfff5ce}).stroke({width:4,color:0x147969});
  }
}

let lastRoute = "";
let surveyCell="",nextSurvey=0;
let returnShore:Point|undefined;
const avatarRole=(m:MemberView)=>m.avatar?(presets.get(m.avatar)??m.avatar):(m.id==="ben"?"blue":"red");
function walkStep(m:MemberView,stamp:number) {
  const done=completedWalkSteps(m.stepDurationsMs??[],stamp-(m.pathStartedAt??0));
  const next=m.path?.[done],from=done?m.path?.[done-1]:m.pathStart;
  return {done,next,dx:next&&from?next.x-from.x:0,dy:next&&from?next.y-from.y:0};
}
function drawFrame(now:number) {
  const stamp = Date.now();
  const me = self();
  const sample=cityStream.sample(stamp,camera,app.screen.width,app.screen.height);
  const crossing=passage.render(sample?.clock??0,sample?.journey);
  const scenePlace=crossing?.place??currentPlace;
  const townView=scenePlace===townSquareMap.id,isle=outer(scenePlace);
  worldGround.visible=townView;
  const outside=townView || isle;
  const position = here();
  const moving = pendingActions.some(a=>a.kind==="walk" || a.kind==="move") ||
    completedWalkSteps(me.stepDurationsMs ?? [],stamp-(me.pathStartedAt ?? 0)) < (me.path?.length??0);
  hall.update(position,moving || hallTime<hallArrival);
  driving.update(position,moving,sample?.vehicles,sample?.clock);
  const frame=townView?sample:undefined;
  phone.update(position,frame,townView);
  const watching=explore.update(position,moving,townView,frame,isle);
  const riders=[...(frame?.riders.filter(r=>r.vehicle && !r.npc)??[]),
    ...(frame?.drivers??[]).filter(d=>frame!.cars[d.index]?.[2]!=="depot").map(d=>({id:d.id,vehicle:"owned/"+d.id,mode:"car"}))];
  const pointFor=(id:string)=>{
    if (!frame) return;
    if (id.startsWith("train")) return trainPoint(frame.clock,id);
    const car=people.vehicle(id,frame);
    return car && foot(car,true);
  };
  const mine=riders.find(r=>r.id===memberId);
  const waiting=frame?.riders.find(r=>!r.npc && r.id===memberId && r.platformSlot!==undefined);
  const deckPoint=waiting && platformPoint(waiting,frame!.clock);
  const aboard=mine?.vehicle && pointFor(mine.vehicle);
  const {width,height}=app.screen;
  const workWidth=currentPlace===cafeMap.id && width>=1000 && journal.beside()?460:0;
  const riding=crossing && projectWorldPoint(crossing,projectionHeight,crossing.distance==null?crossing.z:crossing.z*.72);
  const free=!riding && surveying.focus(camera,outside?{
    x:currentMap.width,y:currentMap.height,
    ...(townView?{minX:-8,minY:-70,x:currentMap.width+8}: {})
  }:undefined);
  camera = followCamera(camera,(inside(currentPlace) || deckAt(currentPlace))?{x:360,y:264,anchor:.41,scale:Math.min(1.56,width/750,height/780)}:{
    ...(riding || free || aboard || deckPoint || (outside ? foot(watching ?? position,true) : {x:240,y:175})),
    anchor:riding?.54:stationFor(currentPlace) ? .435 : aboard || deckPoint ? .52 : watching ? .43 : outside ? .64 : .5,
    scale:outside ? explore.zoom*Math.max(.39,Math.min(.65,width/3200,height/1940))/(1+Math.max(0,(crossing?.z??0)-240)/680)
      : Math.min(1.7,(width-workWidth)/(workWidth?548:525),height/(stationFor(currentPlace)?710:workWidth?570:546))
  },now-lastFrame,reducedMotion);
  if(riding) {camera.x=riding.x;camera.y=riding.y;}
  if(free) {camera.x=free.x;camera.y=free.y;}
  const {scale}=camera;
  worldLayer.scale.set(scale);
  worldLayer.position.set((width-workWidth)/2-camera.x*scale, height*camera.anchor-camera.y*scale);
  const elapsedFrame=Math.max(0,now-lastFrame);
  lastFrame = now;
  const climate=sky(isle?sample?.clock:frame?.clock,width,height,sample?.date,sample?.surface);
  lamps.visible=townView && !!climate?.night;
  lamps.position.copyFrom(worldLayer.position);
  lamps.scale.copyFrom(worldLayer.scale);
  railLayer.visible=!!frame;
  const center=viewCenter(camera,height/scale);
  // Panning is local. Only notify the host of a change of distant district.
  if(hasJoined && (free || surveyCell) && now>=nextSurvey) {
    const point=free?pickTile(center,projectionHeight):null;
    if(point) {
      point.x=Math.max(0,Math.min(currentMap.width-1,point.x));
      point.y=Math.max(0,Math.min(currentMap.height-1,point.y));
    }
    const key=point?currentPlace+"/"+districtCell(currentPlace,point):"";
    if(key!==surveyCell && (!outside || currentPlace!==scenePlace ||
       send({kind:"survey",place:currentPlace,point}))) {
      surveyCell=key;
      nextSurvey=now+600;
    }
  }
  if (frame) rail.update(frame.clock,center,width/(2*scale),height/(2*scale),!mine && !frame.riders.some(r=>r.id===memberId),climate?.night,camera);
  if(isle && returnShore) town.prepare(returnShore,width/(2*scale),height/(2*scale),climate?.wet??0,climate?.cover??0);
  if (townView) town.update(center,width/(2*scale),height/(2*scale),reducedMotion?0:frame?.clock??0,!!watching || !!aboard,
    riding || aboard || deckPoint || foot(watching ?? position,true),climate,frame);
  for (const [id,pin] of riderPins) if(!riders.some(r=>r.id===id && r.vehicle && pointFor(r.vehicle))) pin.visible=false;
  const visible = scenePlace!==currentPlace?[]:members.length ? members : [me];
  const players = visible.map(m => cafeMap.seats.get(m.seatId ?? "")?.position ??
    positionAlongWalk(m,stamp,false) ?? myPosition);
  depthLayer.visible=!isle;
  islandScene(scenePlace,sample?.clock??0,center,width/(2*scale),height/(2*scale),
    !isle?[]:visible.flatMap((m,i)=>passage.waiting.has(m.id)?[]:[{...players[i],id:m.id,name:m.id===memberId?"You":m.displayName,
      role:avatarRole(m),...walkStep(m,stamp)}]),sample?.actors??[],climate?.tint??0xffffff,climate?.lights??0,depthLayer,sample?.motors,climate?.wet,climate?.cover);
  travelling(crossing,sample?.clock??0,memberId,avatarRole(me),climate?.tint??0xffffff,climate?.lights??0,isle?islandScene.depth:depthLayer,reducedMotion);
  if(isle) {
    destinationMarker.visible=false;
    people.finish();
    soundscape(sample,center,people.fleet,climate?.weather==="Rain",sample?.clock,crossing);
    updateLocationLabel(undefined,crossing);
    buy.hidden=true;
    return;
  }
  if(townView) for(const lot of lotSprites) updateHouseGate(lot,id=>players[visible.findIndex(m=>m.id===id)],elapsedFrame,climate?.lights,climate?.tint);
  people.traffic(frame,center,width/scale,height/scale,climate);
  soundscape(frame,center,people.fleet,climate?.weather==="Rain",undefined,crossing);
  if (!townView) for(const pose of sample?.actors??[]) people.draw(pose,false);
  if(currentPlace===cafeMap.id) {
    const guest=journal.customer(reducedMotion);
    if(guest) people.draw(guest,false);
    const leaving=journal.customer(reducedMotion,true);
    if(leaving) people.draw(leaving,false);
  }
  for(const npc of npcs) {
    if(townView) {
      const p=foot(npc.position,true);
      if(Math.abs(p.x-camera.x)>width/(2*scale)+120 || Math.abs(p.y-camera.y)>height*.67/scale+130) continue;
    }
    people.draw(jobPose(npc,stamp,reducedMotion),townView);
  }
  for (const [i,m] of visible.entries()) {
    if(passage.waiting.has(m.id) || driving.aboard(m.id) || (townView && m.id===memberId && driving.seated && !mine)) {
      if(m.id===memberId) destinationMarker.visible=false;
      continue;
    }
    const p = players[i];
    const ride=riders.find(r=>r.id===m.id);
    const vehicle=ride?.vehicle && pointFor(ride.vehicle);
    if (vehicle) {
      if (m.id===memberId) destinationMarker.visible=false;
      let pin=riderPins.get(m.id);
      if (!pin) {
        pin=worldLayer.addChild(new PIXI.Text({text:m.id===memberId?"You":m.displayName,
          style:{fontFamily:"system-ui",fontWeight:"bold",fontSize:27,fill:0xffedbd,stroke:{color:0x193e3f,width:8}}}));
        pin.anchor.set(.5);
        riderPins.set(m.id,pin);
      }
      pin.visible=true;
      const seat=riders.filter(r=>r.vehicle===ride.vehicle).findIndex(r=>r.id===m.id);
      pin.position.set(vehicle.x,vehicle.y-(ride.vehicle?.startsWith("train")?120:172)-seat*39);
      continue;
    }
    const {done,next,dx,dy}=walkStep(m,stamp);
    const sprite=avatarRole(m);
    if(m.id===memberId) portrait(sprite);
    const work=currentPlace===cafeMap.id && !next?journal.workPose(m.id):undefined;
    people.draw({ ...p, id:"member/"+m.id, sprite, action:next?"walk":work || (m.id===memberId && explore.resting?"rest":"idle"),
      phase:now/1000, facing:work?0:townView?dx-dy:dx,dy:work?1:townView?dx+dy:dy },townView,m.id===memberId ? "You" : m.displayName,m.id===memberId);
    if (m.id === memberId) {
      destinationMarker.visible = !!next;
      const route = m.pathStartedAt + "/" + done + "/" + m.position?.x + "/" + m.position?.y;
      if (route !== lastRoute) {
        drawRoute(me,done);
        lastRoute = route;
      }
    }
  }
  people.finish();
  depthLayer.arrange();
  updateLocationLabel(mine?.mode,crossing);
  const stall = townView && !explore.booked && !watching && availableStall(position,moving,requestedStall);
  buy.hidden = !stall;
  if (stall && buy.dataset.id !== stall.id) {
    buy.dataset.id = stall.id;
    buy.textContent = "Buy " + stall.item + " · 1 ticket";
  }
}

function layoutView() {
  app.renderer.resize(window.innerWidth,window.innerHeight);
  camera = undefined;
}

function updatePresent(): void {
  presentEl.innerHTML = "";
  for (const member of members) {
    const item = document.createElement("li");
    const seat = member.seatId ? ` seated at ${seatLabel(member.seatId)}` : "";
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
    option.textContent = "Seat "+seatLabel(seat.id);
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

function switchPlace(place: string, revision?: string): void {
  if (place && place !== currentPlace) {
    explore.cancel();
    cityStream.clear();
    notice.hidden = true;
    surveying.reset();
    hallTime=hallArrival=0;
    currentPlace = place;
    const garage=deckAt(place);
    const room=inside(place);
    currentMap = outer(place)?islandMap(place):room?interiorMap(room):garage?deckMap(garage):maps.get(place) ?? cafeMap;
    currentScene = outer(place)?townSquareScene:scenes.get(place) ?? cafeScene;
    camera = undefined;
    clearKeyboardIntent();
    movementReadyAt = 0;

  }
  if (revision) {
    currentRevision = revision;
  }
  if(!passage?.waiting.has(memberId)) updateLocationLabel();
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

let lastUI = "";
function handlePresence(payload: any): void {
  if (payload.place) {
    switchPlace(String(payload.place), payload.revision ? String(payload.revision) : undefined);
  }
  driving.sync(currentPlace,payload.parking,payload.railClock);
  phone.sync(payload.residence);
  passage.sync(payload.passport,payload.travelling);
  const trip=payload.passport?.trip;
  const to=trip?.to;
  returnShore=to===townSquareMap.id && !trip.arrived ? trip.approach??trip.target:undefined;
  if(to) islandScene.prepare(to,scene=>{void app.renderer.prepare?.upload(scene);});
  propertyUI.sync(currentPlace,payload.residence,payload.railClock,payload.life?.layout);
  hall.sync(currentPlace,payload.railBalance??0,payload.railClock??0);
  members = Array.isArray(payload.members) ? payload.members : [];
  const me = members.find((item) => item.id === memberId);
  if (me?.position) {
    myPosition = me.position;
    localPreviewMember.position = me.position;
  }
  if (me) {
    hasJoined = true;
  }
  mySeat = me?.seatId ?? null;
  if(journal.sync(payload)==="arrive") {
    const partner=members.find(m=>m.id!==memberId && payload.counter.staff.includes(m.id));
    const other=partner?.path?.at(-1)??partner?.position;
    const leftFree=other?.y===6?other.x!==4:payload.counter.staff[0]===memberId;
    const station={x:leftFree?4:6,y:6};
    walkTo(station);
  }
  orbitPairs = Array.isArray(payload.orbitPairs) ? payload.orbitPairs : orbitPairs;
  lots = Array.isArray(payload.lots) ? payload.lots : [];
  npcs = Array.isArray(payload.npcs) ? payload.npcs : [];
  bag = payload.bag ?? [];
  const inventory = document.getElementById("inventory")!;
  const summary = (VISIT_TICKETS - bag.length) + " park tickets" + (bag.length ? " · " + bag.join(", ") : "");
  if (inventory.textContent !== summary) inventory.textContent = summary;
  buy.disabled = bag.length >= VISIT_TICKETS;
  plans = Array.isArray(payload.plans) ? payload.plans : plans;
  planRequests = Array.isArray(payload.planRequests) ? payload.planRequests : planRequests;
  // Paths and sub-tile motion feed the canvas. They do not change the
  // menu, and rebuilding selects while a player uses them loses focus.
  const roster=members.map(m=>[m.id,m.displayName,m.seatId,m.drink?.status,m.awards]);
  const changed = JSON.stringify([roster, lots.map(l=>[l.owner,l.house?.stage,l.house?.styleId,l.house?.state]),orbitPairs,plans,planRequests,currentPlace]);
  if (changed !== lastUI) {
    lastUI = changed;
    updatePresent();
    updateHomesUI();
    updateOrbitTargets();
    updatePlanTargets();
    updatePlansUI();
    render();
  }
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
  const pathStart = data.pathStart ?? localPreviewMember.position ?? myPosition;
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
  // The action reply can precede presence by a frame. Applying only the reserved
  // endpoint would enable buying there while the previous route is still drawn.
  const member=members.find(m=>m.id===memberId);
  if (member) {
    const {position,path,pathStart,pathStartedAt,stepMs,stepDurationsMs}=localPreviewMember;
    Object.assign(member,{position,path,pathStart,pathStartedAt,stepMs,stepDurationsMs});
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
  if(hosted && resultKind==="setAvatar") document.getElementById("accountNotice")!.textContent=
    result.ok?"Character saved.":"Your character was not saved. Reconnect and try again.";
  if (result.ok === false) {
    if (resultKind==="ride" || resultKind==="walk" || resultKind==="hail") explore.failed();
    if(resultKind==="hail" || resultKind==="cancelRide") phone.fail(String(result.message));
    if(resultKind==="motor" || resultKind==="walk") driving.cancel();
    if(["shift","purchase","furnish"].includes(resultKind)) journal.info(result.message??"Check the ticket and retry.");
    else setRefusal(String(result.message ?? "Request refused."));
    if (pendingAction.movementDirection || pendingAction.movementBarrier) {
      movementPending = false;
      if (pendingAction.movementDirection) {
        strideInFlight=false;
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
  if (resultKind === "buy") toast(data.item + " in your bag. " + data.tickets + " tickets left.");
  if (resultKind === "walk") {
    movementReadyAt=0;
    // Arrival is reserved when walking starts. Wait for the hall clock
    // to pass the final step before requesting a fare or card load.
    if(stationFor(currentPlace)) hallArrival=(data.startedAt??0)+totalWalkDurationMs(data.stepDurationsMs??[]);
  }
  if (resultKind === "join" || resultKind === "reconnect") {
    if (data.place) {
      switchPlace(String(data.place), data.revision ? String(data.revision) : undefined);
    }
    if (data.position) {
      myPosition = data.position;
    }
    retries=0;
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
    if(data.blocked) {
      heldMovementDirection=null;
      strideInFlight=false;
      toast("Path blocked. Turn or use a marked crossing.");
    }
    const durations:number[]=data.stepDurationsMs??[];
    // Renew inside the last tile so the reply can arrive before it ends.
    const early=durations.length>1?Math.min(220,(durations.at(-1)??0)/2):0;
    movementReadyAt=tap || !heldMovementDirection?0:data.startedAt+totalWalkDurationMs(durations)-early;
    scheduleHeldMovementStep();
  } else if (pendingAction.movementBarrier) {
    movementPending = false;
    movementReadyAt = data.nextMoveAt ?? Date.now();
    scheduleHeldMovementStep();
  } else if (resultKind === "join" || resultKind === "reconnect") {
    movementReadyAt = 0;
    scheduleHeldMovementStep();
  }
}

document.querySelector("#planPropose")?.addEventListener("click", () => {
  const target = document.querySelector<HTMLSelectElement>("#planTarget")?.value;
  const slot = document.querySelector<HTMLSelectElement>("#planSlot")?.value ?? "morning";
  if (!target) {
    return;
  }
  send({ kind: "planMeeting", memberId: target, slot });
});

let retries=0;
function connect(): void {

  pendingActions.length = 0;
  strideInFlight=false;
  surveyCell="";
  tap=null;
  pressedKeys.clear();
  heldMovementDirection = null;
  movementPending = false;
  clearMovementTimer();
  reconnectEl.hidden = true;
  socket = new WebSocket(wsUrl());
  const connection=socket;
  let previous:StreetSnapshot|undefined;
  let roster:Presence|undefined;
  let lastReply=Date.now();
  // Half-open connections must not keep simulating an empty city.
  const heartbeat=hosted?window.setInterval(()=>{
    if(connection.readyState!==WebSocket.OPEN) return;
    const now=Date.now();
    const action=heartbeatAction(now,lastReply,lastSend);
    if(action==="close") connection.close();
    if(action==="ping") {
      connection.send("ping");
      lastSend=now;
    }
  },pilot.sessionCheckMs):undefined;
  socket.addEventListener("open", () => {
    statusEl.textContent = "Joining...";
    send({ kind: hasJoined ? "reconnect" : "join", memberId });
  });
  socket.addEventListener("message", (event) => {
    lastReply=Date.now();
    if(event.data==="pong") return;

    let payload: any;
    try {
      payload = JSON.parse(String(event.data));
    } catch {
      return;
    }
    if (payload?.type==="hall") {
      if(payload.place===currentPlace) hallTime=payload.serverNow;
      if (payload.journey || payload.place===currentPlace) cityStream.receive({...payload,type:"city",cars:[],riders:[],calls:[],waves:[]});
      return;
    }
    if(payload?.type==="city-delta") {
      payload=restoreFrame(payload,previous);
      if(!payload) return connection.close();
    }
    if (payload?.type==="city") {
      previous=payload;
      if(payload.place===currentPlace) hallTime=payload.serverNow;
      if (payload.journey || (payload.place??"town-square")===currentPlace) cityStream.receive(payload);
      return;
    }
    if(payload?.type==="roster") {
      payload=restoreRoster(payload,roster);
      if(!payload) return connection.close();
    }
    if (payload && payload.type === "presence") {
      roster=payload;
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
    window.clearInterval(heartbeat);

    cityStream.clear();
    explore.failed();
    phone.fail("Connection lost. Check your trip after reconnecting.");
    statusEl.textContent = "Disconnected";
    if(hosted && (ev.code===4001 || ev.code===4009)) {
      hasJoined=false;
      if(ev.code===4001) location.reload();
      else toast("Your game is open in another tab. Reload here to take over.");
      return;
    }
    toast("Connection lost. Rejoining the town…");
    reconnectEl.hidden = false;
    if (mySeat) {
      desiredSeat = mySeat;
    }
    if (reconnectTimer !== null) {
      window.clearTimeout(reconnectTimer);
    }
    const delay=hosted?Math.min(30000,1000*2**Math.min(5,retries++))*(0.8+Math.random()*0.4):1000;
    reconnectTimer = window.setTimeout(async () => {
      if(hosted) {
        const s=await fetch("/api/session",{cache:"no-store"}).then(r=>r.json()).catch(()=>undefined);
        if(s?.paused) {
          statusEl.textContent=s.message;
          toast(s.message);
          return;
        }
        if(s!==undefined && s?.id!==memberId) return location.reload();
      }
      connect();
    }, delay);
  });
  socket.addEventListener("error", () => {
    socket?.close();
  });
}

const pressedKeys = new Set<string>();

function directionFromKeys(): Direction | null {
  return directionFromKeyboard(pressedKeys, currentScene.projection === "isometric");
}

function updateKeyboardMovement(): void {
  setHeldMovementDirection(directionFromKeys());
}

function clearKeyboardIntent(): void {
  pressedKeys.clear();
  clearTimeout(chordTimer);
  tap = null;
  setHeldMovementDirection(null);
}

window.addEventListener("keydown", (event) => {
  if(passage?.waiting.has(memberId)) return;
  if (event.altKey || event.metaKey || event.ctrlKey || (event.target !== canvas && event.target !== document.body)) return;
  if(!event.repeat && event.key.toLowerCase()==="j") {
    event.preventDefault();journal.open("Jobs");return;
  }
  if(outer(currentPlace) && !event.repeat && ["m","p","e"].includes(event.key.toLowerCase())) {
    event.preventDefault();
    const at=here(),{air,port}=terminals(currentPlace);
    passage.open(event.key.toLowerCase()!=="e"?"bus":manhattan(at,air)<=3?"flight":
      manhattan(at,port)<=3?"ferry":metroStops.some(p=>manhattan(p,at)<=3)?"metro":"bus");
    return;
  }
  if(isTown() && !event.repeat && ["m","p"].includes(event.key.toLowerCase())) {
    event.preventDefault();phone.open(event.key.toLowerCase()==="m"?"city":undefined);return;
  }
  if(event.key.toLowerCase()==="e" && !event.repeat && !driving?.seated && !explore?.booked && propertyUI?.interact()) {
    event.preventDefault();return;
  }
  if ((isTown() || deckAt(currentPlace)) && driving?.key(event.key.toLowerCase(),event.repeat)) {event.preventDefault();return;}
  if (event.key.toLowerCase() === "e" && !event.repeat && explore) {
    event.preventDefault();
    if (stationFor(currentPlace)) return hall.interact(here());
    if (explore.interact()) return;
    if (!buy.hidden) buy.click();
    else if (isTown()) explore.nearby(here());
    else openPanel();
    return;
  }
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
  document.querySelectorAll<HTMLElement>("[data-cafe]").forEach(e=>e.hidden=currentPlace!==cafeMap.id);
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
    if(document.querySelector("dialog[open]")) return;
    explore?.cancel();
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
let joystickDirection: Direction | null = null;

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


buy.addEventListener("click", () => {
  send({kind:"buy",stallId:buy.dataset.id});
  canvas.focus({preventScroll:true});
});

async function start() {
  app = new PIXI.Application();
  // Fetch the character painter while Pixi initializes its rendering backend.
  const characters=import("./isometric/dolls.js").then(art=>art.loadDolls());
  await app.init({
    canvas, width:innerWidth, height:innerHeight, background:0x237e99, powerPreference:"high-performance",
    antialias:false, resolution:Math.min(devicePixelRatio || 1, 1.75), autoDensity:true
  });
  app.ticker.maxFPS = reducedMotion ? 30 : 0;
  const [city,dolls] = await Promise.all([loadCity(),characters]);
  textures = city;
  worldLayer = app.stage.addChild(new PIXI.Container());
  // The camera moves continuously. Send its matrix once to the GPU
  // instead of walking even the invisible subtrees of every parked block.
  worldLayer.enableRenderGroup();
  sceneLayer = worldLayer.addChild(new PIXI.Container());
  worldGround = sceneLayer.addChild(new PIXI.Container());
  cafeGround = sceneLayer.addChild(createCafe(textures));
  coffee = cafeGround.addChild(new PIXI.Sprite(textures.get("coffee")));
  coffee.anchor.set(.5);
  coffee.setSize(27,23);
  hall=concourse(textures,dolls,walkTo,send,toast);
  sceneLayer.addChild(hall.root);
  hall.sync(currentPlace,0,0);
  driving=motoring(memberId,canvas,walkTo,send,here,()=>explore.cancel(),toast,()=>propertyUI.elevator());
  propertyUI=buildings(canvas,here,walkTo,driving.approach,send,()=>{explore.cancel();driving.cancel();},toast,dolls);
  sceneLayer.addChild(propertyUI.root);
  sceneLayer.addChild(driving.root);
  destinationMarker = sceneLayer.addChild(new PIXI.Graphics());
  islandScene=metropolis(worldLayer,textures,dolls);
  passage=islandRoutes(send,walkTo,()=>currentPlace,here,toast,(point,name)=>phone.transfer(point,name));
  depthLayer = worldLayer.addChild(new StreetLayer());
  depthLayer.enableRenderGroup();
  depthLayer.sortableChildren = true;
  lamps=app.stage.addChild(new PIXI.Graphics());
  town = createTown(worldGround,depthLayer,textures,lamps);
  railLayer=worldLayer.addChild(new PIXI.Container());
  railLayer.enableRenderGroup();
  rail=railway(railLayer);
  travelling=journeyArt(worldLayer,textures,dolls);
  sky=atmosphere(app.stage,worldGround,reducedMotion);
  people = actors(depthLayer,textures,reducedMotion,dolls,rail.platform,rail.farPlatform);
  explore = interactions(town, people, canvas, walkTo, toast, avatar=>send({kind:"setAvatar",avatar}),memberId,hall.choose,send,propertyUI.visit,mode=>phone.open(mode));
  const panelIcon=document.querySelector<HTMLCanvasElement>("#portrait")!.getContext("2d")!;
  panelIcon.imageSmoothingEnabled=false;
  let look="";
  portrait=sprite=>{
    if(look===sprite) return;
    look=sprite;
    const t=dolls("member/"+memberId,sprite,0,0);
    panelIcon.clearRect(0,0,36,36);
    panelIcon.drawImage(poseCanvas(t),8,1,24,24,0,0,36,36);
  };
  phone=phoneApp(memberId,canvas,(mode,target)=>{
    if(driving.seated) return false;
    driving.cancel();clearKeyboardIntent();
    return explore.hail(mode,target);
  },()=>send({kind:"cancelRide"}),explore.rail,people.vehicle);
  document.getElementById("events")!.onclick=()=>{closePanel();explore.nextCall();};
  updateSeats();
  render();
  canvas.addEventListener("click", event => {
    const rect = canvas.getBoundingClientRect();
    const p = sceneLayer.toLocal({
      x:(event.clientX-rect.left)*app.screen.width/rect.width,
      y:(event.clientY-rect.top)*app.screen.height/rect.height
    });
    if (stationFor(currentPlace)) return hall.click(p);
    if(outer(currentPlace) || isTown()) {
      const point=pickTile(p,projectionHeight),{port,air}=terminals(currentPlace);
      if(manhattan(point,port)<4) return passage.open("ferry");
      if(manhattan(point,air)<4) return passage.open("flight");
      if(outer(currentPlace)) {
        if(metroStops.some(stop=>manhattan(point,stop)<3)) return passage.open("metro");
        return walkTo(point);
      }
      const exit=yards.find(y=>y.to && manhattan(point,y.point)<4);
      if(exit) return passage.open("bus",exit.to);
    }
    if(currentPlace===cafeMap.id && p.y>=337 && p.y<401 && p.x>24 && p.x<456) return journal.open("Jobs");
    if (propertyUI.click(p)) return;
    if ((isTown() && !explore.booked || deckAt(currentPlace)) && driving.click(p)) return;
    const chair = !isTown() && cafeScene.seats.find(s => s.position.x === Math.floor(p.x/TILE) && s.position.y === Math.floor(p.y/TILE));
    if (chair) {
      send(chair.id === mySeat ? {kind:"releaseSeat"} : {kind:"claimSeat",seatId:chair.id});
      return;
    }
    const station=isTown() && rail.pick(p);
    if (station) return explore.visit(station);
    if (isTown()) {
      const taxi=foot({x:38,y:43},true);
      if(Math.abs(p.x-taxi.x+41)<48 && Math.abs(p.y-taxi.y+97)<24)
        return explore.visit({sprite:"taxiStand",tile:{x:38,y:43}});
    }
    const hit = people.pick(p);
    const target = isTown() ? town.pick(p) : undefined;
    if (hit && (!target || hit.z>target.art.zIndex)) {
      const seller = MARKET.find(s=>"vendor-"+s.id===hit.id);
      if (seller) return walkTo(seller);
      return explore.examine(hit);
    }
    if (target) return explore.visit(target);
    if (isTown()) {
      const tile = pickTile(p,currentScene.height);
      const lot = LOT_SPECS.find(l=>l.tiles.some(t=>manhattan(t,tile)===0));
      if (lot) {
        lotSelect.value=lot.id;
        updateHomesUI();
        openPanel();
        return;
      }
      walkTo(tile);
    } else if (p.y>333 || p.y<0 || (p.y>82 && p.y<198 && (Math.abs(p.x-144)<55 || Math.abs(p.x-384)<55))) {
      openPanel();
    } else walkTo({x:Math.floor(p.x/TILE),y:Math.floor(p.y/TILE)});
  });
  window.addEventListener("resize",layoutView);
  window.visualViewport?.addEventListener("resize",layoutView);
  document.addEventListener("fullscreenchange",layoutView);
  app.ticker.add(() => drawFrame(performance.now()));
  connect();
  canvas.focus({preventScroll:true});
  document.getElementById("loading")!.hidden = true;
}

start().catch(error => {
  console.error(error);
  document.getElementById("loading")!.textContent = "Town art could not load. Check the local server and refresh.";
});

