// npm run build && node scripts/two-player-fps.mjs [--rain] [--ride-only] [--bundle] [--before] [--profile] [--islands] [--sampled]
// Isolated Vite and world processes; no probes or clock controls ship in the game.
import { spawn } from "node:child_process";
import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { setTimeout as wait } from "node:timers/promises";
import { build, createServer, preview } from "vite";
import WebSocket from "ws";
import { testWorld } from "./local-fixture.mjs";

import {roundTrip} from "./island-playtest.mjs";
const islands=process.argv.includes("--islands");
const rideOnly=process.argv.includes("--ride-only");
const bundled=process.argv.includes("--bundle");
const profiling=process.argv.includes("--profile");
const rain=process.argv.includes("--rain");
const label=(islands?"islands-":rideOnly?"bus-":"")+(bundled?"bundle-":"")+(profiling?"profile-":"")+(process.argv.includes("--before")?"before":"after")+"-"+(rain?"rain":"day");
const profile=resolve("dist/checks/fps-browser");
const chromePath=process.env.CHROME_PATH || "C:/Users/werk/AppData/Local/ms-playwright/chromium-1243/chrome-win64/chrome.exe";
const results={label,viewport:[1280,800],graphics:[],samples:[]};
const errors=[];
async function until(test,message,timeout=90000) {
  const end=Date.now()+timeout;
  while(Date.now()<end) {
    if(errors.length) throw Error(errors.join("\n"));
    if(await test()) return;
    await wait(160);
  }
  throw Error("Timed out waiting for "+message);
}

function startBrowser() {
  const child=spawn(chromePath,["--headless=new","--enable-gpu","--enable-unsafe-swiftshader","--no-first-run","--disable-extensions",
    "--disable-background-timer-throttling","--disable-backgrounding-occluded-windows","--disable-renderer-backgrounding",
    "--remote-debugging-port=0","--user-data-dir="+profile,"--window-size=1280,800","about:blank"],
    {stdio:["ignore","ignore","pipe"],windowsHide:true});
  let url="";
  child.stderr.on("data",b=>{url ||= b.toString().match(/DevTools listening on (ws:\/\/\S+)/)?.[1]??"";});
  child.on("error",err=>errors.push(err.message));
  return {child,url:()=>url};
}

async function connect(url) {
  const ws=new WebSocket(url);
  await new Promise((yes,no)=>ws.once("open",yes).once("error",no));
  const waiting=new Map();
  ws.on("message",data=>{
    const msg=JSON.parse(data);
    if(msg.method==="Runtime.consoleAPICalled" && msg.params.type==="error") console.error(msg.params.args[0]?.description??msg.params.args[0]?.value);
    if(msg.method==="Runtime.exceptionThrown") errors.push(msg.params.exceptionDetails.exception?.description??"Script error");
    const op=waiting.get(msg.id);
    if(op) {
      waiting.delete(msg.id);
      clearTimeout(op.timer);
      if(msg.error) op.no(Error(msg.error.message));else op.yes(msg.result);
    }
  });
  ws.once("close",()=>{
    for(const op of waiting.values()) {clearTimeout(op.timer);op.no(Error("Test browser closed"));}
    waiting.clear();
  });
  let id=0;
  function send(method,params={},sessionId) {
    return new Promise((yes,no)=>{
      const key=++id;
      const timer=setTimeout(()=>no(Error("No response from "+method)),120000);
      waiting.set(key,{yes,no,timer});
      ws.send(JSON.stringify({id:key,method,params,sessionId}));
    });
  }
  async function open(member,origin) {
    const targetId=
      (await send("Target.createTarget",{url:"about:blank",newWindow:true})).targetId;
    const {sessionId}=await send("Target.attachToTarget",{targetId,flatten:true});
    const call=(name,params)=>send(name,params,sessionId);
    await call("Runtime.enable");
    await call("Network.enable");
    await call("Network.setCacheDisabled",{cacheDisabled:true});
    await call("Emulation.setDeviceMetricsOverride",{width:1280,height:800,mobile:false,deviceScaleFactor:1});
    await call("Page.navigate",{url:origin+"?member="+member});
    const evaluate=async expression=>{
      const r=await call("Runtime.evaluate",{expression,returnByValue:true,awaitPromise:true});
      if(r.exceptionDetails) throw Error(member+" "+r.exceptionDetails.exception.description);
      return r.result.value;
    };
    evaluate.profile=async start=>{
      if(start) {
        await call("Profiler.enable");
        return call("Profiler.start");
      }
      const {profile}=await call("Profiler.stop");
      await call("Profiler.disable");
      const counts=new Map();
      for(const {callFrame:f,hitCount} of profile.nodes) {
        const name=(f.functionName||"(anonymous)")+" "+f.url.split("/").at(-1).split("?")[0]+":"+(f.lineNumber+1);
        counts.set(name,(counts.get(name)??0)+hitCount);
      }
      return [...counts.entries()].sort((a,b)=>b[1]-a[1]).slice(0,20);
    };
    evaluate.capture=async path=>writeFileSync(path,Buffer.from((await call("Page.captureScreenshot",{format:"png"})).data,"base64"));
    return evaluate;
  }
  return {open,close:async()=>{
    if(ws.readyState===WebSocket.OPEN) await send("Browser.close").catch(()=>{});
    ws.close();
  }};
}

function inject(source) {
  // Only the isolated benchmark may select test identities in a bundle.
  // The regular production build keeps its fixed identity.
  if(bundled) {
    const localIdentity='const memberId = import.meta.env.PROD ? "ana" :';
    if(!source.includes(localIdentity)) throw Error("Could not identify the local test member selection");
    source=source.replace(localIdentity,"const memberId =");
  }
  const hook="app.ticker.add(() => drawFrame(performance.now()));";
  if(!source.includes(hook)) throw Error("Could not locate game ticker");
  return source.replace(hook,hook+`
    let row,log=[],started=0;
    app.ticker.add(()=>{started=performance.now()},undefined,100);
    const gl=app.renderer.gl;
    const metrics={};
    if(${profiling}) {
      let scene=0,draws=0,triangles=0,uploads=0,binds=0,glMs=0;
      for(const method of ["drawElements","drawArrays","texImage2D","texSubImage2D","bindTexture","bufferSubData","bufferData"]) {
        if(!gl) break;
        const fn=gl[method].bind(gl);
        gl[method]=(...args)=>{
          if(method.startsWith("draw")) {draws++; triangles+=(method==="drawElements"?args[1]:args[2])/3;}
          if(method.startsWith("tex")) uploads++;
          if(method==="bindTexture") binds++;
          const at=performance.now();
          const result=fn(...args);
          glMs+=performance.now()-at;
          return result;
        };
      }
      app.ticker.add(()=>{
        window.frameTimes={};
        draws=triangles=uploads=binds=glMs=0;
      },undefined,90);
      for(const [obj,key] of [[town,"update"],[rail,"update"],[people,"traffic"],[cityStream,"sample"],[phone,"update"]]) {
        const run=obj[key].bind(obj);
        obj[key]=(...args)=>{
          const at=performance.now(),result=run(...args);
          window.frameTimes[obj===rail?"rail":obj===phone?"phone":key]=performance.now()-at;
          return result;
        };
      }
      app.ticker.add(()=>{scene=performance.now()-started},undefined,-5);
      app.ticker.add(()=>{
        Object.assign(metrics,window.frameTimes,{scene,draws,triangles,uploads,binds,glMs,
          draw:performance.now()-started-scene,heap:performance.memory?.usedJSHeapSize/1e6});
      },undefined,-90);
    }
    const ext=gl?.getExtension("WEBGL_debug_renderer_info");
    window.probe={
      graphics:ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):app.renderer.constructor.name,
      cap:n=>{app.ticker.maxFPS=n;},walk:walkTo,voyage:send,trip:()=>send({kind:"ride",line:"bus/park/fair"}),
      zoom:(sign)=>document.getElementById(sign>0?"closer":"wider").click(),
      pause:()=>app.stop(),resume:()=>app.start(),read:()=>row, take:()=>{const result=log;log=[];return result}
    };
    app.ticker.add(()=>{
      const frame=window.probe.city;
      if(!frame) return;
      const p=here(),trip=frame.riders.find(v=>v.id===memberId && !v.npc);
      const vehicle=trip?.vehicle && people.vehicle(trip.vehicle,frame);
      const at=performance.now(),j=frame.journey;
      row={...metrics,at,submit:at-started,x:j?.x??vehicle?.x??p.x,y:j?.y??vehicle?.y??p.y,clock:frame.clock,
        stage:j?.stage,place:currentPlace,u:j?.u,
        members:members.length,visible:!document.hidden,scale:camera?.scale,ride:trip?.vehicle||"",
        pending:!!trip,booking:trip?.line,driver:trip && !trip.vehicle?frame.calls.find(c=>c.kind==="bus" && c.at===39)?.vehicle:undefined,refusal:refusalsEl.textContent,weather:document.getElementById("almanac").textContent};
      if(${islands}) log.push({at,clock:row.clock,stage:row.stage,visible:row.visible,weather:row.weather});
      else if(log.length<5000) log.push(row);
    },undefined,-100);
  `).replace("const crossing=passage.render(", "if(window.probe) window.probe.city=sample; const crossing=passage.render(")
    .replace("if(free) {camera.x=free.x;camera.y=free.y;}",`
      if(free) {camera.x=free.x;camera.y=free.y;}
      if(window.probe?.inspect && !riding) {
        const focus=projectWorldPoint(window.probe.inspect,projectionHeight);
        camera.x=focus.x;camera.y=focus.y;
      }`);
}

function stats(log,phase,member) {
  const gaps=log.slice(1).map((r,i)=>r.at-log[i].at).sort((a,b)=>a-b);
  if(gaps.length<2 || log.some(r=>r.members<2 || !r.visible || (rain && !/Night.*Rain/.test(r.weather))))
    throw Error("Invalid sample "+phase+" "+JSON.stringify(log.at(-1)));
  const first=log[0],last=log.at(-1),dt=last.at-first.at;
  const distance=log.slice(1).reduce((s,r,i)=>s+Math.hypot(r.x-log[i].x,r.y-log[i].y),0);
  const scale=log.map(r=>r.scale);
  const round=n=>Math.round(n*10)/10;
  const row={phase,member,seconds:round(dt/1000),fps:round(gaps.length*1000/dt),
    medianSubmitMs:round(log.map(r=>r.submit).sort((a,b)=>a-b)[Math.floor(log.length/2)]),
    p95ms:round(gaps[Math.ceil(.95*gaps.length)-1]),worstMs:round(gaps.at(-1)),
    over33ms:gaps.filter(g=>g>1000/30).length,over100ms:gaps.filter(g=>g>=100).length,
    over50ms:gaps.filter(g=>g>50).length,frames:gaps.length,tiles:round(distance),
    zoom:[Math.min(...scale),Math.max(...scale)].map(round),ride:first.ride,weather:first.weather};
  if(profiling) {
    row.cost={};
    for(const key of ["scene","update","rail","phone","traffic","sample","draw","glMs","draws","binds","uploads","triangles","heap"]) {
      const values=log.map(r=>r[key]).sort((a,b)=>a-b);
      row.cost[key]=[.5,.95,1].map(k=>round(values[Math.ceil(k*values.length)-1]));
    }
  }
  console.log(JSON.stringify(row));
  if(phase==="ride" && log.some(r=>!r.ride) || phase!=="zoom" && distance<.5 ||
    phase==="zoom" && Math.max(...scale)/Math.min(...scale)<1.45) throw Error("Action not visible during "+phase);
  results.samples.push(row);
}

const {server,port}=await testWorld({FPS_SKY:rain?"rain":"day",FPS_ABOARD:rideOnly?"1":"0",FPS_ISLANDS:islands?label:""},["--import","./scripts/fps-setup.mjs"]);
let web,browser,chrome,finishing=false;
server.once("exit",(code,signal)=>{
  if(!finishing) errors.push("Local game host exited during the run ("+(signal??code)+"). Check its error output.");
});
try {
  const config={root:"web",configFile:false,cacheDir:"../node_modules/.vite-fps",logLevel:"error",

    define:{"import.meta.env.VITE_WS_URL":JSON.stringify("ws://127.0.0.1:"+port)},
    server:{host:"127.0.0.1",port:5196,strictPort:false,hmr:false},
    build:{outDir:resolve("dist/checks/fps-web"),emptyOutDir:false}};
  const plugins=[{name:"local-fps",enforce:"pre",transform:(s,id)=>id.endsWith("/src/main.ts")?inject(s):undefined}];
  if(bundled) {
    await build({...config,plugins});
    web=await preview({...config,preview:config.server});
  } else {
    web=await createServer({...config,plugins});
    await web.listen();
  }
  chrome=startBrowser();
  await until(()=>chrome.url(),"Chromium",90000);
  browser=await connect(chrome.url());
  const players=["ana","ben"],windows=[];
  for(const id of players) {
    const page=await browser.open(id,web.resolvedUrls.local[0]);
    windows.push(page);
    await until(()=>page("!!window.probe?.read()"),id+" first city frame",240000);
    console.log("Joined",id,await page("probe.read()"));
    // Keep the first GPU context idle during the second cold start.
    if(windows.length===1) await page("probe.pause()");
  }
  const both=code=>Promise.all(windows.map(p=>p(code)));
  await both("probe.resume()");
  const read=()=>both("window.probe?.read()");
  let poll=0;
  await until(async()=>{
    const rows=await read();
    if(++poll%35===0) console.log(rows,await both("[document.visibilityState,document.getElementById('status')?.textContent,document.body.innerText.slice(0,120),window.probe?.graphics]"));
    return rows.every(p=>p?.members===2 && p.visible && (!rain || /Night.*Rain/.test(p.weather)));
  },"both clients in foreground",120000);
  results.graphics=await both("probe.graphics");
  const loads=await both("({people:probe.city.actors.length,vehicles:probe.city.cars.length,active:probe.city.cars.filter(c=>c[2]!=='depot').length})");
  results.load=loads;
  console.log(results.graphics,loads);
  if(islands) await roundTrip(windows,until,results,label);
  else {
  const measure=async(phase,run)=>{
    await both("probe.take().length");
    await run();
    (await both("probe.take()")).forEach((log,i)=>stats(log,phase,players[i]));
    writeFileSync("dist/checks/fps-"+label+".json",JSON.stringify(results,null,2));
  };
  if(!rideOnly) await wait(4500);
  if(!rideOnly) {
    const origin=await read();
    if(profiling) await windows[0].profile(true);
    await measure("walk",async()=>{
      await Promise.all(windows.map((p,i)=>p("probe.walk({x:"+(i?25:24)+",y:41})")));
      let nextTry=Date.now()+3000;
      await until(async()=>{
        const rows=await read();
        const moving=rows.map((r,i)=>Math.hypot(r.x-origin[i].x,r.y-origin[i].y)>.1);
        if(moving.every(Boolean)) return true;
        if(Date.now()>=nextTry) {
          console.log("Waiting for walk",rows.map(p=>[p.x,p.y,p.clock,p.refusal]));
          for(const [i,ok] of moving.entries()) if(!ok)
            await windows[i]("probe.walk({x:"+(i?25:24)+",y:41})");
          nextTry=Date.now()+5000;
        }
      },"movement on both clients",40000);
      await wait(8000);
    });
    if(profiling) {
      results.hotspots=await windows[0].profile(false);
      console.log("Walking CPU samples",results.hotspots);
    }
    // Finish on adjacent paving at the park, so both players can share
    // one vehicle instead of waiting for two unrelated dispatches.
    const curb=[{x:38,y:43},{x:39,y:43}];
    await Promise.all(windows.map((p,i)=>p("probe.walk("+JSON.stringify(curb[i])+")")));
    await measure("zoom",async()=>{
      for(const sign of [1,1,1,-1,-1,-1,-1,-1,1,1]) {await both("probe.zoom("+sign+")");await wait(800);}
    });
    await until(async()=>(await read()).every((p,i)=>p.x===curb[i].x && p.y===curb[i].y),"meeting on the park pavement",40000);
    await wait(900);
    const book=async page=>{
      if(!await page("probe.trip()")) throw Error("No local connection when booking the bus");
      let attempts=0;
      await until(async()=>{
        const p=await page("probe.read()");
        if(p.refusal && !p.pending) throw Error("Booking failed "+JSON.stringify(p));
        if(++attempts%18===0) console.log("Booking",p);
        return p.pending;
      },"accepted bus booking",36000);
      console.log("Pickup",await page("probe.read()"));
    };
    await Promise.all(windows.map(book));
  }
  await until(async()=>{
    const rows=await read();
    if(++poll%55===0) console.log("Bus",rows.map(p=>[p.clock,p.ride,p.booking,p.driver]));
    return rows.every(p=>p.ride);
  },"bus boarding",125000);
  const starts=await read();
  if(starts[0].ride!==starts[1].ride) throw Error("Expected a shared bus");
  await until(async()=>{
    const rows=await read();
    if(++poll%45===0) console.log("Aboard",rows.map(p=>[p.clock,p.ride,p.x,p.y]));
    return rows.every((p,i)=>p.ride && Math.hypot(p.x-starts[i].x,p.y-starts[i].y)>1);
  },"moving bus",90000);
  await measure("ride",()=>wait(11000));
  }
  if(errors.length) throw Error(errors.join("\n"));
} finally {
  finishing=true;
  server.kill();
  await browser?.close();
  if(chrome && chrome.child.exitCode===null) {
    await Promise.race([new Promise(done=>chrome.child.once("exit",done)),wait(3500)]);
    if(chrome.child.exitCode===null) chrome.child.kill();
  }
  await web?.close();
}
