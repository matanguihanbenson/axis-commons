import { WebSocketServer } from "ws";
import { createTestWorld } from "./world/factory.js";
import type { ClientEnvelope } from "./protocol.js";

const port = Number(process.env.PORT ?? 8080);
const host = "127.0.0.1";
const { world } = createTestWorld();

const wss = new WebSocketServer({ host, port });

wss.on("connection", (socket) => {
  let memberId: string | null = null;

  socket.on("message", (raw) => {
    let envelope: ClientEnvelope;
    try {
      envelope = JSON.parse(String(raw)) as ClientEnvelope;
    } catch {
      socket.send(JSON.stringify({ ok: false, message: "Invalid JSON." }));
      return;
    }

    const handled = world.handle(memberId, envelope);
    memberId = handled.memberId;
    socket.send(JSON.stringify(handled.result));
  });

  socket.on("close", () => {
    if (memberId !== null) {
      world.disconnect(memberId);
    }
  });
});

console.log(`Axis Commons local server listening on ws://${host}:${port}`);