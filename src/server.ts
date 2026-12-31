import { streetClock } from "./world/city/streetClock.js";
import type { Tenancy } from "./world/city/properties.js";
import { localFile, registrationFile } from "./registrationFile.js";
import type { Checkpoint } from "./world/checkpoint.js";
import { WebSocketServer, WebSocket } from "ws";
import { createTestWorld } from "./world/factory.js";
import type { ClientEnvelope, Intention } from "./protocol.js";
import { cityPackets, isEnvelope, presence } from "./realtime.js";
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
  const file=registrationFile<import("./world/living.js").Life>(".local","life");
  let accounts=new Map(file.load());
  world.life.attach([...accounts],changes=>{
    const next=new Map([...accounts,...changes]);
    file.save([...next]);
    accounts=next;
  });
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
let checkpointTimer:ReturnType<typeof setInterval>|undefined;
if(recovery) {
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

let townTick:ReturnType<typeof setInterval>|undefined;
function updateTownClock() {
  if(recovery) {
    if([...clients.values()].some(c=>c.memberId)) checkpointTimer??=setInterval(saveWorld,5000).unref();
    else {clearInterval(checkpointTimer);checkpointTimer=undefined;}
  }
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
    const sendFrame=cityPackets(world);
    for (const [socket,{memberId}] of clients) {
      if (!memberId || !world.isConnected(memberId) || socket.readyState!==WebSocket.OPEN ||
          socket.bufferedAmount>=128*1024) continue;
      sendFrame(memberId,socket);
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
    socket.send(presence(world,state.memberId));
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
      if(intention.kind==="survey") return;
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
