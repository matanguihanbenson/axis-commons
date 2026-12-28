// Measure a real SQLite-backed Worker separately from the two GPU contexts.
import {once} from "node:events";
import {setTimeout as wait} from "node:timers/promises";
import {writeFileSync} from "node:fs";
import assert from "node:assert/strict";
import WebSocket from "ws";
import {startBrowser,connect,until} from "./test-browser.mjs";
import {stormWorker} from "./worker-storm.mjs";
import {restoreFrame} from "../dist/src/world/city/wire.js";
import {cityFleet} from "../dist/src/world/city/parking.js";
import {pilot} from "../dist/src/world/pilot.js";

const bus=process.argv.includes("--bus");
const fleet=bus?cityFleet():[];
function observeBus(frame,stats) {
  const riders=frame.riders.filter(r=>!r.npc && r.line==="bus/park/fair");
  if(riders.length!==2 || !riders[0].vehicle || riders[0].vehicle!==riders[1].vehicle) return;
  const id=riders[0].vehicle;
  const i=fleet.findIndex(v=>v.id===id);
  assert.ok(i>=0 && fleet[i].kind==="bus");
  const [x,y]=frame.cars[i];
  stats.boarded??={id,x,y,clock:frame.clock};
  const start=stats.boarded;
  assert.equal(id,start.id);
  if(Math.hypot(x-start.x,y-start.y)>1) stats.moving??={x,y,clock:frame.clock};
}

const host=await stormWorker(undefined,process.argv.includes("--heap"));
const sockets=[];
let instance,browser;
try {
  instance=startBrowser("ws-load-"+crypto.randomUUID());
  await until(instance.url,"test browser");
  browser=await connect(instance.url());
  const credentials=[];
  for(const i of [0,1]) credentials.push((await host.register(browser,i)).cookie);
  await browser.close();
  browser=undefined;
  const clients=await Promise.all(credentials.map(async cookie=>{
    const ws=new WebSocket(host.origin.replace("http:","ws:")+"/ws",{origin:host.origin,headers:{Cookie:cookie}});
    sockets.push(ws);
    const stats={seq:0,accepted:0,rejected:0,deltas:0,full:0};
    let clock,frame;
    ws.on("message",raw=>{
      if(raw.toString()==="pong") return;
      const packet=JSON.parse(raw);
      if(packet.type==="city-delta") {
        assert.equal(clock,packet.base);
        stats.deltas++;
        clock=packet.clock;
      } else if(packet.type==="city") {
        stats.full++;
        clock=packet.clock;
      } else if(packet.ok===true) {
        stats.accepted++;
        if(bus && packet.data?.path) {
          stats.arrival=packet.data.position;
          stats.walkMs=packet.data.stepDurationsMs.reduce((a,b)=>a+b,0);
        }
      }
      else if(packet.ok===false) {
        stats.rejected++;
        console.error(packet.message);
      }
      if(bus && (packet.type==="city" || packet.type==="city-delta")) {
        frame=packet.type==="city"?packet:restoreFrame(packet,frame);
        assert.ok(frame);
        observeBus(frame,stats);
      }
    });
    await once(ws,"open");
    const act=intention=>ws.send(JSON.stringify({seq:++stats.seq,actionId:crypto.randomUUID(),stream:"delta-v2",intention}));
    act({kind:"resume"});
    return {act,stats};
  }));
  await until(()=>clients.every(c=>c.stats.deltas>2),"both live city streams");
  const startup=await host.sample(true);
  console.log("Warmup",startup);
  const start=performance.now();
  if(bus) {
    const accepted=n=>clients.every(c=>{assert.equal(c.stats.rejected,0);return c.stats.accepted===n;});
    for(const [i,c] of clients.entries()) c.act({kind:"walk",destination:{x:38+i,y:43}});
    await until(()=>accepted(2),"walks to the park");
    for(const [i,c] of clients.entries()) {
      assert.deepEqual(c.stats.arrival,{x:38+i,y:43});
    }
    await wait(Math.max(...clients.map(c=>c.stats.walkMs))+200);
    for(const c of clients) c.act({kind:"ride",line:"bus/park/fair"});
    await until(()=>accepted(3),"both bookings");
    const heartbeat=setInterval(()=>{
      for(const ws of sockets) if(ws.readyState===WebSocket.OPEN) ws.send("ping");
    },pilot.heartbeatMs);
    try {
      await until(()=>clients.every(c=>c.stats.moving),"two riders on the same moving bus",180000);
    } finally {clearInterval(heartbeat);}
    assert.equal(clients[0].stats.boarded.id,clients[1].stats.boarded.id);
  } else {
    // Alternate walks to exercise both intention validation and publication.
    let iteration=0;
    while(performance.now()-start<60000) {
      for(const [i,c] of clients.entries()) c.act({kind:"walk",destination:{x:38+i,y:iteration%2?43:41}});
      iteration++;
      await wait(1000);
    }
  }
  const meter=await host.sample();
  const players=clients.map(c=>c.stats);
  console.log("Load",meter,players);
  await Promise.all(sockets.map(ws=>{const done=once(ws,"close");ws.close();return done;}));
  await wait(500);
  const ending=await host.sample(true);
  await wait(2000);
  const idle=await host.sample();
  const report={startup,meter,players,ending,idle};
  writeFileSync("dist/checks/worker-sockets"+(bus?"-bus":"")+".json",JSON.stringify(report,null,2));
  assert.ok(meter.ticks && meter.sqlRead && meter.actions && meter.city);
  assert.ok(players.every(p=>p.accepted>1 && !p.rejected && p.deltas>3));
  assert.equal(ending.ticking,false);
  assert.equal(idle.ticking,false);
  assert.equal(idle.ticks,0);
  assert.equal(idle.activeMs,ending.activeMs);
  assert.equal(idle.kvWrite,0);
  console.log("Street timer stopped after both players left");
} finally {
  for(const ws of sockets) ws.terminate();
  if(browser) await browser.close();
  else if(instance?.child.exitCode===null) instance.child.kill();
  await host.close();
}
