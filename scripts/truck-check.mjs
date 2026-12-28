// node scripts/truck-check.mjs. Use the actual Pixi texture sources for
// the review sheet, including the same zoom and projection as the game.
import {startBrowser,connect,until} from "./test-browser.mjs";
import {mkdirSync,writeFileSync} from "node:fs";
import {resolve} from "node:path";
import {createServer} from "vite";

function inspect(companies,deliveryTruck,vehiclePixelWidth,poseCanvas) {
  const sheet=document.createElement("canvas");
  sheet.width=1320;sheet.height=818;
  const c=sheet.getContext("2d");
  const width=vehiclePixelWidth("truck");
  const text=(word,x,y,size,color="#fff6df")=>{
    c.fillStyle=color;c.font="bold "+size+"px system-ui";c.fillText(word,x,y);
  };
  const rect=(x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(x,y,w,h);};
  rect(0,0,sheet.width,sheet.height,"#101e2d");
  text("Axis Commons",30,46,29);
  text("DELIVERY FLEET",1124,44,18,"#ffc05b");
  const seen=new Set();
  for(const [i,company] of companies.entries()) {
    const left=28+318*i,center=left+155;
    rect(left,74,310,720,"#20364a");
    rect(left,74,310,6,"#"+company.brand.toString(16).padStart(6,"0"));
    text(company.supplier,left+18,119,23);
    text(company.name,left+18,146,17,"#aec5d5");
    rect(left,170,310,504,"#53596a");
    for(let y=198;y<662;y+=37) for(const x of [left+17,left+290]) rect(x,y,3,18,"#878a90");
    const draw=(step,at,zoom)=>{
      const src=poseCanvas(deliveryTruck(i,step*Math.PI/32));
      const w=width*zoom,h=src.height*w/src.width;
      c.imageSmoothingEnabled=false;
      c.drawImage(src,center-w*.5,at-h*.63,w,h);
    };
    draw(0,307,.87);draw(32,488,.87);draw(-8,644,.91);
    draw(0,760,.4);
    for(let j=0;j<64;j++) {
      const a=j*Math.PI/32,t=deliveryTruck(i,a);
      if(t!==deliveryTruck(i,a-Math.PI*2)) throw Error("Uncached heading");
      const canvas=poseCanvas(t),{width:w,height:h}=canvas;
      const pixels=canvas.getContext("2d").getImageData(0,0,w,h).data;
      let solid=0;
      for(let p=3;p<pixels.length;p+=4) if(pixels[p]>0) {
        const n=(p-3)/4,x=n%w,y=Math.floor(n/w);
        if(x===0 || x===w-1 || y===0 || y===h-1) throw Error(company.supplier+" clipped at "+j);
        if(pixels[p]===255) solid++;
      }
      if(solid<1000) throw Error(company.supplier+" blank at "+j);
      if(!j) seen.add(canvas.toDataURL());
    }
  }
  if(seen.size!==companies.length) throw Error("Suppliers share a frame");
  return sheet.toDataURL();
}

const dir=resolve("dist/checks");
mkdirSync(dir,{recursive:true});
const html=`<!doctype html><body>Loading<script type="module">
import {deliveryTruck} from "/web/src/isometric/deliveryTruck.ts";
import {poseCanvas} from "/web/src/isometric/spritePages.ts";
import {companies} from "/src/world/city/archipelago.ts";
import {vehiclePixelWidth} from "/src/world/city/vehicleScale.ts";
import {Application,Container} from "/fleet-pixi.js";
import {linkTraffic} from "/web/src/isometric/links.ts";
import {projectWorldPoint} from "/web/src/isometric/projection.ts";
import {TOWN_SQUARE_HEIGHT} from "/src/world/townSquareLayout.ts";
try {
  const app=new Application();
  await app.init({width:1280,height:920,background:0x282634,autoStart:false,preserveDrawingBuffer:true});
  const frames=new Map();
  for(const [i,kind] of ["bus","truck","taxi","motorbike"].entries()) for(let j=0;j<4;j++) {
    const host=app.stage.addChild(new Container());
    const a=Math.PI*j/2,at=projectWorldPoint({x:100,y:100},TOWN_SQUARE_HEIGHT);
    host.position.set(160+320*j-at.x*.66,158+i*208-at.y*.66);host.scale.set(.66);
    const paint=linkTraffic(host,host,host,frames,()=>{throw Error("unexpected handler")});
    const row=[["fleet",100,100,a,kind,j,2]];
    for(const city of ["town-square","isle/west"]) for(const light of [0,1]) {
      paint(city,0,()=>true,0x706272,light,row,[],[],1);
      const [beams,body,,lenses]=host.children[0].children;
      if(beams.visible!==!!light || lenses.visible!==!!light) throw Error("lamp mismatch "+kind+" "+city);
      const dx=Math.cos(a)-Math.sin(a),dy=(Math.cos(a)+Math.sin(a))*.5;
      const theta=beams.children[0].rotation;
      if(light && dx*Math.cos(theta)+dy*Math.sin(theta)<.9*Math.hypot(dx,dy)) throw Error("reversed lamps "+kind);
      if(kind==="bus" && (body.scale.x<0)!==(j%2===1)) throw Error("mirrored bus");
    }
  }
  app.render();
  window.night=app.canvas.toDataURL();
  document.body.textContent="FLEET_PASS "+(${inspect})(companies,deliveryTruck,vehiclePixelWidth,poseCanvas);
}
catch(e) { document.body.textContent=e.stack; }
</script></body>`;
const web=await createServer({configFile:false,logLevel:"error",publicDir:false,cacheDir:"node_modules/.vite-fleet",
  server:{host:"127.0.0.1",port:0,hmr:false},optimizeDeps:{include:["pixi.js"]},
  plugins:[{name:"fleet-check",
    resolveId(id){if(id==="/fleet-pixi.js") return id;},
    load(id){if(id==="/fleet-pixi.js") return 'export {Application,Container} from "pixi.js";';},
    configureServer(server){
    server.middlewares.use("/fleet-check",(_,res)=>{res.setHeader("Content-Type","text/html");res.end(html);});
  }}]});
let chrome,browser;
try {
  await web.listen();
  chrome=startBrowser("truck-browser");
  await until(()=>chrome.url(),"Chromium");
  browser=await connect(chrome.url());
  const page=await browser.open("fleet",web.resolvedUrls.local[0]+"fleet-check");
  await until(()=>page('document.body?.textContent.startsWith("FLEET_PASS") || document.body?.textContent.includes("Error:")'),"truck frames");
  const result=await page("document.body.textContent");
  if(!result.startsWith("FLEET_PASS")) throw Error(result);
  writeFileSync(resolve(dir,"truck-fleet.png"),Buffer.from(result.split(",")[1],"base64"));
  writeFileSync(resolve(dir,"night-fleet.png"),Buffer.from((await page("window.night")).split(",")[1],"base64"));
  console.log("All suppliers passed 64 heading checks. Both maps passed day and night checks.");
} finally {
  await browser?.close();
  if(chrome && !browser) chrome.child.kill();
  await web.close();
}
