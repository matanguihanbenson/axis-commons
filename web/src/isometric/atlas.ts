import {facade} from "./civic.js";
import { spritePages } from "./spritePages.js";
import { houseArt } from "./houseArt.js";
import { exposure, exposurePixels, motorArt } from "./motorArt.js";
import { Assets, Rectangle, Texture } from "pixi.js";
import { ISOMETRIC_TILE_FILES } from "./tiles.js";

const sheets = {
  cafe: ["dining", "chair", "coffee", "espresso", "pastry", "register", "plant", "shelf", "pendant"],
  skyline: ["office", "museum", "tower", "mall", "cinema", "gate", "station", "apartment", "hotel"],
  leisure: ["wheel", "carousel", "playground", "train", "boat", "bridge", "gazebo", "clock", "stage"],
  village: ["books", "clinic", "mart", "dessert", "arcade", "florist", "post", "bakery", "kape"],
  gardens: ["fountain", "sun", "birds", "lamp", "grill", "juice", "fruit", "blooms",
    "tree", "pink", "palm", "planter", "bench", "parasol", "shelter", "flowers"]
};

// Crop each frame to its connected alpha island. Real sheet gutters are irregular:
// one roof may share scan lines with the storefront in the row above it.
async function loadSheet(sheet: keyof typeof sheets, frames: Map<string, Texture>) {
  const image = new Image();
  image.src = "/assets/city/" + sheet + ".png";
  await image.decode();
  const { width, height } = image;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d")!;
  ctx.drawImage(image, 0, 0);
  const pixels = ctx.getImageData(0, 0, width, height);
  const labels = new Uint8Array(width * height);
  const queue = new Int32Array(labels.length);
  const columns = sheet === "gardens" ? 4 : 3;
  const rows = sheets[sheet].length / columns;
  const bounds = sheets[sheet].map((name, index) => {
    let left = width, top = height, right = 0, bottom = 0;
    let length = 0;
    function visit(i: number) {
      if (i < 0 || i >= labels.length || labels[i] || pixels.data[i * 4 + 3] < 124) return;
      labels[i] = index + 1;
      queue[length++] = i;
    }
    const cx = Math.floor((index % columns + 0.5) * width / columns);
    const cy = Math.floor((Math.floor(index / columns) + 0.5) * height / rows);
    for (let d = 0; d < height / rows / 3 && !length; d++) visit((cy + d) * width + cx);
    for (let i = 0; i < length; i++) {
      const p = queue[i], x = p % width, y = Math.floor(p / width);
      left = Math.min(x, left);
      right = Math.max(x, right);
      top = Math.min(y, top);
      bottom = Math.max(y, bottom);
      if (x) visit(p - 1);
      if (x + 1 < width) visit(p + 1);
      visit(p - width);
      visit(p + width);
    }
    if (length < 500) throw new Error("Missing city frame " + name);
    return { name, left, top, w: right - left + 1, h: bottom - top + 1 };
  });
  // Resolve the source paintings into one fixed pixel grid per model. Resampling at
  // camera scale would change each outline as the model crosses screen pixels.
  const structures=sheet==="skyline" || sheet==="village" || sheet==="leisure";
  const stride = structures?294:172, row = structures?372:204;
  const scratch = document.createElement("canvas");
  const buffer = scratch.getContext("2d")!;
  canvas.width = columns * stride;
  canvas.height = rows * row;
  const atlas = new Texture({ source: Texture.from(canvas).source });
  atlas.source.scaleMode = structures?"linear":"nearest";
  bounds.forEach(({ name, left, top, w, h }, index) => {
    const x = index % columns * stride + 3, y = Math.floor(index / columns) * row + 3;
    const frame = ctx.createImageData(w, h);
    const rgba = new Uint32Array(frame.data.buffer);
    const source = new Uint32Array(pixels.data.buffer);
    for (let j = 0; j < h; j++) {
      for (let i = 0; i < w; i++) {
        const p = (top + j) * width + left + i;
        if (labels[p] === index + 1) rgba[j * w + i] = source[p];
      }
    }
    scratch.width = w;
    scratch.height = h;
    buffer.putImageData(frame, 0, 0);
    const grid = {skyline:286, village:272,
      leisure:232, gardens:name==="fountain"?160:112, cafe:112}[sheet];
    const ratio = Math.min(1, grid/w, (row-8)/h);
    const fw = Math.round(w*ratio), fh = Math.round(h*ratio);
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(scratch, x, y, fw, fh);
    const tile = ctx.getImageData(x,y,fw,fh);
    for (let i=0;i<tile.data.length;i+=4) {
      tile.data[i+3] = tile.data[i+3] >= 134 ? 255 : 0;
      for (let c=i;c<i+3;c++) tile.data[c] = Math.round(tile.data[c]/16)*16;
    }
    ctx.putImageData(tile,x,y);
    const texture = new Texture({source:atlas.source, frame:new Rectangle(x,y,fw,fh)});
    silhouettes.set(texture,tile);
    frames.set(name,texture);
  });
  atlas.source.update();
}

const silhouettes = new WeakMap<Texture,ImageData>();

export function opaque(texture:Texture, u:number, v:number) {
  const pixels = silhouettes.get(texture);
  if (u<0 || v<0 || u>=1 || v>=1 || !pixels) return false;
  return !!pixels.data[(Math.floor(v*pixels.height)*pixels.width + Math.floor(u*pixels.width))*4+3];
}

export async function loadCity() {
  const frames = new Map<string, Texture>();
  const [wildlife]=await Promise.all([
    import("./wildlife.js"),
    ...Object.keys(sheets).map(name => loadSheet(name as keyof typeof sheets, frames)),
    ...["grass", "sidewalk", "asphalt", "plaza", "cobblestone", "brick-pavers"].map(async name => {
      const texture = await Assets.load<Texture>(ISOMETRIC_TILE_FILES[name]);
      texture.source.scaleMode = "nearest";
      frames.set(name,texture);
    })
  ]);
  const overlays=new Map<string,HTMLCanvasElement>();
  const add=(key:string,board:HTMLCanvasElement)=>{
    if(key.endsWith("Snow") || key.endsWith("Lit")) overlays.set(key,board);
    else addTo(frames,key,board);
  };
  wildlife.parkFrames(add);
  // Adapt the tall office facade as a hospital ward with a roof cross.
  const copy=(key:string)=>{
    const pixels=silhouettes.get(frames.get(key)!)!;
    const canvas=document.createElement("canvas");
    canvas.width=pixels.width;canvas.height=pixels.height+6;
    const ctx=canvas.getContext("2d")!;
    ctx.putImageData(pixels,0,6);
    return {canvas,ctx};
  };
  const {canvas,ctx}=copy("office");
  ctx.save();
  ctx.translate(canvas.width/2-56,0);
  const sign=(x:number,y:number,width:number,height:number,color:string)=>{
    ctx.fillStyle=color; ctx.fillRect(x,y,width,height);
  };
  sign(42,0,27,26,"#342e43"); sign(43,1,25,24,"#ffffdf");
  sign(46,9,19,7,"#df3849"); sign(52,3,7,19,"#df3849");
  sign(23,canvas.height-43,66,15,"#26304a");sign(24,canvas.height-42,64,13,"#fff1d7");
  ctx.fillStyle="#a92f36";ctx.font="bold 12px monospace";ctx.fillText("HOSPITAL",27,canvas.height-32);
  ctx.restore();
  add("hospital",canvas);
  add("house",houseArt());
  for(const name of [...sheets.skyline,...sheets.village,"house","hospital","tree","pink","palm"]) {
    const pixels=silhouettes.get(frames.get(name)!)!;
    add(name+"Snow",exposure(pixels,true));
    if(!["tree","pink","palm"].includes(name)) add(name+"Lit",exposure(pixels,false,name));
  }
  for(const [key,label,floors] of [["policeHQ","City Police",4],["precinct","Precinct",1]] as const) {
    add(key,facade(label,"#284982",floors));
    add(key+"Lit",facade(label,"#284982",floors,true));
    add(key+"Snow",exposure(silhouettes.get(frames.get(key)!)!,true));
  }
  for(const suffix of ["Lit","Snow"])
    packOverlays(frames,[...overlays].filter(([name])=>name.endsWith(suffix)));
  return frames;
}

// Adjacent buildings used to switch GPU textures on every illuminated
// facade. Keep the original pixels and filtering. Snow gets its own page
// so a rainy night never needs to upload the winter artwork.
function packOverlays(frames:Map<string,Texture>,items:[string,HTMLCanvasElement][]) {
  const sheet=document.createElement("canvas");
  let x=0,y=0,row=0,width=0;
  const slots=items.sort((a,b)=>b[1].height-a[1].height).map(([key,board])=>{
    if(x && x+board.width+2>1536) {y+=row;row=x=0;}
    const frame=new Rectangle(x+1,y+1,board.width,board.height);
    x+=board.width+2;
    width=Math.max(width,x);
    row=Math.max(row,board.height+2);
    return {key,board,frame};
  });
  sheet.width=width;sheet.height=y+row;
  const ctx=sheet.getContext("2d")!;
  for(const {board,frame} of slots) {
    const {x,y,width:w,height:h}=frame;
    ctx.drawImage(board,x,y);
    // Repeat the edge texels to match clamp-to-edge linear sampling.
    for(const [src,dst] of [[0,x-1],[w-1,x+w]]) ctx.drawImage(board,src,0,1,h,dst,y,1,h);
    for(const [src,dst] of [[y,y-1],[y+h-1,y+h]]) ctx.drawImage(sheet,x-1,src,w+2,1,x-1,dst,w+2,1);
  }
  const source=Texture.from(sheet,true).source;
  source.scaleMode="linear";
  for(const {key,board,frame} of slots) {
    const texture=new Texture({source,frame});
    if(key==="apartmentLit") silhouettes.set(texture,board.getContext("2d")!.getImageData(0,0,board.width,board.height));
    frames.set(key,texture);
  }
}

function addTo(frames:Map<string,Texture>,key:string,board:HTMLCanvasElement) {
  const texture=Texture.from(board);
  texture.source.scaleMode=/^(house|hospital)$/.test(key)?"linear":"nearest";
  silhouettes.set(texture,board.getContext("2d")!.getImageData(0,0,board.width,board.height));
  frames.set(key,texture);
}

const smallCars=spritePages(),largeCars=spritePages();
// Project each visible orientation once. Parked vehicles never need an atlas.
export function turnFrame(frames:Map<string,Texture>,model:number,back:boolean,yaw:number,
  service?:import("../../../src/world/city/trafficRoutes.js").VehicleKind,door=0) {
  const key=(service?"fleet/"+service+"/"+door:"auto"+model)+(back?"Back":"")+(yaw?"/"+yaw:"");
  if(!frames.has(key)) {
    const body=motorArt(model,back,yaw,service,door);
    const pixels=body.getContext("2d")!.getImageData(0,0,body.width,body.height);
    const append=body.width>80?largeCars:smallCars;
    frames.set(key,append(pixels)[0]);
    frames.set(key+"Lit",append(exposurePixels(pixels,false,true))[0]);
  }
  return key;
}

// Project the two visible apartment faces onto five floors, four units per
// floor. Mask the painted glass only, leaving the shared entry illuminated.
// All copies of a facade use the same unit boundaries. Compute them once
// and share exactly matching light patterns across the active blocks.
const facades=new WeakMap<Texture,{indices:number[][];active:Map<number,{texture:Texture;refs:number}>}>();
export function apartmentWindows(texture:Texture) {
  const {width:w,height:h,data}=silhouettes.get(texture)!;
  let cache=facades.get(texture);
  if(!cache) {
    const indices=Array.from({length:21},()=>[] as number[]);
    for(let i=3;i<data.length;i+=4) {
      if(!data[i]) continue;
      const x=((i-3)/4)%w,y=Math.floor((i-3)/4/w);
      const depth=(y+Math.abs(x-w/2)*.45)/h;
      const floor=Math.max(0,Math.min(4,Math.floor((.87-depth)/.123)));
      indices[depth>.87?20:floor*4+Math.min(3,Math.floor(x*4/w))].push(i);
    }
    cache={indices,active:new Map()};
    facades.set(texture,cache);
  }
  const {indices,active}=cache;
  let last:number|undefined;
  function release() {
    if(last===undefined) return;
    const entry=active.get(last)!;
    if(--entry.refs===0) {entry.texture.destroy(true);active.delete(last);}
    last=undefined;
  }
  return {release,update(mask:number) {
    if(mask===last) return active.get(mask)!.texture;
    release();
    let entry=active.get(mask);
    if(!entry) {
      const canvas=document.createElement("canvas");
      canvas.width=w;canvas.height=h;
      const ctx=canvas.getContext("2d")!,image=ctx.createImageData(w,h);
      image.data.set(data);
      for(let unit=0;unit<20;unit++) if(!(mask&(1<<unit)))
        for(const offset of indices[unit]) image.data[offset]=0;
      ctx.putImageData(image,0,0);
      const result=Texture.from(canvas,true);
      result.source.scaleMode="linear";
      active.set(mask,entry={texture:result,refs:0});
    }
    entry.refs++;last=mask;
    return entry.texture;
  }};
}
