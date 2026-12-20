import { parkFrames } from "./wildlife.js";
import { Assets, Rectangle, Texture } from "pixi.js";
import { ISOMETRIC_TILE_FILES } from "./tiles.js";

const sheets = {
  cafe: ["dining", "chair", "coffee", "espresso", "pastry", "register", "plant", "shelf", "pendant"],
  skyline: ["office", "museum", "tower", "mall", "cinema", "gate", "station", "apartment", "hotel"],
  leisure: ["wheel", "carousel", "playground", "train", "boat", "bridge", "gazebo", "clock", "stage"],
  motors: ["taxi", "ambulance", "bus", "policeCar"].flatMap(key => [key, key + "Back"]),
  village: ["books", "clinic", "mart", "dessert", "arcade", "florist", "post", "bakery", "kape"],
  gardens: ["fountain", "sun", "birds", "lamp", "grill", "juice", "fruit", "blooms",
    "tree", "pink", "palm", "planter", "bench", "parasol", "shelter", "flowers"]
};

// Crop each frame to its connected alpha island. Real sheet gutters are irregular:
// a bus roof may share scan lines with the wheels in the row above it.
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
  const columns = sheet === "motors" ? 2 : sheet === "gardens" ? 4 : 3;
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
  const stride = 142, row = 196;
  const scratch = document.createElement("canvas");
  const buffer = scratch.getContext("2d")!;
  canvas.width = columns * stride;
  canvas.height = rows * row;
  const atlas = new Texture({ source: Texture.from(canvas).source });
  atlas.source.scaleMode = "nearest";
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
    const grid = {skyline:112, village:96, motors:name.startsWith("bus")?100:62,
      leisure:96, gardens:name==="fountain"?68:48, cafe:64}[sheet];
    const ratio = Math.min(grid/w, 186/h);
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
  await Promise.all([
    ...Object.keys(sheets).map(name => loadSheet(name as keyof typeof sheets, frames)),
    ...["grass", "sidewalk", "asphalt", "plaza", "cobblestone", "brick-pavers"].map(async name => {
      const texture = await Assets.load<Texture>(ISOMETRIC_TILE_FILES[name]);
      texture.source.scaleMode = "nearest";
      frames.set(name,texture);
    })
  ]);
  parkFrames((key,board)=>{
    const texture=Texture.from(board);
    texture.source.scaleMode="nearest";
    silhouettes.set(texture,board.getContext("2d")!.getImageData(0,0,board.width,board.height));
    frames.set(key,texture);
  });
  return frames;
}
