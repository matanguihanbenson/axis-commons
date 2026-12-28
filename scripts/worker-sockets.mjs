// Measure a real SQLite-backed Worker separately from the two GPU contexts.
import {once} from "node:events";
import {setTimeout as wait} from "node:timers/promises";
import {writeFileSync} from "node:fs";
import assert from "node:assert/strict";
import WebSocket from "ws";
import {startBrowser,connect,until} from "./test-browser.mjs";
import {stormWorker} from "./worker-storm.mjs";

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
    let clock;
    ws.on("message",raw=>{
      const packet=JSON.parse(raw);
      if(packet.type==="city-delta") {
        assert.equal(clock,packet.base);
        stats.deltas++;
        clock=packet.clock;
      } else if(packet.type==="city") {
        stats.full++;
        clock=packet.clock;
      } else if(packet.ok===true) stats.accepted++;
      else if(packet.ok===false) stats.rejected++;
    });
    await once(ws,"open");
    const act=intention=>ws.send(JSON.stringify({seq:++stats.seq,actionId:crypto.randomUUID(),stream:"delta-v1",intention}));
    act({kind:"resume"});
    return {act,stats};
  }));
  await until(()=>clients.every(c=>c.stats.deltas>2),"both live city streams");
  const startup=await host.sample(true);
  console.log("Warmup",startup);
  const start=performance.now();
  // Alternate walks to exercise both intention validation and publication.
  let iteration=0;
  while(performance.now()-start<60000) {
    for(const [i,c] of clients.entries()) c.act({kind:"walk",destination:{x:38+i,y:iteration%2?43:41}});
    iteration++;
    await wait(1000);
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
  writeFileSync("dist/checks/worker-sockets.json",JSON.stringify(report,null,2));
  assert.ok(meter.ticks && meter.sqlRead && meter.actions && meter.city);
  assert.ok(players.every(p=>p.accepted>1 && !p.rejected && p.deltas>3));
  assert.equal(idle.ticks,0);
  console.log("Street timer stopped after both players left");
} finally {
  for(const ws of sockets) ws.terminate();
  if(browser) await browser.close();
  else if(instance?.child.exitCode===null) instance.child.kill();
  await host.close();
}
