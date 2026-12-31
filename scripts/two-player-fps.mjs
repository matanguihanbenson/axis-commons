// npm run build && node scripts/two-player-fps.mjs [--rain] [--ride-only] [--bundle] [--before] [--profile] [--islands] [--sampled]
// Isolated Vite and world processes; no probes or clock controls ship in the game.
import {startBrowser,connect,until,errors} from "./test-browser.mjs";
import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { setTimeout as wait } from "node:timers/promises";
import { build, createServer, preview } from "vite";
import { testWorld } from "./local-fixture.mjs";

import {roundTrip} from "./island-playtest.mjs";
import {storm} from "./storm.mjs";
const worker=process.argv.includes("--worker");
const islands=process.argv.includes("--islands");
const rideOnly=process.argv.includes("--ride-only");
const bundled=worker || process.argv.includes("--bundle");
const profiling=process.argv.includes("--profile");
const rain=worker || process.argv.includes("--rain");
const label=(worker?"worker-":"")+(islands?"islands-":rideOnly?"bus-":"")+(bundled?"bundle-":"")+(profiling?"profile-":"")+(process.argv.includes("--before")?"before":process.argv.includes("--repeat")?"repeat":"after")+"-"+(rain?"rain":"day");
const continuousStorm=(islands || worker) && rain;
const results={label,viewport:[1280,800],graphics:[],samples:[],continuousStorm};

function inject(source) {
  // Only this isolated benchmark may use a demo member in a bundle.
  if(bundled && !worker) {
    const marker="const hosted = import.meta.env.PROD;";
    if(!source.includes(marker)) throw Error("Could not identify the local test member selection");
    source=source.replace(marker,"const hosted = false;");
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
      timeline:null,
      key:(key,down)=>{
        canvas.dispatchEvent(new KeyboardEvent(down?"keydown":"keyup",{key,bubbles:true}));
      },
      motion:()=>({x:here().x,y:here().y,pending:pendingActions.length,steps:self().path?.length??0,seq,
        refusal:refusalsEl.textContent,dir:heldMovementDirection,joined:hasJoined}),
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
      row={...metrics,at,cap:app.ticker.maxFPS,submit:at-started,x:j?.x??vehicle?.x??p.x,y:j?.y??vehicle?.y??p.y,clock:frame.clock,
        stage:j?.stage,place:currentPlace,u:j?.u,
        members:members.length,visible:!document.hidden,scale:camera?.scale,ride:trip?.vehicle||"",
        pending:!!trip,booking:trip?.line,driver:trip && !trip.vehicle?frame.calls.find(c=>c.kind==="bus" && c.at===39)?.vehicle:undefined,refusal:refusalsEl.textContent,weather:document.getElementById("almanac").textContent};
      window.probe.timeline?.push([at,row.clock,row.cap===0 && row.visible && row.members>=2 && /Night.*Rain/.test(row.weather)]);
      if(${islands}) log.push({at,clock:row.clock,stage:row.stage,visible:row.visible,weather:row.weather,
        submit:row.submit,cap:app.ticker.maxFPS,vehicles:frame.cars.length+(frame.motors?.length??0)});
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
  if(gaps.length<2 || log.some(r=>r.cap!==0 || r.members<2 || !r.visible || (rain && !/Night.*Rain/.test(r.weather))))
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

const imports=continuousStorm?["--import","./scripts/storm-host.mjs"]:[];
const {server,port}=worker?{}:await testWorld({FPS_SKY:rain?"rain":"day",FPS_ABOARD:rideOnly?"1":"0",FPS_ISLANDS:islands?label:""},
  [...imports,"--import","./scripts/fps-setup.mjs"]);
let web,browser,chrome,finishing=false;
server?.once("exit",(code,signal)=>{
  if(!finishing) errors.push("Local game host exited during the run ("+(signal??code)+"). Check its error output.");
});
try {
  const config={root:"web",configFile:false,cacheDir:"../node_modules/.vite-fps",logLevel:"error",

    define:worker?{}:{"import.meta.env.VITE_WS_URL":JSON.stringify("ws://127.0.0.1:"+port)},
    server:{host:"127.0.0.1",port:5196,strictPort:false,hmr:false},
    build:{copyPublicDir:!process.argv.includes("--reuse-assets"),outDir:resolve(worker?"dist/checks/worker-web":"dist/checks/fps-web"),emptyOutDir:false}};
  const plugins=[{name:"local-fps",enforce:"pre",transform:(s,id)=>{
    if(continuousStorm && id.endsWith("/src/world/city/climate.ts")) return storm(s);
    if(id.endsWith("/src/main.ts")) return inject(s);
  }}];
  if(bundled) {
    if(!worker || !process.argv.includes("--reuse-build")) await build({...config,plugins});
    if(worker) {
      const {stormWorker}=await import("./worker-storm.mjs");
      web=await stormWorker(config.build.outDir);
    } else web=await preview({...config,preview:config.server});
  } else {
    web=await createServer({...config,plugins});
    await web.listen();
  }
  // Release the finished Vite build before allocating the two GPU contexts.
  global.gc?.();
  chrome=startBrowser("fps-browser-"+process.pid);
  await until(()=>chrome.url(),"Chromium",90000);
  browser=await connect(chrome.url());
  const players=worker?["Luna","Dara"]:["ana","ben"],windows=[];
  for(const id of players) {
    const page=worker?await web.open(browser,windows.length):await browser.open(id,web.resolvedUrls.local[0]);
    windows.push(page);
    await until(()=>page("!!window.probe?.read()"),id+" first city frame",480000);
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
  if(worker) {
    results.startup=await web.sample(true);
    await both("void (probe.timeline=[])");
    console.log("Warmup",results.startup);
  }
  if(islands) await roundTrip(windows,until,results,label);
  else {
  const measure=async(phase,run)=>{
    await both("probe.take().length");
    await run();
    (await both("probe.take()")).forEach((log,i)=>stats(log,phase,players[i]));
    if(worker) {results.meter=await web.sample();console.log("Worker",results.meter);}
    writeFileSync("dist/checks/fps-"+label+".json",JSON.stringify(results,null,2));
  };
  if(!rideOnly) await wait(4500);
  if(worker && !rideOnly && process.argv.includes("--stride")) {
    const initial=await both("probe.motion()");
    // Release on the renderer's own clock. A slow diagnostic round trip
    // must not keep the key held until the end of the walking course.
    await both("probe.key('a',true); setTimeout(()=>probe.key('a',false),2150); void 0");
    await wait(2500);
    await until(async()=>(await both("probe.motion()")).every(p=>!p.pending),"released routes",12000);
    await wait(1100);
    const released=await both("probe.motion()");
    await wait(1100);
    const stopped=await both("probe.motion()");
    results.keyboard=stopped.map((p,i)=>({
      moved:Math.hypot(p.x-initial[i].x,p.y-initial[i].y),
      commands:p.seq-initial[i].seq,drift:Math.hypot(p.x-released[i].x,p.y-released[i].y)
    }));
    console.log("Keyboard",results.keyboard);
    if(results.keyboard.some(m=>!m.moved || m.commands!==2 || m.drift>.01))
      errors.push("Sustained movement or stopping failed");
  }
  if(!rideOnly) {
    const origin=await read();
    const targets=origin.map((p,i)=>({x:(p.x<30?38:24)+i,y:41}));
    const walk=(page,i)=>page("probe.walk("+JSON.stringify(targets[i])+")");
    if(profiling) await windows[0].profile(true);
    await measure("walk",async()=>{
      await Promise.all(windows.map(walk));
      let nextTry=Date.now()+3000;
      await until(async()=>{
        const rows=await read();
        const moving=rows.map((r,i)=>Math.hypot(r.x-origin[i].x,r.y-origin[i].y)>.1);
        if(moving.every(Boolean)) return true;
        if(Date.now()>=nextTry) {
          console.log("Waiting for walk",rows.map(p=>[p.x,p.y,p.clock,p.refusal]));
          for(const [i,ok] of moving.entries()) if(!ok)
            await walk(windows[i],i);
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
  if(worker) {
    // Include dispatch, pickup and boarding, even when the world stops
    // advancing and the renderer is still presenting frames.
    results.continuous=(await both("probe.timeline")).map((rows,i)=>{
      if(rows.length<2 || rows.some(r=>!r[2])) throw Error("Invalid continuous sample");
      const start=rows[0][0],ms=rows.at(-1)[0]-start;
      const gaps=[];
      let changed=start,longestHold=0;
      for(let j=1;j<rows.length;j++) {
        const [at,clock]=rows[j];
        gaps.push(at-rows[j-1][0]);
        longestHold=Math.max(longestHold,at-changed);
        if(clock!==rows[j-1][1]) changed=at;
      }
      gaps.sort((a,b)=>a-b);
      return {member:players[i],seconds:ms/1000,fps:1000*gaps.length/ms,p95:gaps[Math.ceil(.95*gaps.length)-1],
        worst:gaps.at(-1),over100:gaps.filter(t=>t>=100).length,longestHold};
    });
    console.log("Continuous",results.continuous);
    writeFileSync("dist/checks/fps-"+label+".json",JSON.stringify(results,null,2));
    // Capture only after timing ends. PNG encoding can stall both GPU contexts.
    if(process.argv.includes("--capture")) await windows[0].capture("dist/checks/fps-"+label+".png");
    if(!results.meter.ticks || !results.meter.packets || !results.meter.sqlRead || !results.meter.actions)
      throw Error("Runtime instrumentation is incomplete");
  }
  if(errors.length) throw Error(errors.join("\n"));
} finally {
  finishing=true;
  server?.kill();
  await browser?.close();
  if(chrome && chrome.child.exitCode===null) {
    await Promise.race([new Promise(done=>chrome.child.once("exit",done)),wait(3500)]);
    if(chrome.child.exitCode===null) chrome.child.kill();
  }
  await web?.close();
}
