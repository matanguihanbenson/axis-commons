import {readFileSync} from "node:fs";
import WebSocket from "ws";
import {storm} from "./storm.mjs";
import {pilotFixture,setup,enroll} from "./worker-fixture.mjs";

// Included only in the ephemeral, loopback-only workerd test bundle.
function instrument(ctx) {
  const m={start:Date.now(),sqlRead:0,sqlWrite:0,kvRead:0,kvWrite:0,scheduled:0,
    alarms:0,actions:0,http:0,ticks:0,simulated:0,bytes:0,packets:0,city:0,maxGap:0,largest:0};
  const storage=ctx.storage;
  const wrap=(obj,key,make)=>Object.defineProperty(obj,key,{value:make(obj[key].bind(obj)),configurable:true});
  let pending;
  const settle=()=>{
    if(pending) {
      m.sqlRead+=pending.rowsRead;
      m.sqlWrite+=pending.rowsWritten;
      pending=undefined;
    }
  };
  wrap(storage.sql,"exec",exec=>(...args)=>{
    settle();
    return pending=exec(...args);
  });
  for(const [obj,name,count] of [[storage.kv,"put","kvWrite"],[storage.kv,"get","kvRead"],[storage,"setAlarm","scheduled"]]) {
    wrap(obj,name,fn=>(...args)=>{m[count]++;return fn(...args);});
  }
  const encoder=new TextEncoder();
  const send=WebSocket.prototype.send;
  const previous=send.original??send;
  WebSocket.prototype.send=function(data) {
    const size=typeof data==="string"?encoder.encode(data).length:data.byteLength;
    m.packets++;m.bytes+=size;
    m.largest=Math.max(size,m.largest);
    if(typeof data!=="string" || data.startsWith('{"type":"city')) m.city++;
    previous.call(this,data);
  };
  WebSocket.prototype.send.original=previous;
  let last;
  const gaps=[];
  globalThis.meter={
    m,
    tick(dt,game) {
      const now=Date.now();
      if(last!==undefined) gaps.push(now-last);
      m.maxGap=Math.max(m.maxGap,now-(last??now));
      last=now;
      m.ticks++;m.simulated+=dt;
      m.residents=game.world.city?.residents.length;
      m.fleet=game.world.city?.fleet.length;
      m.regional=game.world.roads.motors.size;
    },
    snapshot(reset) {
      settle();
      const now=Date.now();
      const data={...m,seconds:(now-m.start)/1000,dbBytes:storage.sql.databaseSize};
      const ordered=gaps.slice().sort((a,b)=>a-b);
      data.p95=ordered[Math.ceil(.95*ordered.length)-1];
      data.median=ordered[Math.floor(ordered.length/2)];
      if(reset) {
        gaps.length=0;
        for(const k of Object.keys(m)) m[k]=0;
        m.start=now;last=undefined;
      }
      return Response.json(data);
    }
  };
}

const plugin={name:"night-load",setup(build) {
  build.onLoad({filter:/[\\/](climate|index|live)\.ts$/},({path})=>{
    if(!/[\\/](worker[\\/](live|index)|world[\\/]city[\\/]climate)\.ts$/.test(path)) return;
    let contents=readFileSync(path,"utf8");
    if(path.endsWith("climate.ts")) contents=storm(contents);
    else if(path.endsWith("live.ts")) contents=contents.replace("const changed=game.world.stepCity(elapsed);",
      "globalThis.meter.tick(elapsed,game); const changed=game.world.stepCity(elapsed);");
    else contents=contents.replace("super(ctx,env);","super(ctx,env); ("+instrument.toString()+")(ctx);")
      .replace("async fetch(req:Request) {",`async fetch(req:Request) {
        if(new URL(req.url).hostname==="meter.invalid") {
          globalThis.meter.m.ticking=this.live?.ticking??false;
          globalThis.meter.m.activeMs=this.budget?.meter.counters.activeMs;
          return globalThis.meter.snapshot(new URL(req.url).pathname==="/reset");
        }
        globalThis.meter.m.http++;`)
      .replace("this.live?.message(ws,raw);","globalThis.meter.m.actions++;this.live?.message(ws,raw);")
      .replace("this.next=Infinity;","globalThis.meter.m.alarms++;this.next=Infinity;");
    return {contents,loader:"ts"};
  });
}};

// Sample V8 in the local test Worker. This includes test instrumentation
// but excludes graphics memory, the browser and other workerd isolates.
async function sampleHeap(mf) {
  const url=await mf.getInspectorURL();
  const targets=await fetch("http://"+url.host+"/json").then(r=>r.json());
  const target=targets.find(t=>t.id?.includes("axis-commons") || t.title?.includes("axis-commons"));
  if(!target) throw Error("No game isolate found in "+targets.map(t=>t.title).join(", "));
  const address=new URL(target.webSocketDebuggerUrl);
  address.host=url.host;
  return new Promise((resolve,reject)=>{
    const socket=new WebSocket(address);
    const timer=setTimeout(()=>{socket.terminate();resolve();},3000);
    socket.once("error",reject);
    socket.once("open",()=>socket.send(JSON.stringify({id:1,method:"Runtime.getHeapUsage"})));
    socket.on("message",raw=>{
      const message=JSON.parse(raw);
      if(message.id!==1) return;
      clearTimeout(timer);
      socket.close();
      if(message.error) return reject(Error(message.error.message));
      resolve({target:target.title,...message.result});
    });
  });
}

export async function stormWorker(assets,inspect=false) {
  const {mf,origin,codes}=await pilotFixture({assets,open:true,inspect,plugins:[plugin]});
  try {
    await mf.ready;
    const namespace=await mf.getDurableObjectNamespace("PILOT");
    const stub=namespace.get(namespace.idFromName("invited-pilot-v1"));
    async function register(browser,i) {
      const page=await setup(browser,origin);
      const {cookie}=await enroll(page,i?"Dara":"Luna",codes[i]);
      return {page,cookie};
    }
    return {
      origin,register,close:()=>mf.dispose(),
      async open(browser,i) {
        const {page}=await register(browser,i);
        await page('document.getElementById("gateDone").click()');
        return page;
      },
      async sample(reset=false) {
        const response=await stub.fetch("https://meter.invalid/"+(reset?"reset":"read"));
        if(!response.ok) throw Error("Worker test counters not available");
        const data=await response.json();
        if(inspect) data.heap=await sampleHeap(mf).catch(e=>console.log("No heap sample",e.message));
        return data;
      }
    };
  } catch(error) {await mf.dispose();throw error;}
}
