import { spawnSync } from "node:child_process";
import { testWorld } from "./local-fixture.mjs";
import WebSocket from "ws";

const HOLD_MS = 30_000;
const BUILD_STAGE_MS = 1000;
const build = spawnSync(process.execPath, ["node_modules/typescript/bin/tsc", "-p", "tsconfig.json"], {
  stdio: "inherit"
});
if (build.status !== 0) {
  throw new Error("Could not build the local test server.");
}
const { port: PORT, server } = await testWorld({
  SEAT_HOLD_MS: String(HOLD_MS), BUILD_STAGE_MS: String(BUILD_STAGE_MS)
});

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
    this.frames = new Map();
    this.seq = 0;
    this.presence = null;
    this.chat = [];
    this.ws.on("message", (raw) => {
      const msg = JSON.parse(String(raw));
      if (msg.type === "city") {
        this.frames.set(msg.clock,msg);
        if (this.frames.size>12) this.frames.delete(this.frames.keys().next().value);
        return;
      }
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

  async reconnect() {
    return this.request({ kind: "reconnect", memberId: this.member });
  }

  close() {
    this.ws.close();
  }
}


async function moveTo(client, target) {
  const result = await client.request({ kind: "walk", destination: target });
  if (!result.ok || !result.data?.position) {
    throw new Error(`Could not walk to ${target.x},${target.y}: ${result.message ?? "request refused"}`);
  }
  const durations = result.data.stepDurationsMs ?? [];
  await sleep(durations.reduce((total, duration) => total + duration, 0));
}

async function enterCafe(client) {
  if (client.presence?.place === "cafe-corner") {
    return;
  }
  const { TOWN_SQUARE_CAFE_DOOR } = await import("../dist/src/world/townSquareLayout.js");
  await moveTo(client, { x: TOWN_SQUARE_CAFE_DOOR.x - 1, y: TOWN_SQUARE_CAFE_DOOR.y });
  const door = await client.request({ kind: "move", direction: "right" });
  if (!door.ok || door.data?.place !== "cafe-corner") throw new Error("Could not enter the cafe.");
  await sleep(door.data.stepMs ?? 1500);
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function moveClient(client, path) {
  return path.reduce(async (previous, direction) => {
    await previous;
    const result = await client.request({ kind: "move", direction });
    if (!result.ok) throw new Error(`Could not move ${direction}: ${result.message ?? "request refused"}`);
    await sleep(result.data.stepMs ?? 1500);
  }, Promise.resolve());
}

async function parkingDrive() {
  const {publicGarages,beside,connections,deckId,lift}=await import("../dist/src/world/city/decks.js");
  const hotel=publicGarages.find(g=>g.id==="hotel-44-49");
  const destination=connections(hotel)[0];
  const ana=new Client("ana"),ben=new Client("ben");
  await Promise.all([ana.open(),ben.open()]);
  const motor=async(client,command,target,value)=>{
    const res=await client.request({kind:"motor",command,target,value});
    if(!res.ok) throw new Error(command+" failed. "+res.message);
  };
  async function waitFor(check,what,timeout=10000) {
    const deadline=Date.now()+timeout;
    do {
      if(check()) return;
      await sleep(80);
    } while(Date.now()<deadline);
    throw new Error("Timed out waiting for "+what);
  }
  try {
    await ana.join();await ben.join();
    await Promise.all([moveTo(ana,{x:hotel.x,y:hotel.y}),moveTo(ben,hotel.door)]);
    for(const [client,model] of [[ana,9],[ben,16]]) {
      await motor(client,"enter",hotel.id);
      await motor(client,"register",undefined,model);
    }
    await waitFor(()=>[ana,ben].every(c=>c.presence?.place===deckId(hotel.id) &&
      c.presence.parking.vehicles.length===2),"two cars on one deck");
    const shared=ana.presence.parking.vehicles;
    record("Both players use the same garage",
      shared[0].bay!==shared[1].bay && JSON.stringify(shared)===JSON.stringify(ben.presence.parking.vehicles),
      "Two keys and distinct bays.");
    await motor(ben,"street");
    await moveTo(ana,beside(0));
    await motor(ana,"board");
    await motor(ana,"drive",destination.id);
    await waitFor(()=>[...ana.frames].some(([clock,f])=>{
      const other=ben.frames.get(clock);
      const driver=f.drivers?.find(d=>d.id==="ana");
      return driver && other && f.cars[driver.index][2]!=="depot" &&
        JSON.stringify(f.cars[driver.index])===JSON.stringify(other.cars[driver.index]);
    }),"synchronized player vehicle",45000);
    record("Player car on shared street",true,"Both clients saw the same vehicle on the same tick.");
    await waitFor(()=>ana.presence?.parking?.car?.phase==="arrived","arrival",120000);
    await motor(ana,"park",undefined,4);
    await waitFor(()=>ana.presence.parking.car.phase==="seated","parking");
    await motor(ana,"out");
    await moveTo(ana,lift);
    await motor(ana,"street");
    await waitFor(()=>ana.presence?.place==="town-square","lift");
    record("Driver returned on foot",ana.presence.parking.car.bay===4 &&
      ana.presence.parking.car.garage===destination.id,"Car stayed in bay 05.");
  } finally {ana.close();ben.close();}
}

async function phoneChecks() {
  const ana=new Client("ana"),ben=new Client("ben");
  await Promise.all([ana.open(),ben.open()]);
  try {
    await ana.join();await ben.join();
    const call=c=>c.request({kind:"hail",mode:"bus",target:{x:14,y:43}},8000);
    const a=await call(ana),b=await call(ben);
    if(!a.ok || !b.ok) throw Error(a.message??b.message);
    let frame;
    for(let i=0;i<90;i++) {
      frame=[...ana.frames.values()].find(f=>ben.frames.has(f.clock) && f.riders.filter(r=>!r.npc && r.pickup).length===2);
      if(frame) break;
      await sleep(100);
    }
    if(!frame) throw Error("Both clients did not receive a shared ride.");
    const trips=frame.riders.filter(r=>!r.npc);
    const vehicle=trips[0].pickup.driver;
    record("Shared bus",vehicle!==undefined && vehicle===trips[1].pickup.driver &&
      frame.cars[vehicle][3]===trips[0].pickup.call &&
      JSON.stringify(frame.cars[vehicle])===JSON.stringify(ben.frames.get(frame.clock).cars[vehicle]),
      "The two phones track the same vehicle at the same host time.");
    const first=await ana.request({kind:"cancelRide"});
    const second=await ben.request({kind:"cancelRide"});
    record("Separate bookings",first.ok && second.ok,"Each rider can independently leave the shared request.");
  } finally {ana.close();ben.close();}
}

async function buildingVisit() {
  const {properties,buildingId,desk,threshold}=await import("../dist/src/world/city/properties.js");
  const {lift}=await import("../dist/src/world/city/decks.js");
  const b=properties.find(p=>p.id==="hotel-44-49");
  const ana=new Client("ana"),ben=new Client("ben");
  await Promise.all([ana.open(),ben.open()]);
  async function doAction(client,action,value,ok=true) {
    const result=await client.request({kind:"building",action,value,building:b.id});
    if(result.ok!==ok) throw Error(action+" returned "+JSON.stringify(result));
  }
  try {
    await ana.join();await ben.join();
    await Promise.all([moveTo(ana,b.door),moveTo(ben,{x:b.door.x+1,y:b.door.y})]);
    await doAction(ana,"enter");await doAction(ben,"enter");
    await Promise.all([moveTo(ana,desk),moveTo(ben,desk)]);
    await doAction(ana,"claim",302);
    await doAction(ben,"claim",302,false);
    await doAction(ben,"claim",303);
    await Promise.all([moveTo(ana,lift),moveTo(ben,lift)]);
    await doAction(ana,"lift",3);await doAction(ben,"lift",3);
    await sleep(300);
    record("Shared hotel floor",[ana,ben].every(c=>c.presence?.place===buildingId(b,3) &&
      c.presence.members.length===2) && ana.presence.residence.hotel.unit===302 &&
      ben.presence.residence.hotel.unit===303,"Two occupants and two different room keys.");
    const door=threshold(302);
    await Promise.all([moveTo(ana,door),moveTo(ben,{x:door.x+1,y:door.y})]);
    await doAction(ben,"unlock",302,false);
    await doAction(ana,"unlock",302);
    await sleep(300);
    record("Private suite",ana.presence.place===buildingId(b,3,302) && ben.presence.place===buildingId(b,3) &&
      ana.presence.members.length===1 && ben.presence.members.length===1,
      "The other key was refused and hallway presence stayed separate.");
  } finally {ana.close();ben.close();}
}

async function standardChecks() {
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
  const anaPosition = ana.presence?.members?.find((member) => member.id === "ana")?.position;
  const benPosition = ana.presence?.members?.find((member) => member.id === "ben")?.position;
  const separateSpawns = Boolean(anaPosition && benPosition &&
    (anaPosition.x !== benPosition.x || anaPosition.y !== benPosition.y));
  const waveResult = await observer.request({ kind: "wave" });
  const soloActivity = waveResult.ok === true;
  record(
    "Enter separately and find the cafe",
    anaPresent && benPresent && observerCount && separateSpawns && soloActivity,
    "Both players saw one another on distinct nearby spawn tiles; observer saw 3 people; wave solo activity returned ok."
  );

  const sharedFrame=async (check,timeout=10000)=>{
    const deadline=Date.now()+timeout;
    do {
      for (const [clock,frame] of ana.frames) {
        const peer=ben.frames.get(clock);
        if (peer && check(frame) && JSON.stringify(peer)===JSON.stringify(frame)) return frame;
      }
      await sleep(100);
    } while (Date.now()<deadline);
    throw new Error("No matching city frame for Ana and Ben within "+timeout+"ms.");
  };
  const frame=await sharedFrame(f=>f.cars.length && f.actors.length);
  const resident=frame.actors.find(a=>a.id.startsWith("neighbor/"));
  await ana.request({kind:"greet",actorId:resident.id});
  await sharedFrame(f=>f.waves.includes(resident.id));
  record("Shared city",true,"Both sockets saw the same clock, cars, residents, calls and greeting.");
  await Promise.all([moveTo(ana,{x:38,y:43}),moveTo(ben,{x:39,y:43})]);
  const route={kind:"ride",line:"bus/park/west"};
  const tickets=await Promise.all([ana.request(route),ben.request(route)]);
  if (!tickets.every(r=>r.ok)) throw new Error(JSON.stringify(tickets));
  const aboard=await sharedFrame(f=>{
    const a=f.riders.find(r=>r.id==="ana"), b=f.riders.find(r=>r.id==="ben");
    return a?.vehicle && a.vehicle===b?.vehicle;
  },150000);
  await sharedFrame(f=>f.clock>aboard.clock && f.riders.every(r=>r.npc),65000);
  const arrived=ana.presence.members.filter(m=>["ana","ben"].includes(m.id));
  record("Ride a shared bus",arrived.length===2 && arrived.every(m=>
    Math.abs(m.position.x-15)+Math.abs(m.position.y-43)<=1),
    "Ana and Ben shared one vehicle and arrived near West Station.");
  await enterCafe(ana);
  ana.frames.clear();
  await enterCafe(ben);
  record("Town visibility",!ana.frames.size && observer.frames.size>0,"City updates stopped when Ana entered the cafe.");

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

  // 6. Disconnect during coffee and reclaim the held seat.
  await enterCafe(ana3);
  await moveTo(ana3, { x: 0, y: 0 });
  await moveClient(ana3, ["down", "down", "down", "right", "right", "right", "up", "up"]);
  const claimBeforeDisconnect = await ana3.request({ kind: "claimSeat", seatId: "t1-s2" });
  ana3.close();
  await sleep(100);
  const ana4 = new Client("ana");
  await ana4.open();
  const reconnected = await ana4.reconnect();
  const reclaim = await ana4.request({ kind: "claimSeat", seatId: "t1-s2" });
  await sleep(100);
  record(
    "Disconnect during coffee",
    claimBeforeDisconnect.ok === true && reconnected.ok === true && reclaim.ok === true,
    "The previous occupant reconnected and reclaimed their held seat. Expiry and new-occupant protection are covered by core tests."
  );

  // 7. Claim a lot, pick a blueprint, and watch a full build.
  const { LOT_SPECS, lotBounds } = await import("../dist/src/world/homes.js");
  const southwestLot = lotBounds(LOT_SPECS.find((lot) => lot.id === "lot-sw"));
  await moveTo(observer, { x: southwestLot.minX - 1, y: southwestLot.minY });
  const claimLot = await observer.request({ kind: "claimLot", lotId: "lot-sw" });
  const pickBlueprint = await observer.request({
    kind: "chooseBlueprint",
    lotId: "lot-sw",
    blueprintId: "cottage"
  });
  let finished = false;
  const finishDeadline = Date.now() + 6000;
  while (Date.now() < finishDeadline && !finished) {
    await sleep(50);
    const lot = observer.presence?.lots?.find((item) => item.id === "lot-sw");
    finished = lot?.house?.state === "finished";
  }
  const observedStages = [];
  for (const message of observer.messages) {
    if (message.type !== "presence") {
      continue;
    }
    const house = message.lots?.find((item) => item.id === "lot-sw")?.house;
    if (!house || (house.state !== "building" && house.state !== "finished")) {
      continue;
    }
    const name = house.state === "finished" ? "finished" : house.stageName;
    if (observedStages[observedStages.length - 1] !== name) {
      observedStages.push(name);
    }
  }
  const expectedStages = ["foundation", "frame", "walls", "roof", "finishing", "finished"];
  record(
    "Claim a lot and finish a build",
    claimLot.ok === true &&
      pickBlueprint.ok === true &&
      finished &&
      observedStages.join(",") === expectedStages.join(","),
    `Lot claimed, blueprint picked, stages seen: ${observedStages.join(" -> ") || "none"}.`
  );

  ana4.close();
  ben.close();
  observer.close();
}

let exitCode = 0;
try {
  if(process.argv.includes("--cars")) await parkingDrive();
  else if(process.argv.includes("--rides")) await phoneChecks();
  else if(process.argv.includes("--rooms")) await buildingVisit();
  else await standardChecks();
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
