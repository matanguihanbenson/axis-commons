/// <reference types="vite/client" />
import "./style.css";
import * as PIXI from "pixi.js";
import { cafeMap, townSquareMap, maps } from "./map.js";
import { cafeScene, townSquareScene } from "./scene.js";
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
  townPaving,
  townGrass,
  townPath,
  townFountain,
  townBuilding,
  townDoorCafe,
  townDoorLocked,
  townTree,
  townBench,
  townLamp,
  townFlower,
  townPlanter,
  avatarA,
  avatarB,
  avatarC,
  avatarD,
  palettes
} from "./pixelArt.js";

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

if (!statusEl || !identityEl || !presentEl || !chatEl || !refusalsEl || !reconnectEl || !orbitStateEl || !chatInput || !seatSelect || !orbitTarget) {
  throw new Error("Missing UI elements.");
}

identityEl.textContent = `You are ${memberId}. Open another profile with ?member=ben`;

let socket: WebSocket | null = null;
let seq = 0;
let actionCounter = 0;
let pendingKind: string | null = null;
let myPosition = { x: 0, y: 0 };
let myAvatar: string | undefined;
let currentPlace = "cafe-corner";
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
let members: Array<{
  id: string;
  displayName: string;
  avatar?: string;
  position?: { x: number; y: number };
  seatId?: string | null;
  drink?: { status: string } | null;
  awards?: string[];
  path?: { x: number; y: number }[];
  pathStartedAt?: number;
  stepMs?: number;
}> = [];
let chatMessages: Array<{ memberId: string; text: string; audience: string }> = [];
let orbitState: "none" | "pending" | "mutual" = "none";
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

let app: PIXI.Application;
let worldLayer: PIXI.Container;
const textures = new Map<string, PIXI.Texture>();

function wsUrl(): string {
  return import.meta.env.VITE_WS_URL ?? "ws://127.0.0.1:8080";
}

function newActionId(): string {
  actionCounter += 1;
  return `${memberId}-${actionCounter}`;
}

function send(intention: Record<string, unknown>): void {
  if (!socket || socket.readyState !== WebSocket.OPEN) {
    return;
  }
  seq += 1;
  pendingKind = String(intention.kind ?? "");
  const actionId = newActionId();
  socket.send(JSON.stringify({ seq, actionId, intention }));
}

function setRefusal(message: string): void {
  refusalsEl.textContent = message;
}

function clearRefusal(): void {
  refusalsEl.textContent = "";
}

function avatarIndex(id: string): number {
  if (id === "ana") {
    return 0;
  }
  if (id === "ben") {
    return 1;
  }
  if (id === "observer") {
    return 2;
  }
  return 3;
}

const avatarGrids = [avatarA, avatarB, avatarC, avatarD];
const avatarPalettes = [palettes.avatarA, palettes.avatarB, palettes.avatarC, palettes.avatarD];

function ensureTextures(): void {
  textures.set("floorA", makePixelTexture(floorA, palettes.floor, "floorA"));
  textures.set("floorB", makePixelTexture(floorB, palettes.floorB, "floorB"));
  textures.set("wall", makePixelTexture(wallTile, palettes.wall, "wall"));
  textures.set("counter", makePixelTexture(counterTile, palettes.counter, "counter"));
  textures.set("table", makePixelTexture(tableTile, palettes.table, "table"));
  textures.set("chair", makePixelTexture(chairTile, palettes.chair, "chair"));
  textures.set("cup", makePixelTexture(cupTile, palettes.cup, "cup"));
  textures.set("stamp", makePixelTexture(stampTile, palettes.stamp, "stamp"));
  textures.set("paving", makePixelTexture(townPaving, palettes.townPaving, "paving"));
  textures.set("grass", makePixelTexture(townGrass, palettes.townGrass, "grass"));
  textures.set("path", makePixelTexture(townPath, palettes.townPath, "path"));
  textures.set("fountain", makePixelTexture(townFountain, palettes.townFountain, "fountain"));
  textures.set("building", makePixelTexture(townBuilding, palettes.townBuilding, "building"));
  textures.set("doorCafe", makePixelTexture(townDoorCafe, palettes.townDoorCafe, "doorCafe"));
  textures.set("doorLocked", makePixelTexture(townDoorLocked, palettes.townDoorLocked, "doorLocked"));
  textures.set("tree", makePixelTexture(townTree, palettes.townTree, "tree"));
  textures.set("bench", makePixelTexture(townBench, palettes.townBench, "bench"));
  textures.set("lamp", makePixelTexture(townLamp, palettes.townLamp, "lamp"));
  textures.set("flower", makePixelTexture(townFlower, palettes.townFlower, "flower"));
  textures.set("planter", makePixelTexture(townPlanter, palettes.townPlanter, "planter"));
  for (let i = 0; i < avatarGrids.length; i += 1) {
    textures.set(`avatar${i}`, makePixelTexture(avatarGrids[i], avatarPalettes[i], `avatar${i}`));
  }
}

function tileTexture(kind: string): PIXI.Texture {
  const texture = textures.get(kind);
  if (!texture) {
    throw new Error(`Missing texture ${kind}.`);
  }
  return texture;
}


function currentPosition(member: (typeof members)[number]): { x: number; y: number } | undefined {
  if (!member.position) {
    return undefined;
  }
  if (reducedMotion || !member.path || !member.pathStartedAt || !member.stepMs || member.path.length === 0) {
    return member.position;
  }
  const elapsed = Date.now() - member.pathStartedAt;
  const total = member.path.length * member.stepMs;
  if (elapsed >= total) {
    return member.position;
  }
  const index = Math.min(member.path.length - 1, Math.floor(elapsed / member.stepMs));
  return member.path[index];
}


function avatarTextureName(member: (typeof members)[number]): string {
  if (member.avatar) {
    return member.avatar;
  }
  return `avatar${avatarIndex(member.id)}`;
}

function render(): void {
  worldLayer.removeChildren();

  const tileSize = currentScene.tileSize;
  for (let y = 0; y < currentScene.height; y += 1) {
    for (let x = 0; x < currentScene.width; x += 1) {
      const kind = currentScene.tiles[y][x];
      const sprite = new PIXI.Sprite(tileTexture(kind));
      sprite.x = x * tileSize;
      sprite.y = y * tileSize;
      sprite.width = tileSize;
      sprite.height = tileSize;
      worldLayer.addChild(sprite);
    }
  }

  for (const furniture of currentScene.furniture) {
    const textureName = furniture.type === "table" ? "table" : "counter";
    const sprite = new PIXI.Sprite(tileTexture(textureName));
    sprite.x = furniture.x * tileSize;
    sprite.y = furniture.y * tileSize;
    sprite.width = furniture.width * tileSize;
    sprite.height = furniture.height * tileSize;
    worldLayer.addChild(sprite);
  }

  if (currentScene.labels) {
    for (const seat of currentScene.seats) {
      const chair = new PIXI.Sprite(tileTexture("chair"));
      chair.x = seat.position.x * tileSize;
      chair.y = seat.position.y * tileSize;
      chair.width = tileSize;
      chair.height = tileSize;
      worldLayer.addChild(chair);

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
      worldLayer.addChild(label);
    }
  }

  for (const member of members) {
    const position = currentPosition(member);
    if (!position) {
      continue;
    }
    const index = avatarIndex(member.id);
    const avatar = new PIXI.Sprite(tileTexture(avatarTextureName(member)));
    avatar.x = position.x * tileSize;
    avatar.y = position.y * tileSize;
    avatar.width = tileSize;
    avatar.height = tileSize;
    worldLayer.addChild(avatar);

    const name = new PIXI.Text({
      text: member.displayName,
      style: {
        fontFamily: "system-ui, sans-serif",
        fontSize: 11,
        fill: 0x111111
      }
    });
    name.x = position.x * tileSize + tileSize / 2;
    name.y = position.y * tileSize - 2;
    name.anchor.set(0.5, 1);
    worldLayer.addChild(name);

    if (member.awards && member.awards.length > 0) {
      const badge = new PIXI.Sprite(tileTexture("stamp"));
      badge.x = position.x * tileSize + 2;
      badge.y = position.y * tileSize + tileSize - 18;
      badge.width = 16;
      badge.height = 16;
      worldLayer.addChild(badge);
    }

    if (member.drink?.status === "delivered") {
      const cup = new PIXI.Sprite(tileTexture("cup"));
      cup.x = position.x * tileSize + tileSize - 18;
      cup.y = position.y * tileSize + tileSize - 20;
      cup.width = 16;
      cup.height = 16;
      worldLayer.addChild(cup);
    }
  }
  layoutView();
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

function layoutView(): void {
  if (!app?.renderer) {
    return;
  }
  const viewportWidth = window.innerWidth;
  const viewportHeight = window.innerHeight;
  app.renderer.resize(viewportWidth, viewportHeight, window.devicePixelRatio || 1);
  const mapWidth = currentMap.width * TILE;
  const mapHeight = currentMap.height * TILE;
  const scale = Math.min(viewportWidth / mapWidth, viewportHeight / mapHeight);
  worldLayer.scale.set(scale);
  const me = members.find((member) => member.id === memberId);
  const pos = me ? currentPosition(me) : undefined;
  const playerX = (pos?.x ?? (currentMap.width - 1) / 2) * TILE;
  const playerY = (pos?.y ?? (currentMap.height - 1) / 2) * TILE;
  const scaledMapWidth = mapWidth * scale;
  const scaledMapHeight = mapHeight * scale;
  let x = viewportWidth / 2 - (playerX + TILE / 2) * scale;
  let y = viewportHeight / 2 - (playerY + TILE / 2) * scale;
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
  worldLayer.position.set(x, y);
}

function switchPlace(place: string, revision?: string): void {
  if (place && place !== currentPlace) {
    currentPlace = place;
    currentMap = maps.get(place) ?? cafeMap;
    currentScene = scenes.get(place) ?? currentScene;
    layoutView();
  }
  if (revision) {
    currentRevision = revision;
  }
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
  }
  if (me?.seatId) {
    mySeat = me.seatId;
  }
  if (me?.avatar) {
    myAvatar = me.avatar;
  }
  orbitPairs = Array.isArray(payload.orbitPairs) ? payload.orbitPairs : orbitPairs;
  plans = Array.isArray(payload.plans) ? payload.plans : plans;
  planRequests = Array.isArray(payload.planRequests) ? payload.planRequests : planRequests;
  updatePresent();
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

function applyResult(result: any): void {
  if (!result || typeof result !== "object") {
    return;
  }
  if (result.ok === false) {
    setRefusal(String(result.message ?? "Request refused."));
    return;
  }
  clearRefusal();
  const data = result.data ?? {};
  if (pendingKind === "join") {
    if (data.place) {
      switchPlace(String(data.place), data.revision ? String(data.revision) : undefined);
    }
    if (data.position) {
      myPosition = data.position;
    }
    if (data.avatar) {
      myAvatar = data.avatar;
    } else {
      ensureAvatarChoices();
      document.querySelector<HTMLDialogElement>("#avatarDialog")?.showModal();
    }
    statusEl.textContent = "Connected";
    if (desiredSeat) {
      send({ kind: "claimSeat", seatId: desiredSeat });
      desiredSeat = null;
    }
  }
  if (pendingKind === "move") {
    if (data.place) {
      switchPlace(String(data.place), data.revision ? String(data.revision) : undefined);
    }
    if (data.position) {
      myPosition = data.position;
    }
  }
  if (pendingKind === "walk") {
    if (data.place) {
      switchPlace(String(data.place), data.revision ? String(data.revision) : undefined);
    }
    if (data.position) {
      myPosition = data.position;
    }
  }
  if (pendingKind === "stop" && data.position) {
    myPosition = data.position;
  }
  if (pendingKind === "setAvatar" && data.avatar) {
    myAvatar = data.avatar;
    const dialog = document.querySelector<HTMLDialogElement>("#avatarDialog");
    dialog?.close();
  }
  if (pendingKind === "claimSeat") {
    mySeat = data.seatId ?? mySeat;
    desiredSeat = null;
    updatePlanTargets();
  }
  if (pendingKind === "releaseSeat") {
    mySeat = null;
    updatePlanTargets();
    updatePlansUI();
  }
  if (pendingKind === "releaseSeat") {
    mySeat = null;
  }
  if (pendingKind === "chooseCheers" && data.awarded === true) {
    statusEl.textContent = "Connected. Cheers stamp earned.";
  }
  if (pendingKind === "reconnect" && data.position) {
    myPosition = data.position;
    if (data.seatId) {
      mySeat = data.seatId;
    }
  }
  pendingKind = null;
  render();
}

function ensureAvatarChoices(): void {
  const container = document.querySelector<HTMLElement>("#avatarChoices");
  if (!container || container.childElementCount > 0) {
    return;
  }
  for (let i = 0; i < 4; i += 1) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = `Look ${i + 1}`;
    button.setAttribute("aria-label", `Choose avatar look ${i + 1}`);
    button.addEventListener("click", () => {
      send({ kind: "setAvatar", avatar: `avatar${i}` });
    });
    container.appendChild(button);
  }
}

document.querySelector("#chooseLook")?.addEventListener("click", () => {
  ensureAvatarChoices();
  document.querySelector<HTMLDialogElement>("#avatarDialog")?.showModal();
});

document.querySelector("#avatarClose")?.addEventListener("click", () => {
  document.querySelector<HTMLDialogElement>("#avatarDialog")?.close();
});

document.querySelector("#planPropose")?.addEventListener("click", () => {
  const target = document.querySelector<HTMLSelectElement>("#planTarget")?.value;
  const slot = document.querySelector<HTMLSelectElement>("#planSlot")?.value ?? "morning";
  if (!target) {
    return;
  }
  send({ kind: "planMeeting", memberId: target, slot });
});

function connect(): void {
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
  socket.addEventListener("close", () => {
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

function move(direction: string): void {
  send({ kind: "move", direction, mapRevision: currentRevision });
}

const pressedKeys = new Set<string>();
let activeDirection: string | null = null;

function directionFromKeys(): string | null {
  const up = pressedKeys.has("arrowup") || pressedKeys.has("w");
  const down = pressedKeys.has("arrowdown") || pressedKeys.has("s");
  const left = pressedKeys.has("arrowleft") || pressedKeys.has("a");
  const right = pressedKeys.has("arrowright") || pressedKeys.has("d");
  if (up && left) {
    return "up-left";
  }
  if (up && right) {
    return "up-right";
  }
  if (down && left) {
    return "down-left";
  }
  if (down && right) {
    return "down-right";
  }
  if (up) {
    return "up";
  }
  if (down) {
    return "down";
  }
  if (left) {
    return "left";
  }
  if (right) {
    return "right";
  }
  return null;
}

function updateKeyboardMovement(): void {
  const next = directionFromKeys();
  if (next !== activeDirection) {
    activeDirection = next;
    if (next) {
      move(next);
    } else {
      send({ kind: "stop" });
    }
  }
}

document.addEventListener("keydown", (event) => {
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

document.addEventListener("keyup", (event) => {
  const key = event.key.toLowerCase();
  if (pressedKeys.delete(key)) {
    updateKeyboardMovement();
  }
});

document.querySelector("#sit")?.addEventListener("click", () => {
  send({ kind: "claimSeat", seatId: seatSelect.value });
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
  send({ kind: "stop" });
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
}

function closePanel(): void {
  if (!panel || !menuButton) {
    return;
  }
  panel.hidden = true;
  menuButton.setAttribute("aria-expanded", "false");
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
let joystickTimer: number | null = null;

function vectorToDirection(dx: number, dy: number): string | null {
  if (Math.hypot(dx, dy) < 8) {
    return null;
  }
  const ax = Math.abs(dx);
  const ay = Math.abs(dy);
  const horizontalOnly = ax > ay * 2.414;
  const verticalOnly = ay > ax * 2.414;
  const horizontal = dx >= 0 ? "right" : "left";
  const vertical = dy >= 0 ? "down" : "up";
  if (horizontalOnly) {
    return horizontal;
  }
  if (verticalOnly) {
    return vertical;
  }
  return `${vertical}-${horizontal}`;
}

function stopJoystick(): void {
  if (joystickTimer !== null) {
    window.clearInterval(joystickTimer);
    joystickTimer = null;
  }
  if (joystickKnob) {
    joystickKnob.style.transform = "translate(0px, 0px)";
  }
  if (joystickDirection !== null) {
    joystickDirection = null;
    send({ kind: "stop" });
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
  const nextDirection = vectorToDirection(dx, dy);
  if (nextDirection !== joystickDirection) {
    joystickDirection = nextDirection;
    if (nextDirection) {
      move(nextDirection);
      if (joystickTimer === null) {
        joystickTimer = window.setInterval(() => {
          if (joystickDirection) {
            move(joystickDirection);
          }
        }, 150);
      }
    } else {
      send({ kind: "stop" });
      if (joystickTimer !== null) {
        window.clearInterval(joystickTimer);
        joystickTimer = null;
      }
    }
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
    roundPixels: true,
    resolution: window.devicePixelRatio || 1,
    autoDensity: true
  });

  worldLayer = new PIXI.Container();
  app.stage.addChild(worldLayer);
  ensureTextures();
  updateSeats();

  canvas.addEventListener("click", (event) => {
    const rect = canvas.getBoundingClientRect();
    const tileX = Math.floor((event.clientX - rect.left - worldLayer.x) / (TILE * worldLayer.scale.x));
    const tileY = Math.floor((event.clientY - rect.top - worldLayer.y) / (TILE * worldLayer.scale.y));
    if (tileX < 0 || tileY < 0 || tileX >= currentMap.width || tileY >= currentMap.height) {
      return;
    }
    if (currentScene.tiles[tileY]?.[tileX] === "doorLocked") {
      setRefusal("Closed for now.");
      return;
    }
    send({ kind: "walk", destination: { x: tileX, y: tileY }, mapRevision: currentRevision });
  });

  window.addEventListener("resize", layoutView);
  window.visualViewport?.addEventListener("resize", layoutView);
  document.addEventListener("fullscreenchange", layoutView);
  connect();
  render();
  const animate = () => {
    render();
    window.requestAnimationFrame(animate);
  };
  window.requestAnimationFrame(animate);
}

start().catch((error) => {
  console.error(error);
});