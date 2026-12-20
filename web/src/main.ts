/// <reference types="vite/client" />
import "./style.css";
import * as PIXI from "pixi.js";
import type { Direction, Point } from "../../src/protocol.js";
import { cafeMap, townSquareMap, maps } from "./map.js";
import { cafeScene, townSquareScene } from "./scene.js";
import { easeCameraPosition, positionAlongWalk } from "./motion.js";
import { HOUSE_BLUEPRINTS, LOT_SPECS } from "../../src/world/homes.js";
import { completedWalkSteps, directionDelta, totalWalkDurationMs } from "../../src/world/movement.js";
import { MARKET, VISIT_TICKETS, TOWN_SQUARE_CAFE_DOOR, TOWN_SQUARE_SPAWN } from "../../src/world/townSquareLayout.js";
import { isWalkable, manhattan } from "../../src/world/map.js";
import { actors, foot, jobPose, type NpcView } from "./isometric/actors.js";
import { createCafe } from "./cafe.js";
import { loadCity } from "./isometric/atlas.js";
import { createTown } from "./isometric/renderer.js";
import { drawLots } from "./isometric/lots.js";
import { pickTile } from "./isometric/projection.js";
import { directionFromKeyboard, directionFromOrthographicVector, directionFromScreenVector } from "./isometric/keyboard.js";
import { blueprintArt, paintPixelGrid } from "./pixelArt.js";

const TILE = 48;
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
let depthLayer: PIXI.Container;

let town: ReturnType<typeof createTown>;
let people: ReturnType<typeof actors>;
let textures: Map<string, PIXI.Texture>;
let cameraInitialized = false;
let lastFrame = 0;
let worldGround: PIXI.Container;
let cafeGround: PIXI.Container;
let coffee: PIXI.Sprite;
const exitCafe = document.querySelector<HTMLButtonElement>("#exitCafe")!;
exitCafe.addEventListener("click", () => walkTo(cafeMap.exits[0].from));
let destinationMarker: PIXI.Graphics;
let signature = "";
let lotSprites: PIXI.Container[] = [];
let bag: string[] = [];
const buy = document.querySelector<HTMLButtonElement>("#buy")!;
const guide = document.querySelector<HTMLSelectElement>("#guide")!;
const notice = document.querySelector<HTMLElement>("#notice")!;
const isTown = () => currentPlace === townSquareMap.id;
const self = () => members.find(m => m.id === memberId) ?? localPreviewMember;
const here = () => positionAlongWalk(self(), Date.now(), false) ?? myPosition;
let noticeTimer: number;

function toast(message: string) {
  notice.textContent = message;
  notice.hidden = !message;
  clearTimeout(noticeTimer);
  noticeTimer = window.setTimeout(() => { notice.hidden = true; }, 3200);
}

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
  clearKeyboardIntent();
  canvas.focus({ preventScroll:true });
  if (!hasJoined) return toast("Still joining. Try again in a moment.");
  const kind = currentScene.tiles[target.y]?.[target.x];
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
  if ((!tap && !heldMovementDirection) || movementPending || !hasJoined) return;
  movementTimer = window.setTimeout(() => {
    const dir = tap ?? heldMovementDirection;
    tap = null;
    if (!dir) return;
    const me = self();
    const steps = completedWalkSteps(me.stepDurationsMs ?? [], Date.now() - (me.pathStartedAt ?? 0));
    const active = me.path?.[steps];
    const origin = active ?? myPosition;
    const { x, y } = directionDelta(dir);
    const choices = [{x, y}];
    if (x && y) choices.push({x, y:0}, {x:0, y});
    const goal = choices.map(d => ({x:origin.x+d.x,y:origin.y+d.y})).find(p =>
      open(p) && (p.x === origin.x || p.y === origin.y ||
        (open({x:origin.x, y:p.y}) && open({x:p.x, y:origin.y}))));
    if (!goal) {
      if (active && (me.path?.length ?? 0) > steps+1) send({kind:"walk", destination:active, mapRevision:currentRevision});
      toast("Path blocked. Turn or use a marked crossing.");
      return;
    }
    movementPending = send({kind:"walk",destination:goal,mapRevision:currentRevision},{movementDirection:dir});
  }, Math.max(0, movementReadyAt - Date.now()));
}

let chordTimer: number | undefined;
function setHeldMovementDirection(direction: Direction | null) {
  heldMovementDirection = direction;
  if (direction) {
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


function updateLocationLabel() {
  const p = here();
  const label = !isTown() ? "Kape" : p.y < 14 ? "North Quarter" : p.y < 28 ? "Station Row" :
    p.y > 60 ? "South Quay" : p.y > 43 ? "Garden Walk" : p.x < 26 ? "West Gardens" :
    p.x > 46 ? "East Market" : "Liwasan Park";
  if (locationNameEl.textContent !== label) locationNameEl.textContent = label;
}

function render() {
  worldGround.visible = isTown();
  cafeGround.visible = !isTown();
  guide.hidden = !isTown();
  exitCafe.hidden = isTown();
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
function drawFrame(now:number) {
  const stamp = Date.now();
  const me = self();
  const townView = isTown();
  const focus = foot(here(),townView);
  const { width, height } = app.screen;
  const scale = townView ? Math.max(.51,Math.min(.84,width/1840,height/1080)) : Math.min(1.7,width/564,height/546);
  const target = townView ? focus : {x:240,y:175};
  worldLayer.scale.set(scale);
  const snap = reducedMotion || !cameraInitialized;
  worldLayer.x = easeCameraPosition(worldLayer.x, width/2-target.x*scale, now-lastFrame, 11, snap);
  worldLayer.y = easeCameraPosition(worldLayer.y, height*(townView ? .58 : .5)-target.y*scale, now-lastFrame, 11, snap);
  cameraInitialized = true;
  lastFrame = now;
  if (townView) town.update(focus,width/(2*scale),height*.62/scale,reducedMotion?0:now);
  const visible = members.length ? members : [me];
  const players = visible.map(m => cafeMap.seats.get(m.seatId ?? "")?.position ??
    positionAlongWalk(m,stamp,false) ?? myPosition);
  people.traffic(now,players,townView,focus,width/scale,height/scale);
  for (const npc of npcs) people.draw(jobPose(npc,stamp,reducedMotion),townView);
  for (const [i,m] of visible.entries()) {
    const p = players[i];
    const done = completedWalkSteps(m.stepDurationsMs ?? [],stamp-(m.pathStartedAt ?? 0));
    const next = m.path?.[done];
    const from = done ? m.path?.[done-1] : m.pathStart;
    const dx = next && from ? next.x-from.x : 0;
    const dy = next && from ? next.y-from.y : 0;
    const sprite = m.avatar === "male-base" || m.avatar === "avatar1" || m.id === "ben" ? "blue" : "red";
    people.draw({ ...p, id:"member/"+m.id, sprite, action:next?"walk":"idle",
      phase:now/1000, facing:townView?dx-dy:dx },townView,m.id===memberId ? "You" : m.displayName,m.id===memberId,
      next ? (townView ? dx+dy : dy)<0 : undefined);
    if (m.id === memberId) {
      destinationMarker.visible = !!next;
      const route = m.pathStartedAt + "/" + done + "/" + m.position?.x + "/" + m.position?.y;
      if (route !== lastRoute) {
        drawRoute(me,done);
        lastRoute = route;
      }
    }
  }
  updateLocationLabel();
  const stall = townView && !destinationMarker.visible && MARKET.find(s => manhattan(s,myPosition) === 1);
  buy.hidden = !stall;
  if (stall && buy.dataset.id !== stall.id) {
    buy.dataset.id = stall.id;
    buy.textContent = "Buy " + stall.item + " · 1 ticket";
  }
}

function layoutView() {
  app.renderer.resize(window.innerWidth,window.innerHeight);
  cameraInitialized = false;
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

function switchPlace(place: string, revision?: string): void {
  if (place && place !== currentPlace) {
    currentPlace = place;
    currentMap = maps.get(place) ?? cafeMap;
    currentScene = scenes.get(place) ?? currentScene;
    cameraInitialized = false;
    clearKeyboardIntent();
    movementReadyAt = 0;
    guide.disabled = !isTown();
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

let lastUI = "";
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
  mySeat = me?.seatId ?? null;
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
  const changed = JSON.stringify([members, lots.map(l=>[l.owner,l.house?.stage]),orbitPairs,plans,planRequests,currentPlace]);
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
  if (resultKind === "buy") toast(data.item + " in your bag. " + data.tickets + " tickets left.");
  if (resultKind === "walk") movementReadyAt = 0;
  if (resultKind === "join" || resultKind === "reconnect") {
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
    movementReadyAt = data.startedAt + totalWalkDurationMs(data.stepDurationsMs);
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

function connect(): void {

  pendingActions.length = 0;
  heldMovementDirection = null;
  movementPending = false;
  clearMovementTimer();
  reconnectEl.hidden = true;
  socket = new WebSocket(wsUrl());
  socket.addEventListener("open", () => {
    statusEl.textContent = "Joining...";
    send({ kind: hasJoined ? "reconnect" : "join", memberId });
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
    toast("Connection lost. Rejoining the town…");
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
  if (event.altKey || event.metaKey || event.ctrlKey || (event.target !== canvas && event.target !== document.body)) return;
  if (event.key.toLowerCase() === "e" && !buy.hidden && !event.repeat) {
    buy.click();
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


const destinations: [string, Point][] = [
  ["Liwasan Park", TOWN_SQUARE_SPAWN], ["Kape · Enter", TOWN_SQUARE_CAFE_DOOR],
  ...MARKET.map(s => [s.item, s] as [string,Point]), ["Bus terminal",{x:36,y:22}],
  ["Clinic",{x:41,y:34}], ["Waterfront",{x:36,y:71}],
  ...LOT_SPECS.map(l => [l.name,{x:l.tiles[0].x-1,y:l.tiles[0].y}] as [string,Point])
];
destinations.forEach(([name], index) => guide.add(new Option(name,String(index))));
guide.addEventListener("change", () => {
  if (guide.value) walkTo(destinations[Number(guide.value)][1]);
  guide.value = "";
});
buy.addEventListener("click", () => {
  send({kind:"buy",stallId:buy.dataset.id});
  canvas.focus({preventScroll:true});
});

async function start() {
  app = new PIXI.Application();
  await app.init({
    canvas, width:innerWidth, height:innerHeight, background:0x225653,
    antialias:false, resolution:Math.min(devicePixelRatio || 1, 1.75), autoDensity:true
  });
  app.ticker.maxFPS = reducedMotion ? 30 : 90;
  textures = await loadCity();
  worldLayer = app.stage.addChild(new PIXI.Container());
  sceneLayer = worldLayer.addChild(new PIXI.Container());
  worldGround = sceneLayer.addChild(new PIXI.Container());
  cafeGround = sceneLayer.addChild(createCafe(textures));
  coffee = cafeGround.addChild(new PIXI.Sprite(textures.get("coffee")));
  coffee.anchor.set(.5);
  coffee.setSize(27,23);
  destinationMarker = sceneLayer.addChild(new PIXI.Graphics());
  depthLayer = worldLayer.addChild(new PIXI.Container());
  depthLayer.sortableChildren = true;
  town = createTown(worldGround,depthLayer,textures);
  people = actors(depthLayer,textures,reducedMotion);
  updateSeats();
  render();
  canvas.addEventListener("click", event => {
    const rect = canvas.getBoundingClientRect();
    const p = sceneLayer.toLocal({
      x:(event.clientX-rect.left)*app.screen.width/rect.width,
      y:(event.clientY-rect.top)*app.screen.height/rect.height
    });
    const chair = !isTown() && cafeScene.seats.find(s => s.position.x === Math.floor(p.x/TILE) && s.position.y === Math.floor(p.y/TILE));
    if (chair) {
      send(chair.id === mySeat ? {kind:"releaseSeat"} : {kind:"claimSeat",seatId:chair.id});
      return;
    }
    const target = isTown() ? town.pick(p) ?? pickTile(p,currentScene.height)
      : { x: Math.floor(p.x/TILE), y: Math.floor(p.y/TILE) };
    walkTo(target);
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

