import { WebSocketServer, WebSocket } from "ws";
import { createTestWorld } from "./world/factory.js";
import type { ClientEnvelope, Intention } from "./protocol.js";

const port = Number(process.env.PORT ?? 8080);
const host = "127.0.0.1";
const { world } = createTestWorld(
  () => Date.now(),
  Number(process.env.SEAT_HOLD_MS ?? 30_000)
);

interface ClientState {
  memberId: string | null;
}

const clients = new Map<WebSocket, ClientState>();

const wss = new WebSocketServer({ host, port });

function broadcastPresence(): void {
  for (const [socket, state] of clients.entries()) {
    if (socket.readyState !== WebSocket.OPEN) {
      continue;
    }
    const placeId = state.memberId ? world.getPlace(state.memberId) : undefined;
    const snapshot = world.getSnapshot(placeId);
    const plans = state.memberId ? world.getPlansForMember(state.memberId) : [];
    const planRequests = state.memberId ? world.getPlanRequestsForMember(state.memberId) : [];
    socket.send(JSON.stringify({ type: "presence", ...snapshot, plans, planRequests }));
  }
}

wss.on("connection", (socket) => {
  clients.set(socket, { memberId: null });

  socket.on("message", (raw) => {
    let envelope: ClientEnvelope;
    try {
      envelope = JSON.parse(String(raw)) as ClientEnvelope;
    } catch {
      socket.send(JSON.stringify({ ok: false, message: "Invalid JSON." }));
      return;
    }

    const state = clients.get(socket)!;
    const handled = world.handle(state.memberId, envelope);
    state.memberId = handled.memberId;
    socket.send(JSON.stringify(handled.result));

    if (handled.result.ok) {
      const intention = envelope.intention as Intention;
      if (intention.kind === "tableChat" && typeof handled.result.data === "object" && handled.result.data !== null) {
        const data = handled.result.data as { tableId?: string };
        const tableId = data.tableId;
        if (tableId) {
          const message = world.getSnapshot().members
            .find((member) => member.id === state.memberId);
          const text = intention.kind === "tableChat" ? intention.text : "";
          const chatPayload = JSON.stringify({
            type: "chat",
            tableId,
            memberId: state.memberId,
            text,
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
    }
  });

  socket.on("close", () => {
    const state = clients.get(socket);
    if (state?.memberId) {
      world.disconnect(state.memberId);
      broadcastPresence();
    }
    clients.delete(socket);
  });
});

console.log(`Axis Commons local server listening on ws://${host}:${port}`);