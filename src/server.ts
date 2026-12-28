import { streetClock } from "./world/city/streetClock.js";
import type { Tenancy } from "./world/city/properties.js";
import { localFile, registrationFile } from "./registrationFile.js";
import type { Checkpoint } from "./world/checkpoint.js";
import { WebSocketServer, WebSocket } from "ws";
import { createTestWorld } from "./world/factory.js";
import type { ClientEnvelope, Intention } from "./protocol.js";
import { isDirection, isPoint } from "./world/validation.js";
import { allowMessage } from "./world/rateLimit.js";

const port = Number(process.env.PORT ?? 8080);
const host = "127.0.0.1";
const { world } = createTestWorld(
  () => Date.now(),
  Number(process.env.SEAT_HOLD_MS ?? 30_000),
  Number(process.env.BUILD_STAGE_MS ?? 12 * 60 * 1000)
);
const recovery=port===8080?localFile<Checkpoint>(".local","world"):undefined;
if(recovery) {
  world.liveCalendar=true;
  world.cars.attach(registrationFile(".local"));
  world.residences.attach(registrationFile<Tenancy>(".local","room-keys"));
  // Refuse to overwrite an unreadable save, even with a fresh world.
  try {
    const saved=recovery.load();
    if(saved!==undefined) world.restore(saved);
  } catch(cause) {
    throw Error("Could not load .local/world.json. The file was preserved. Restore a valid checkpoint before restarting.",{cause});
  }
}
let alarmTimer: ReturnType<typeof setTimeout> | null = null;

interface ClientState {
  memberId: string | null;
  messageCount: number;
  windowStart: number;
  violations: number;
}

const clients = new Map<WebSocket, ClientState>();

function saveWorld() {
  try { recovery?.save(world.checkpoint()); }
  catch(error) {
    console.error("Could not save progress. Check write access and disk space in .local. The host will retry.",error);
  }
}
if(recovery) {
  setInterval(()=>{
    if([...clients.values()].some(c=>c.memberId)) saveWorld();
  },5000).unref();
  const shutdown=()=>{saveWorld();process.exit();};
  for(const signal of ["SIGINT","SIGTERM"] as const) process.once(signal,shutdown);
  // Windows may terminate the child before signal handlers run.
  if(process.send) {
    process.once("disconnect",shutdown);
    process.once("message",message=>{
      if(message==="checkpoint-and-exit") shutdown();
    });
  }
}

const wss = new WebSocketServer({ host, port, maxPayload: 16384 });

const ALLOWED_INTENTIONS = new Set([
  "join","motor","building","voyage","registerCraft","ticket",
  "move",
  "walk",
  "setAvatar",
  "planMeeting",
  "acceptPlan",
  "declinePlan",
  "cancelPlan",
  "stop",
  "wave",
  "buy", "enterRail", "loadCard", "ride", "hail", "cancelRide", "reportIncident", "greet",
  "claimSeat",
  "claimLot",
  "chooseBlueprint",
  "releaseSeat",
  "orderDrink",
  "chooseCheers",
  "tableChat",
  "orbitInvite",
  "orbitAccept",
  "orbitDecline",
  "orbitRemove",
  "reconnect"
]);

function isEnvelope(value: unknown): value is ClientEnvelope {
  if (!value || typeof value !== "object") {
    return false;
  }
  const envelope = value as Record<string, unknown>;
  if (typeof envelope.seq !== "number" || !Number.isFinite(envelope.seq)) {
    return false;
  }
  if (typeof envelope.actionId !== "string") {
    return false;
  }
  if (!envelope.intention || typeof envelope.intention !== "object") {
    return false;
  }
  const intention = envelope.intention as Record<string, unknown>;
  if (typeof intention.kind !== "string" || !ALLOWED_INTENTIONS.has(intention.kind)) {
    return false;
  }
  switch (intention.kind) {
    case "join":
    case "reconnect":
    case "orbitInvite":
    case "orbitAccept":
    case "orbitDecline":
    case "orbitRemove":
    case "planMeeting":
    case "acceptPlan":
    case "declinePlan":
    case "cancelPlan":
      return typeof intention.memberId === "string";
    case "building": return typeof intention.action==="string" &&
      (intention.building===undefined || typeof intention.building==="string") &&
      (intention.value===undefined || Number.isInteger(intention.value));
    case "motor": return typeof intention.command==="string" &&
      (intention.target===undefined || typeof intention.target==="string") &&
      (intention.value===undefined || Number.isInteger(intention.value));
    case "ticket": return typeof intention.to==="string";
    case "registerCraft": return typeof intention.mode==="string";
    case "voyage": return typeof intention.mode==="string" && typeof intention.to==="string" && isPoint(intention.target);
    case "enterRail": return typeof intention.station==="string";
    case "loadCard": return true;
    case "hail": return (intention.mode==="taxi" || intention.mode==="bus") && isPoint(intention.target);
    case "ride": return typeof intention.line==="string";
    case "reportIncident": return typeof intention.callId==="string";
    case "greet": return typeof intention.actorId==="string";
    case "buy":
      return typeof intention.stallId === "string";
    case "move":
      if (!isDirection(intention.direction)) {
        return false;
      }
      return intention.mapRevision === undefined || typeof intention.mapRevision === "string";
    case "walk":
      if (!isPoint(intention.destination)) {
        return false;
      }
      return intention.mapRevision === undefined || typeof intention.mapRevision === "string";
    case "setAvatar":
      return typeof intention.avatar === "string";
    case "tableChat":
      return typeof intention.text === "string";
    case "claimSeat":
      return typeof intention.seatId === "string";
    case "claimLot":
      return typeof intention.lotId === "string";
    case "chooseBlueprint":
      return typeof intention.lotId === "string" && typeof intention.blueprintId === "string";
    default:
      return true;
  }
}

let townTick:ReturnType<typeof setInterval>|undefined;
function updateTownClock() {
  if (!world.hasTownPlayers()) {
    clearInterval(townTick);
    townTick=undefined;
    return;
  }
  if (townTick) return;
  const step=streetClock(Date.now());
  townTick=setInterval(()=>{
    const now=Date.now();
    const elapsed=step(now);
    if(elapsed && world.stepCity(elapsed)) broadcastPresence();
    // Snapshot a street once per tick. Per-passenger overlays and remote
    // visibility filtering must never mutate another passenger's snapshot.
    let packet:string|undefined,city:ReturnType<typeof world.cityFrame>|undefined;
    const halls=new Map<string,ReturnType<typeof world.hallFrame>>();
    const hallAt=(place:string)=>{
      if(!halls.has(place)) halls.set(place,world.hallFrame(place));
      return halls.get(place);
    };
    for (const [socket,{memberId}] of clients) {
      if (!memberId || !world.isConnected(memberId) || socket.readyState!==WebSocket.OPEN ||
          socket.bufferedAmount>=128*1024) continue;
      const place=world.getPlace(memberId);
      const journey=world.roadView(memberId);
      if(journey) {
        // Only the passenger receives their camera track. A traveler
        // approaching another shore needs traffic, not its member roster.
        if(journey.place==="town-square") {
          const frame={...(city??=world.cityFrame())};
          if(place!==journey.place) {
            frame.riders=frame.riders.filter(r=>r.npc);
            frame.drivers=frame.drivers?.map(d=>({...d,id:""}));
            frame.waves=[];
          }
          socket.send(JSON.stringify({...frame,journey}));
        } else {
          const hall=hallAt(journey.place);
          if(hall) socket.send(JSON.stringify({...hall,journey}));
        }
      } else if (place==="town-square") socket.send(packet??=JSON.stringify(city??=world.cityFrame()));
      else {
        const hall=hallAt(place);
        if (hall) socket.send(JSON.stringify(hall));
      }
    }
  },100);
}

function broadcastPresence(): void {
  for (const [socket, state] of clients.entries()) {
    if (socket.readyState !== WebSocket.OPEN) {
      continue;
    }
    if (state.memberId === null) {
      socket.send(
        JSON.stringify({
          type: "presence",
          place: null,
          members: [],
          orbitPairs: [],
          plans: [],
          planRequests: []
        })
      );
      continue;
    }
    const placeId = world.getPlace(state.memberId);
    const snapshot = world.getSnapshot(placeId, state.memberId);
    const plans = world.getPlansForMember(state.memberId);
    const planRequests = world.getPlanRequestsForMember(state.memberId);
    socket.send(JSON.stringify({ type: "presence", ...snapshot, plans, planRequests }));
  }
  updateTownClock();
}

function scheduleWorldAlarm(): void {
  if (alarmTimer !== null) {
    clearTimeout(alarmTimer);
    alarmTimer = null;
  }
  const next = world.nextAlarmAt();
  if (next === null) {
    return;
  }
  const delay = Math.max(0, next - Date.now());
  alarmTimer = setTimeout(() => {
    alarmTimer = null;
    if (world.runAlarm(Date.now())) {
      broadcastPresence();
    }
    scheduleWorldAlarm();
  }, delay);
}

wss.on("connection", (socket) => {
  clients.set(socket, {
    memberId: null,
    messageCount: 0,
    windowStart: Date.now(),
    violations: 0
  });

  socket.on("message", (raw) => {
    const state = clients.get(socket)!;
    const now = Date.now();
    const decision = allowMessage(state, now);
    if (!decision.allowed) {
      socket.send(JSON.stringify({ ok: false, message: "Too many requests. Try again in a moment." }));
      if (decision.disconnect) {
        socket.close();
      }
      return;
    }

    const text = String(raw);
    if (text.length > 16384) {
      socket.send(JSON.stringify({ ok: false, message: "Too many requests. Try again in a moment." }));
      socket.close();
      return;
    }

    let envelope: ClientEnvelope;
    try {
      envelope = JSON.parse(text) as ClientEnvelope;
    } catch {
      socket.send(JSON.stringify({ ok: false, message: "That request is not allowed." }));
      return;
    }

    if (!isEnvelope(envelope)) {
      socket.send(JSON.stringify({ ok: false, message: "That request is not allowed." }));
      return;
    }

    const handled = world.handle(state.memberId, envelope);
    state.memberId = handled.memberId;
    socket.send(JSON.stringify(handled.result));

    if (handled.result.ok && handled.fresh) {
      const intention = envelope.intention as Intention;
      if (intention.kind === "tableChat" && typeof handled.result.data === "object" && handled.result.data !== null) {
        const data = handled.result.data as { tableId?: string; text?: string };
        const tableId = data.tableId;
        if (tableId) {
          const cleanedText = typeof data.text === "string" ? data.text : intention.text;
          const chatPayload = JSON.stringify({
            type: "chat",
            tableId,
            memberId: state.memberId,
            text: cleanedText,
            audience: `Table ${tableId} participants`
          });
          for (const [client, clientState] of clients.entries()) {
            if (
              client.readyState === WebSocket.OPEN &&
              clientState.memberId !== null &&
              world.getMembersAtTable(tableId).includes(clientState.memberId)
            ) {
              client.send(chatPayload);
            }
          }
        }
      }
      broadcastPresence();
      scheduleWorldAlarm();
    }
  });

  socket.on("close", () => {
    const state = clients.get(socket);
    clients.delete(socket);
    // During a refresh the new socket can join before the old one closes.
    if (state?.memberId && ![...clients.values()].some(c=>c.memberId===state.memberId)) {
      world.disconnect(state.memberId);
      saveWorld();
      broadcastPresence();
      scheduleWorldAlarm();
    }
  });
});

scheduleWorldAlarm();
console.log(`Axis Commons local server listening on ws://${host}:${port}`);
