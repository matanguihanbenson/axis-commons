import { writeFileSync, mkdirSync } from "node:fs";
import assert from "node:assert/strict";
import { resolve } from "node:path";
import WebSocket from "ws";
import { spawn } from "node:child_process";
import { createServer } from "vite";
import { testWorld } from "./local-fixture.mjs";

const CHROME =
  process.env.CHROME_PATH ||
  "C:/Users/werk/AppData/Local/ms-playwright/chromium-1243/chrome-win64/chrome.exe";
const DEBUG_PORT = 9225;


function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function waitForChrome() {
  const deadline = Date.now() + 45_000;
  while (Date.now() < deadline) {
    try {
      const response = await fetch(`http://127.0.0.1:${DEBUG_PORT}/json/version`);
      if (response.ok) return;
    } catch {}
    await sleep(100);
  }
  throw new Error("Chrome did not start.");
}

async function main(origin) {
  const chrome = spawn(CHROME, [
    "--headless=new",
    "--enable-unsafe-swiftshader",
    "--no-first-run",
    "--disable-extensions",
    "--disable-background-networking",
    "--disable-sync",
    `--remote-debugging-port=${DEBUG_PORT}`,
    "--user-data-dir=" + resolve("dist/checks/chromium"),
    "--window-size=1280,800",
    "about:blank"
  ], { stdio: "ignore" });

  try {
    await waitForChrome();
    const target = await (await fetch(`http://127.0.0.1:${DEBUG_PORT}/json/new?about:blank`, {method:"PUT"})).json();
    const ws = new WebSocket(target.webSocketDebuggerUrl);
    await new Promise((resolve, reject) => {
      ws.on("open", resolve);
      ws.on("error", reject);
    });

    let id = 0;
    const pending = new Map();
    const sent = [];
    const received = [];
    let city;
    function send(method, params = {}) {
      return new Promise((resolve, reject) => {
        const my = ++id;
        pending.set(my, { resolve, reject });
        ws.send(JSON.stringify({ id: my, method, params }));
      });
    }
    ws.on("message", (raw) => {
      const msg = JSON.parse(String(raw));
      if (msg.method==="Network.loadingFailed") console.error(msg.params.errorText);
      if (msg.method==="Runtime.exceptionThrown") console.error(msg.params.exceptionDetails.exception?.description);
      if (msg.method==="Runtime.consoleAPICalled" && msg.params.type==="error")
        console.error(msg.params.args.map(a=>a.description || a.value));
      if (msg.id && pending.has(msg.id)) {
        const { resolve, reject } = pending.get(msg.id);
        pending.delete(msg.id);
        if (msg.error) reject(new Error(JSON.stringify(msg.error)));
        else resolve(msg.result);
      } else if (msg.method === "Network.webSocketFrameSent") {
        try { const entry = JSON.parse(msg.params.response.payloadData); if (entry.intention) sent.push(entry); } catch {}
      } else if (msg.method === "Network.webSocketFrameReceived") {
        try {
          const packet=JSON.parse(msg.params.response.payloadData);
          if (packet.type==='city') city=packet;
          else received.push(packet);
        } catch {}
      }
    });

    await send("Page.enable");
    await send("Runtime.enable");
    await send("Network.enable");

    const evaluate = async expression => (await send("Runtime.evaluate", {expression,returnByValue:true})).result.value;
    async function waitFor(check, description) {
      const end = Date.now()+(process.argv.includes('--islands')?260000:95000);
      while (Date.now()<end) {
        if (await check()) return;
        await sleep(150);
      }
      console.error(await evaluate("({url:location.href,body:document.body.innerText.slice(0,450),requests:performance.getEntriesByType('resource').slice(-5).map(r=>r.name)})"));
      console.error("Last requests", sent.slice(-3).map(m => m.intention));
      console.error("Last results", received.filter(m=>m.ok!==undefined).slice(-2));
      console.error("Current place",received.at(-1)?.place);
      await screenshot("timeout");
      throw Error("Timed out waiting for " + description);
    }
    async function screenshot(name) {
      const shot = await send("Page.captureScreenshot",{format:"png"});
      mkdirSync("dist/checks",{recursive:true});
      writeFileSync("dist/checks/"+name+".png",Buffer.from(shot.data,"base64"));
    }
    async function checkRail() {
      await evaluate("document.querySelector('#openPhone').click();document.querySelector('#skyline').click()");
      await evaluate(`document.querySelector('dialog[open] button[aria-label="South Quay"]').click()`);
      const passenger=()=>city?.riders.find(r=>r.id==="ana" && r.line==="train/central/quay");
      await waitFor(()=>received.some(m=>m.place==="station/central") &&
        evaluate("!document.querySelector('#concourse').hidden"),"entry through the station doors");
      await sleep(500);
      await screenshot("rail-counter");
      assert.equal(await evaluate("document.querySelector('#tapCard').disabled"),true);
      await evaluate("document.querySelector('#loadCard').click()");
      await waitFor(()=>received.some(m=>m.railBalance===5),"counter credit");
      await evaluate("document.querySelector('#tapCard').click()");
      await waitFor(passenger,"gate at Liwasan Central");
      assert.ok(passenger().liftAt!=null);
      await sleep(450);
      await screenshot("rail-station");
      await waitFor(()=>passenger()?.vehicle?.startsWith("train"),"train boarding");
      await waitFor(()=>city.clock%64000>=9000 && city.clock%64000<14000,"train in motion");
      await screenshot("rail-ride");
      assert.ok(await evaluate("document.querySelector('#rideInfo').textContent.includes('Aboard train')"));
      await waitFor(()=>passenger()?.exitAt!=null,"South Quay lift");
      await waitFor(()=>received.some(m=>m.place==="station/quay" && m.railBalance===4),"South Quay hall with one fare charged");
      received.length=0;
      await evaluate("document.querySelector('#leaveRail').click()");
      await waitFor(()=>received.some(m=>m.place==="town-square" && m.members?.some(p=>p.id==="ana" && p.position.y===60)),"exit to South Quay");
      await sleep(900);
      await screenshot("rail-arrival");
      console.log("Station entrance, load, tap, boarding and arrival passed");
    }
    const airportView=process.argv.includes("--airport-view");
    const islandRun=process.argv.includes("--islands") || airportView;
    const railRun=process.argv.includes("--rail");
    const coastRun=process.argv.includes("--coast");
    const ridesRun=process.argv.includes("--rides");
    const buildingRun=process.argv.includes("--building");
    const nightRun=process.argv.includes("--night");
    const garageRun=process.argv.includes("--garage");
    const layouts=[[1280,800],[360,720]];
    for (const [width,height] of (islandRun || railRun || coastRun || garageRun || buildingRun || nightRun)?[layouts[process.argv.includes("--phone")?1:0]]:layouts) {
      await send("Emulation.setDeviceMetricsOverride",{width,height,deviceScaleFactor:1,mobile:width<500});
      await send("Page.navigate",{url:"about:blank"});
      await waitFor(()=>evaluate("location.href === 'about:blank'"), "previous town to close");
      received.length = 0;
      sent.length = 0;
      city=undefined;
      const page = await send("Page.navigate",{url:origin+"?member=ana"});
      if (page.errorText) throw new Error("Could not open local test page. " + page.errorText);

      await waitFor(()=>sent.some(m=>m.intention?.kind==="join") &&
        received.some(m=>m.type==="presence" && m.members?.length) &&
        evaluate("document.getElementById('loading')?.hidden && document.getElementById('status')?.textContent === 'Connected'"),"the initial town");
      await sleep(700);
      const initial = received.find(m=>m.type==="presence" && m.members?.length);
      assert.deepEqual(initial.members.map(m=>m.id),["ana"]);
      for (const sprite of ["police","doctor","medic","nurse","construction-worker","taxi-driver"]) {
        assert.ok(initial.npcs.some(n=>n.sprite===sprite),sprite);
      }
      await waitFor(()=>city?.cars?.length>0 && evaluate("document.querySelector('#almanac').textContent.includes('·')"),"the live city clock");
      if(islandRun) {
        const click=id=>evaluate("document.getElementById('"+id+"').click()");
        const start=sent.length;
        for(const [type,x] of [["mousePressed",475],["mouseMoved",610],["mouseMoved",725],["mouseReleased",725]])
          await send("Input.dispatchMouseEvent",{type,x,y:380,button:"left",buttons:type==="mouseReleased"?0:1,clickCount:1});
        await waitFor(()=>evaluate("!document.getElementById('recenter').hidden"),"drag away from character");
        assert.equal(await evaluate("document.getElementById('world').style.cursor"),"");
        assert.ok(!sent.slice(start).some(m=>m.intention.kind==="walk"));
        await click("recenter");
        await waitFor(()=>evaluate("document.getElementById('recenter').hidden"),"return to player");
        if(airportView) {
          for(let i=0;i<13;i++) {
            await send("Input.dispatchMouseEvent",{type:"mousePressed",x:475,y:380,button:"left",buttons:1,clickCount:1});
            await send("Input.dispatchMouseEvent",{type:"mouseMoved",x:205,y:318,button:"left",buttons:1,clickCount:1});
            await send("Input.dispatchMouseEvent",{type:"mouseReleased",x:205,y:318,button:"left",buttons:0,clickCount:1});
          }
          await waitFor(()=>evaluate("!document.getElementById('recenter').hidden"),"pan to the end of the north airport causeway");
          for(let i=0;i<14;i++) await click("wider");
          await sleep(900);
          await screenshot("airport-pan");
          continue;
        }
        await click("islands");
        await screenshot("island-map");
        await click("depart");
        await waitFor(()=>evaluate("document.querySelector('#voyage strong').textContent.includes('Glass')"),"submerged crossing");
        assert.equal(await evaluate("!!document.querySelector('#voyage canvas')"),false);
        await screenshot("crossing");
        await waitFor(()=>received.some(m=>m.place==="isle/east"),"arrival on Solara");
        await sleep(1700);
        await screenshot("solara");
        assert.ok(await evaluate("!!document.getElementById('closer').getClientRects().length"),"Zoom controls on outer shore");
        if(process.argv.includes("--flight")) {
          const flight=async()=>{
            await click("islands");
            await evaluate("(()=>{const m=document.getElementById('islandService');m.value='flight';m.onchange()})()");
          };
          await flight();
          await click("toGate");
          const underway=()=>evaluate("!document.getElementById('voyage').hidden");
          await waitFor(underway,"airport transfer");
          await waitFor(async()=>!await underway(),"airport drop off");
          await sleep(650);
          await screenshot("airport");
          await flight();
          assert.equal(await evaluate("document.getElementById('depart').textContent"),"Collect free ticket");
          await click("depart");
          await waitFor(()=>evaluate("document.getElementById('depart').textContent==='Board Airliner'"),"flight ticket");
          await click("depart");
          await waitFor(()=>evaluate("document.querySelector('#voyage strong').textContent.includes('Taxi to runway')"),"taxiway");
          await screenshot("apron");
          await waitFor(()=>evaluate("document.querySelector('#voyage strong').textContent.includes('Above the islands')"),"flight path");
          await screenshot("airliner");
          await waitFor(async()=>!await underway(),"landing");
          assert.equal(received.filter(m=>m.place).at(-1)?.place,"town-square");
          console.log("Airport transfer, ticket, takeoff and arrival passed");
          continue;
        }
        await click("islands");
        await evaluate("const dest=document.getElementById('islandChoice');dest.value='town-square';dest.onchange()");
        await click("depart");
        await waitFor(()=>evaluate("!document.getElementById('voyage').hidden"),"return departure");
        await waitFor(()=>evaluate("document.getElementById('voyage').hidden && document.getElementById('locationName').textContent==='Liwasan Park'"),"back at the park");
        console.log("Island map, tunnel crossing and return passed");
        continue;
      }
      if(railRun) { await checkRail();continue; }
      if(coastRun) {
        await waitFor(()=>evaluate("window.drawCosts?.length>=20"),"20 game frames");
        console.log("Local update cost",await evaluate("({medianMs:window.drawCosts.slice(-20).sort((a,b)=>a-b)[10],frames:window.drawCosts.length,allocatedCars:window.carCount})"));
        await screenshot("plaza-day");
        await evaluate("document.getElementById('mini').click()");
        await sleep(450);
        await screenshot("atlas-"+width);
        await evaluate("document.getElementById('closePhone').click();window.sampleZoom=2.7");
        await sleep(1200);
        await screenshot("street-detail");
        const contact=await evaluate(`(()=>{
          const canvas=document.createElement("canvas"),ctx=canvas.getContext("2d");
          canvas.width=960;canvas.height=480;ctx.imageSmoothingEnabled=false;
          ctx.fillStyle="#cce2db";ctx.fillRect(0,0,960,480);
          for(const [i,role] of ["blue","red","police","medic"].entries()) {
            for(let d=0;d<8;d++) for(let k=0;k<6;k++) {
              const src=window.poseCanvas(window.dolls("sample"+i,role,d,k,["","","rain","winter"][i]));
              const pixels=src.getContext("2d").getImageData(0,0,40,40).data;
              const bob=[0,1,1,0,1,1][k];
              const eyes=d===4?[]:d===0?[16,23]:d===1||d===7?[20,26]:[26];
              for(const eye of eyes) {
                const x=d>0 && d<4?39-eye:eye;
                const red=y=>pixels[((y+bob)*40+x)*4];
                if(red(13)<240 || red(14)>60 || red(15)>60 || red(16)>60)
                  throw Error("Covered eye "+[role,d,k]);
              }
              if(!k) ctx.drawImage(src,0,0,40,40,d*120,i*120,120,120);
            }
          }
          return canvas.toDataURL();
        })()`);
        writeFileSync("dist/checks/facings.png",Buffer.from(contact.split(",")[1],"base64"));
        await evaluate("window.sampleZoom=1;window.sampleCoast=true");
        await sleep(1950);
        await screenshot("pearl-beach");
        await evaluate("window.sampleWeatherAt=600000");
        await sleep(700);
        await screenshot("beach-sunset");
        console.log("Captured city, map, character and beach");
        continue;
      }
      if(ridesRun) {
        const click=id=>evaluate("document.getElementById('"+id+"').click()");
        assert.ok(await evaluate("!document.getElementById('guide') && !document.getElementById('rides')"));
        await screenshot("hud-"+width);
        await click("mini");
        await waitFor(()=>evaluate("document.getElementById('phone').open"),"city map");
        await screenshot("city-map-"+width);
        await click("closePhone");
        await click("openPhone");await click("expandMap");
        await evaluate("if(document.getElementById('phone').classList.contains('expanded'))document.getElementById('expandMap').click()");
        await screenshot("phone-"+width);
        const mode=width>500?"taxi":"bus";
        await click(mode==="taxi"?"cab":"bus");
        await evaluate("[...document.querySelectorAll('#places button')].find(b=>b.textContent==='West Gardens').click()");
        await click("bookTrip");
        const passenger=()=>city?.riders.find(r=>r.id==="ana" && r.mode===mode);
        await waitFor(()=>passenger()?.pickup?.driver!=null,"assigned "+mode);
        assert.ok(Math.hypot(passenger().pickup.from.x-38,passenger().pickup.from.y-38)<9);
        await waitFor(()=>evaluate("document.getElementById('driverName').textContent.includes('#')"),"driver tracking");
        await screenshot("tracking-"+width);
        await click("closePhone");
        await click("trackTrip");
        assert.ok(await evaluate("document.getElementById('phone').open"));
        await click("closePhone");
        if(width<500) {
          await click("cancelRide");
          await waitFor(()=>!passenger(),"cancelled bus");
        } else {
          await waitFor(()=>!!passenger()?.vehicle,"boarding");
          await waitFor(()=>!passenger() && received.some(m=>m.place==="town-square" && m.members?.some(p=>p.id==="ana" && p.position.x===14)),"street arrival");
        }
        console.log(mode+" pickup, driver tracking and "+(width<500?"cancellation":"arrival")+" passed");
        continue;
      }
      if(nightRun || buildingRun) {
        for(const [clock,name] of [[780000,"night"],[5100000,"night-rain"]]) {
          await evaluate("window.sampleWeatherAt="+clock);
          await waitFor(()=>evaluate("document.getElementById('almanac').textContent.includes('Night')"+
            (name==="night-rain"?" && document.getElementById('almanac').textContent.endsWith('Summer · Rain')":"")),"city after sunset");
          await sleep(500);
          await screenshot(name);
        }
        if(nightRun) {
          await evaluate("window.viewTile={x:41,y:31};window.sampleZoom=2.3");
          await sleep(1800);
          await screenshot("clinic-rain");
          await evaluate("window.viewTile={x:3,y:45};window.sampleZoom=1.55");
          await sleep(2300);
          await screenshot("depot-rain");
          await evaluate("window.viewTile={x:19,y:34};window.sampleZoom=1.3");
          await sleep(2300);
          await screenshot("rail-rain");
          continue;
        }
      }
      if(garageRun || buildingRun) {
        const click=id=>evaluate("document.getElementById('"+id+"').click()");
        const waitButton=id=>waitFor(()=>evaluate("!!document.getElementById('"+id+"')"),id);
        if(buildingRun) {
          await evaluate("window.visitSite('hotel')");
        } else {
          await click("myCar");
          await waitButton("enterParking");
          await click("enterParking");
          await waitButton("claimCar");
          await screenshot("garage-kiosk");
          await click("claimCar");
          await waitButton("boardCar");
          await sleep(450);
          await screenshot("garage-owned");
          await click("boardCar");
          await waitButton("driveCar");
          await click("driveCar");
          await waitFor(()=>city?.drivers?.some(v=>v.id==="ana" && city.cars[v.index][2]!=="depot"),"player driving");
          await sleep(1400);
          await screenshot("garage-turn");
          await sleep(2100);
          await send("Input.dispatchKeyEvent",{type:"keyDown",key:"w",code:"KeyW"});
          await send("Input.dispatchKeyEvent",{type:"keyUp",key:"w",code:"KeyW"});
          await waitFor(()=>sent.some(m=>m.intention.command==="faster"),"driving controls");
          await screenshot("garage-road");
          await waitButton("park2");
          await click("park2");
          await waitButton("getOut");
          await click("getOut");
          await waitButton("useLift");
          await sleep(500);
          await screenshot("garage-arrival");
          await click("useLift");
          await waitButton("floor0");
          await click("floor0");
        }
        await waitButton("reception");
        await sleep(350);
        await screenshot("lobby");
        await click("reception");
        await waitButton("claimKey");
        await evaluate("document.getElementById('chooseUnit').value='302'");
        await click("claimKey");
        await waitButton("callLift");
        await click("callLift");
        await waitButton("floor3");
        await click("floor3");
        await waitButton("myDoor");
        await sleep(350);
        await screenshot("corridor");
        await click("myDoor");
        await waitButton("lamps");
        await sleep(400);
        await screenshot(buildingRun?"hotel-suite":"apartment");
        await click("lamps");
        await waitFor(()=>evaluate("document.getElementById('lamps')?.textContent==='Lights on'"),"bedside light");
        await click("toHall");
        await waitButton("callLift");
        await click("callLift");
        await waitButton("floor0");
        await click("floor0");
        await waitButton("toStreet");
        await click("toStreet");
        if(buildingRun) {
          await waitFor(()=>received.some(m=>m.place==="town-square" && m.residence?.hotel?.unit===302),"hotel key on return");
          console.log("Hotel check-in, elevator, private suite and lighting passed");continue;
        }
        await waitFor(()=>received.some(m=>m.place==="town-square" && m.parking?.car?.bay===2 && m.parking.car.phase==="parked" && m.residence?.apartment?.unit===302),"walk to lift after parking");
        console.log("Underground parking, driving, getting out and lift passed");
        continue;
      }
      await screenshot("park-"+width);
      if(width>500) {
        await evaluate("window.sampleWeatherAt=5100000");
        await waitFor(()=>evaluate("document.querySelector('#almanac').textContent.endsWith('Summer · Rain')"),"night rain at the plaza");
        await sleep(500);
        await screenshot("plaza-rain");
        await evaluate("delete window.sampleWeatherAt");
      }
      // Screen-space check relative to the feet at spawn, independent of game projection helpers.
      const dx = width<500 ? 50 : 51;
      for (const type of ["mousePressed","mouseReleased"]) {
        await send("Input.dispatchMouseEvent",{type,x:width/2+dx,y:Math.round(height*.64),button:"left",clickCount:1});
      }
      await waitFor(()=>received.some(m=>m.data?.stepDurationsMs),"the click path");
      const move = received.find(m=>m.data?.stepDurationsMs).data;
      assert.deepEqual(move.destination,{x:39,y:37});
      assert.deepEqual(move.stepDurationsMs,[884]);
      await sleep(1100);
      const count = sent.length;
      // Queue both halves of the tap before awaiting the browser. A slow CDP reply
      // must not turn the test into a several-second simulated key hold.
      await Promise.all(["keyDown","keyUp"].map(type=>
        send("Input.dispatchKeyEvent",{type,key:"ArrowLeft",code:"ArrowLeft",windowsVirtualKeyCode:37})));
      await waitFor(()=>sent.length>count,"keyboard tap");
      assert.deepEqual(sent.at(-1).intention.destination,{x:38,y:38});
      await evaluate("window.visitSite('grill')");
      await waitFor(()=>evaluate("!document.querySelector('#buy').hidden"),"stall arrival");
      const walk=received.filter(m=>m.data?.stepDurationsMs).at(-1).data;
      const arrival=walk.startedAt+walk.stepDurationsMs.reduce((a,b)=>a+b,0);
      assert.ok(Date.now()>=arrival,"The buy button appeared before arrival");
      await evaluate("document.querySelector('#buy').click()");
      await waitFor(()=>received.some(m=>m.data?.tickets===3),"purchase");
      await screenshot("market-"+width);
      console.log(width+"x"+height+" click, tap, walk and purchase passed");
      if (width>500) {
        await evaluate("document.querySelector('#events').click()");
        await waitFor(()=>evaluate("!document.querySelector('#visit').hidden && /Avenue|City calls/.test(document.querySelector('#visitTitle').textContent)"),"street call");
        await sleep(900);
        await screenshot("call");
        await evaluate("[...document.querySelectorAll('#choices button')].find(b=>b.textContent==='Watch a driver').click()");
        await waitFor(()=>evaluate("document.querySelector('#visitTitle').textContent.endsWith('Private car')"),"private car camera");
        await sleep(1300);
        await screenshot("commute");
        console.log("Private driver camera passed");
        await evaluate("document.querySelector('#dismiss').click()");
        await evaluate("window.visitSite('fountain')");
        await waitFor(()=>evaluate("!document.querySelector('#visit').hidden && document.querySelector('#choices button')?.textContent==='Make a wish'"),"fountain action");
        await evaluate("document.querySelector('#choices button').click()");
        assert.equal(await evaluate("document.querySelector('#visit').hidden"),true);
        await evaluate("window.visitSite('kape')");
        await waitFor(()=>received.some(m=>m.type==="presence" && m.place==="cafe-corner"),"walking through Kape door");
        const cafe = received.find(m=>m.place==="cafe-corner");
        for (const sprite of ["cashier","waiter","barista"]) assert.ok(cafe.npcs.some(n=>n.sprite===sprite),sprite);
        await sleep(500);
        await screenshot("cafe");
        received.length = 0;
        await evaluate("document.querySelector('#exitCafe').click()");
        await waitFor(()=>received.some(m=>m.type==="presence" && m.place==="town-square"),"leaving Kape");
        await checkRail();
        await evaluate("window.visitSite('fairGate')");
        await waitFor(()=>received.some(m=>m.data?.destination?.y>100),"a route into the new districts");
        const outer=received.find(m=>m.data?.destination?.y>100).data;
        await waitFor(()=>Date.now()>=outer.startedAt+outer.stepDurationsMs.reduce((s,t)=>s+t,0) &&
          evaluate("document.querySelector('#locationName').textContent==='Orchard Fair'"),"streamed arrival in Orchard End");
        await sleep(500);
        await screenshot("orchard");
        console.log("Cross-district walk passed");
        for(const [clock,season,weather] of [[5100000,"Summer","Rain"],[10650000,"Autumn","Rain"],
          [13020000,"Winter","Snow"],[1290000,"Spring","Clear"]]) {
          await evaluate("window.sampleWeatherAt="+clock);
          await waitFor(()=>evaluate("document.querySelector('#almanac').textContent.endsWith('"+season+" · "+weather+"')"),season+" weather");
          await sleep(400);
          await screenshot("fair-"+season.toLowerCase());
          if(season==="Winter") {
            await evaluate("window.sampleWeatherAt=14400000");
            await waitFor(()=>evaluate("document.querySelector('#almanac').textContent.endsWith('Jan · Winter · Snow')"),"midwinter snow cover");
            await sleep(400);
            await screenshot("fair-january");
          }
        }
        await evaluate("delete window.sampleWeatherAt");
        console.log("Four seasonal render samples passed");
        await evaluate("window.visitSite('panda')");
        await waitFor(()=>evaluate("!document.querySelector('#visit').hidden && document.querySelector('#choices button')?.textContent==='Watch the pandas'"),"zoo habitat");
        await evaluate("document.querySelector('#choices button').click()");
        await sleep(800);
        assert.match(await evaluate("document.querySelector('#almanac').textContent"),/Spring|Summer|Autumn|Winter/);
        await screenshot("zoo");
        console.log("Habitat visit and city clock passed");
      }
    }
    ws.close();
  } finally {
    chrome.kill();
  }
}

// A real play session may already occupy spawn or the café. Never join it from a test.
const { port, server } = await testWorld();
let web;
try {
  web = await createServer({
    root: "web", configFile: false, cacheDir: "../node_modules/.vite-browser-test",
    // Only the isolated visual test can sample another season. The live
    // city, rider clock and application bundles have no override.
    plugins:[{
      name:"season-samples",enforce:"pre",
      transform(source,id) {
        // Reach distant scenery in this isolated rendering test without adding a travel menu to the game.
        if(id.endsWith("/isometric/actors.ts")) return source.replace("    for(const post of signals)", "    window.carCount=cars.size; for(const post of signals)");
        if(id.endsWith("/src/main.ts")) return source
          .replace("  hall=concourse(", "  window.dolls=dolls;window.poseCanvas=poseCanvas;hall=concourse(")
          .replace("() => drawFrame(performance.now())","()=>{const at=performance.now();drawFrame(at);(window.drawCosts??=[]).push(performance.now()-at)}")
          .replace("foot(watching ?? position,true)","foot(window.viewTile??(window.sampleCoast?{x:170,y:371}:watching ?? position),true)")
          .replace("explore.zoom*Math.max","(window.sampleZoom??explore.zoom)*Math.max").replace("  updateSeats();",`
          window.visitSite=kind=>{
            const hit=town.targets.filter(v=>v.sprite===kind).sort((a,b)=>manhattan(a.tile,here())-manhattan(b.tile,here()))[0];
            explore.visit(hit);
          };
          updateSeats();`);
        if(id.endsWith("/isometric/atmosphere.ts"))
          return source.replace("climateAt(clock)","climateAt(window.sampleWeatherAt ?? clock)");
      }
    }],
    define: { "import.meta.env.VITE_WS_URL": JSON.stringify("ws://127.0.0.1:" + port) },
    server: { host: "127.0.0.1", port: 5188, strictPort: false, hmr: false },
    logLevel: "error"
  });
  await web.listen();
  await main(web.resolvedUrls.local[0]);
} finally {
  server.kill();
  await web?.close();
}
