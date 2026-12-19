/// <reference types="vite/client" />
import "./style.css";
import { cafeMap } from "./map.js";

const TILE = 48;
const canvas = document.querySelector<HTMLCanvasElement>("#world")!!;
if (!canvas) {
  throw new Error("Missing canvas.");
}
const ctx = canvas.getContext("2d")!;
if (!ctx) {
  throw new Error("Missing canvas context.");
}

canvas.width = cafeMap.width * TILE;
canvas.height = cafeMap.height * TILE;

// Local-only test identity picker. Remove this path from any hosted build.
const params = new URLSearchParams(window.location.search);
const memberId = params.get("member") ?? "ana";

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
let mySeat: string | null = null;
let desiredSeat: string | null = null;
let reconnectTimer: number | null = null;
let reconnecting = false;
let members: Array<{
  id: string;
  displayName: string;
  position?: { x: number; y: number };
  seatId?: string | null;
  drink?: { status: string } | null;
  awards?: string[];
}> = [];
let chatMessages: Array<{ memberId: string; text: string; audience: string }> = [];
let orbitState: "none" | "pending" | "mutual" = "none";
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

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

function draw(): void {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = "#dfe7d6";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.strokeStyle = "#b7c7a8";
  for (let y = 0; y < cafeMap.height; y += 1) {
    for (let x = 0; x < cafeMap.width; x += 1) {
      ctx.strokeRect(x * TILE, y * TILE, TILE, TILE);
    }
  }

  for (const seat of cafeMap.seats.values()) {
    ctx.fillStyle = "#8b6f47";
    ctx.fillRect(seat.position.x * TILE + 12, seat.position.y * TILE + 12, TILE - 24, TILE - 24);
    ctx.fillStyle = "#5f4b32";
    ctx.font = "12px system-ui, sans-serif";
    ctx.fillText(seat.id, seat.position.x * TILE + 4, seat.position.y * TILE + 14);
  }

  for (const member of members) {
    if (!member.position) {
      continue;
    }
    const x = member.position.x * TILE + TILE / 2;
    const y = member.position.y * TILE + TILE / 2;
    ctx.fillStyle = member.id === memberId ? "#2f6f4f" : "#4f6fa8";
    ctx.fillRect(x - 12, y - 12, 24, 24);
    ctx.fillStyle = "#111";
    ctx.font = "12px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(member.displayName, x, y - 16);
    ctx.textAlign = "left";
    if (member.awards && member.awards.length > 0) {
      ctx.fillStyle = "#b8860b";
      ctx.fillText("stamp", x - 12, y + 28);
    }
    if (member.drink?.status === "delivered") {
      ctx.fillStyle = "#7a3e1b";
      ctx.fillRect(x + 14, y - 6, 8, 12);
    }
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

function handlePresence(payload: any): void {
  members = Array.isArray(payload.members) ? payload.members : [];
  const me = members.find((item) => item.id === memberId);
  if (me?.position) {
    myPosition = me.position;
  }
  if (me?.seatId) {
    mySeat = me.seatId;
  }
  updatePresent();
  updateOrbitTargets();
  draw();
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
    if (data.position) {
      myPosition = data.position;
    }
    statusEl.textContent = "Connected";
    if (desiredSeat) {
      send({ kind: "claimSeat", seatId: desiredSeat });
      desiredSeat = null;
    }
  }
  if (pendingKind === "move" && data.position) {
    myPosition = data.position;
  }
  if (pendingKind === "claimSeat") {
    mySeat = data.seatId ?? mySeat;
    desiredSeat = null;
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
  draw();
}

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
  send({ kind: "move", direction });
}

document.addEventListener("keydown", (event) => {
  const key = event.key.toLowerCase();
  if (key === "arrowup" || key === "w") {
    event.preventDefault();
    move("up");
  } else if (key === "arrowdown" || key === "s") {
    event.preventDefault();
    move("down");
  } else if (key === "arrowleft" || key === "a") {
    event.preventDefault();
    move("left");
  } else if (key === "arrowright" || key === "d") {
    event.preventDefault();
    move("right");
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

updateSeats();
connect();
draw();