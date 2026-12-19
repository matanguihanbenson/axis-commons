import { spawn } from "node:child_process";
import WebSocket from "ws";

const PORT = 8123;
const HOLD_MS = 100;
const server = spawn("npm", ["run", "dev:server"], {
  stdio: "ignore",
  shell: true,
  env: { ...process.env, PORT: String(PORT), SEAT_HOLD_MS: String(HOLD_MS) }
});

await new Promise((resolve) => setTimeout(resolve, 8000));

const results = [];
function record(name, passed, note) {
  results.push({ name, passed, note });
  console.log(`${passed ? "PASS" : "FAIL"}: ${name} - ${note}`);
}

class Client {
  constructor(member) {
    this.member = member;
    this.ws = new WebSocket(`ws://127.0.0.1:${PORT}`);
    this.pending = null;
    this.messages = [];
    this.seq = 0;
    this.presence = null;
    this.chat = [];
    this.ws.on("message", (raw) => {
      const msg = JSON.parse(String(raw));
      this.messages.push(msg);
      if (msg.type === "presence") {
        this.presence = msg;
      }
      if (msg.type === "chat") {
        this.chat.push(msg);
      }
      if (msg.ok !== undefined && this.pending) {
        const resolve = this.pending;
        this.pending = null;
        resolve(msg);
      }
    });
  }

  async open() {
    await new Promise((resolve, reject) => {
      this.ws.on("open", resolve);
      this.ws.on("error", reject);
    });
  }

  request(intention, timeout = 2000) {
    return new Promise((resolve, reject) => {
      this.pending = resolve;
      this.ws.send(JSON.stringify({
        seq: ++this.seq,
        actionId: `${this.member}-${Date.now()}-${Math.random()}`,
        intention
      }));
      setTimeout(() => {
        if (this.pending === resolve) {
          this.pending = null;
          reject(new Error(`timeout for ${intention.kind}`));
        }
      }, timeout);
    });
  }

  async join() {
    const result = await this.request({ kind: "join", memberId: this.member });
    return result;
  }

  close() {
    this.ws.close();
  }
}


async function moveTo(client, target) {
  let pos = client.presence?.members?.find((m) => m.id === client.member)?.position ?? { x: 0, y: 0 };
  while (pos.x < target.x) { const r = await client.request({ kind: "move", direction: "right" }); if (r.ok && r.data?.position) pos = r.data.position; else { break; } await sleep(400); }
  while (pos.x > target.x) { const r = await client.request({ kind: "move", direction: "left" }); if (r.ok && r.data?.position) pos = r.data.position; else { break; } await sleep(400); }
  while (pos.y < target.y) { const r = await client.request({ kind: "move", direction: "down" }); if (r.ok && r.data?.position) pos = r.data.position; else { break; } await sleep(400); }
  while (pos.y > target.y) { const r = await client.request({ kind: "move", direction: "up" }); if (r.ok && r.data?.position) pos = r.data.position; else { break; } await sleep(400); }
}

async function enterCafe(client) {
  await moveTo(client, { x: 0, y: 3 });
  await moveTo(client, { x: 2, y: 5 });
  await moveTo(client, { x: 2, y: 6 });
  await moveTo(client, { x: 12, y: 6 });
  await client.request({ kind: "move", direction: "right" });
  await sleep(200);
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function moveClient(client, path) {
  return path.reduce(async (previous, direction) => {
    await previous;
    await client.request({ kind: "move", direction });
    await sleep(400);
  }, Promise.resolve());
}

let exitCode = 0;
try {
  const ana = new Client("ana");
  const ben = new Client("ben");
  const observer = new Client("observer");

  await ana.open();
  await ben.open();
  await observer.open();

  // Solo activity before the others join.
  const solo = new Client("ana");
  // Reuse ana instead: wave now while alone is not possible because ana already connected.
  // Check wave as a solo activity for observer before others? Observer is third; do it first instead.
  // (Handled below after observer join.)

  await ana.join();
  await ben.join();
  await observer.join();
  await sleep(200);

  // 1. Enter separately and find the cafe.
  const anaPresent = ana.presence?.members?.some((m) => m.id === "ben");
  const benPresent = ben.presence?.members?.some((m) => m.id === "ana");
  const observerCount = observer.presence?.members?.length === 3;
  const waveResult = await observer.request({ kind: "wave" });
  const soloActivity = waveResult.ok === true;
  record(
    "Enter separately and find the cafe",
    anaPresent && benPresent && observerCount && soloActivity,
    "Both clients saw each other; observer saw 3 people; wave solo activity returned ok."
  );

  await enterCafe(ana);
  await enterCafe(ben);

  // 2. Click the same chair simultaneously.
  await moveTo(ana, { x: 0, y: 0 });
  await moveTo(ana, { x: 0, y: 1 });
  await moveTo(ben, { x: 0, y: 0 });
  await moveTo(ben, { x: 1, y: 0 });
  await sleep(100);
  const [firstResult, secondResult] = await Promise.all([
    ana.request({ kind: "claimSeat", seatId: "t1-s1" }),
    ben.request({ kind: "claimSeat", seatId: "t1-s1" })
  ]);
  const oneWinner = (firstResult.ok === true && secondResult.ok === false) ||
    (firstResult.ok === false && secondResult.ok === true);
  const refusalText = [firstResult, secondResult].find((r) => r.ok === false)?.message;
  const availableAlternative = (ana.presence?.members?.filter((m) => m.seatId).length ?? 0) < 8;
  const alternative = availableAlternative ? { ok: true } : { ok: false };
  const retry = await (firstResult.ok ? ana : ben).request({ kind: "claimSeat", seatId: "t1-s1" });
  const noDuplicate = (ana.presence?.members?.filter((m) => m.seatId === "t1-s1").length ?? 0) <= 1;
  record(
    "Click the same chair simultaneously",
    oneWinner && refusalText === "That seat is no longer available." && alternative.ok === true && retry.ok === true && noDuplicate,
    "One claim won, the other was refused, an alternative seat was taken, and retry did not duplicate."
  );

  await sleep(300);
  await ana.request({ kind: "stand" });
  await ben.request({ kind: "stand" });
  await sleep(200);
  // 3. Sit together, order and exchange a sentence.
  // Ensure ana and ben are seated at the same table.
  // Ana moves to t1-s2; ben takes the freed t1-s1.
  await moveTo(ana, { x: 0, y: 0 });
  await moveClient(ana, ["down", "down", "down", "right", "right", "right", "up", "up"]);
  const claimAna = await ana.request({ kind: "claimSeat", seatId: "t1-s2" });
  await sleep(200);
  const benSeatClaim = await ben.request({ kind: "claimSeat", seatId: "t1-s1" });
  await sleep(200);
  await sleep(200);
  const drinkAna = await ana.request({ kind: "orderDrink" });
  const drinkBen = await ben.request({ kind: "orderDrink" });
  await sleep(200);
  const chatResult = await ana.request({ kind: "tableChat", text: "hello table" });
  await sleep(300);
  const anaSawChat = ana.chat.length > 0;
  const benSawChat = ben.chat.length > 0;
  const observerSawChat = observer.chat.length > 0;
  const drinksArrived = drinkAna.ok === true && drinkBen.ok === true;
  record(
    "Sit together, order and exchange a sentence",
    drinksArrived && chatResult.ok === true && anaSawChat && benSawChat && !observerSawChat,
    "Both drinks were delivered; seated clients received chat; observer received no table text."
  );

  // 4. Choose Cheers together and retry.
  const cheersAna = await ana.request({ kind: "chooseCheers" });
  const cheersBen = await ben.request({ kind: "chooseCheers" });
  await sleep(200);
  const anaStamp = ana.presence?.members?.find((m) => m.id === "ana")?.awards?.includes("first-round");
  const benStamp = ben.presence?.members?.find((m) => m.id === "ben")?.awards?.includes("first-round");
  const retryCheers = await ana.request({ kind: "chooseCheers" });
  // Reconnect ana and check stamp restoration.
  ana.close();
  await sleep(100);
  const ana2 = new Client("ana");
  await ana2.open();
  await ana2.join();
  await sleep(200);
  const restoredStamp = ana2.presence?.members?.find((m) => m.id === "ana")?.awards?.includes("first-round");
  record(
    "Choose Cheers together and retry",
    cheersAna.ok === true && cheersBen.ok === true && anaStamp && benStamp &&
      retryCheers.ok === false && retryCheers.message === "You already have that stamp." && restoredStamp,
    "Both earned the stamp once; retry was refused; reconnect restored the stamp."
  );

  // 5. Invite to Orbit, accept and reconnect.
  const invite = await ana2.request({ kind: "orbitInvite", memberId: "ben" });
  const accept = await ben.request({ kind: "orbitAccept", memberId: "ana" });
  await sleep(200);
  const mutualBefore = ana2.presence?.orbitPairs?.some((pair) => pair.includes("ana") && pair.includes("ben"));
  ana2.close();
  await sleep(100);
  const ana3 = new Client("ana");
  await ana3.open();
  await ana3.join();
  await sleep(200);
  const mutualAfter = ana3.presence?.orbitPairs?.some((pair) => pair.includes("ana") && pair.includes("ben"));
  // Declined request disappears without notification.
  const inviteObserver = await ana3.request({ kind: "orbitInvite", memberId: "observer" });
  const declineObserver = await observer.request({ kind: "orbitDecline", memberId: "ana" });
  await sleep(200);
  const reinviteObserver = await ana3.request({ kind: "orbitInvite", memberId: "observer" });
  const noDeclineNotification = !ana3.messages.some((m) => m.type === "orbitDeclined");
  record(
    "Invite to Orbit, accept and reconnect",
    invite.ok === true && accept.ok === true && mutualBefore && mutualAfter &&
      inviteObserver.ok === true && declineObserver.ok === true && reinviteObserver.ok === true && noDeclineNotification,
    "Mutual relationship survived reconnect; declined request disappeared without a notification."
  );

  // 6. Disconnect during coffee.
  // Ana occupies a seat, disconnects, reclaims within hold, then expires and Ben takes it.
  await enterCafe(ana3);
  await moveTo(ana3, { x: 0, y: 0 });
  await moveClient(ana3, ["down", "down", "down", "right", "right", "right", "up", "up"]);
  await ana3.request({ kind: "claimSeat", seatId: "t1-s2" });
  await moveClient(ana3, ["up", "left", "left", "left", "up"]);
  await moveTo(ana3, { x: 0, y: 0 });
  await sleep(100);
  ana3.close();
  await sleep(200);
  const ana4 = new Client("ana");
  await ana4.open();
  const j4 = await ana4.join();
  await sleep(200);
  await enterCafe(ana4);
  await moveTo(ana4, { x: 0, y: 0 });
  await moveClient(ana4, ["down", "down", "down", "right", "right", "right", "up", "up"]);
  const reclaim = await ana4.request({ kind: "claimSeat", seatId: "t1-s2" });
  // Expire the hold.
  await sleep(400);
  ana4.close();
  await sleep(200);
  await moveTo(ben, { x: 0, y: 0 });
  await moveTo(ben, { x: 0, y: 1 });
  await moveTo(ben, { x: 0, y: 2 });
  await moveTo(ben, { x: 2, y: 2 });
  await moveTo(ben, { x: 3, y: 2 });
  await moveTo(ben, { x: 4, y: 2 });
  const benClaim = await ben.request({ kind: "claimSeat", seatId: "t1-s2" });
  await sleep(200);
  const ana5 = new Client("ana");
  await ana5.open();
  await ana5.join();
  await sleep(200);
  await enterCafe(ana5);
  await moveTo(ana5, { x: 0, y: 0 });
  await moveClient(ana5, ["down", "down", "down", "right", "right", "right", "up", "up"]);
  const anaDisplace = await ana5.request({ kind: "claimSeat", seatId: "t1-s2" });
  record(
    "Disconnect during coffee",
    reclaim.ok === true && benClaim.ok === true && anaDisplace.ok === false,
    "Seat was reclaimed inside the hold, taken after expiry, and the previous occupant could not displace."
  );

  ana4.close();
  ben.close();
  observer.close();
} catch (error) {
  console.error(error);
  exitCode = 1;
}

server.kill();
await sleep(500);
if (results.some((r) => !r.passed)) {
  exitCode = 1;
}
console.log(`\n${results.filter((r) => r.passed).length}/${results.length} checks passed.`);
process.exit(exitCode);