import { Assets, Rectangle, Texture } from "pixi.js";
import { ISOMETRIC_TILE_FILES } from "./tiles.js";

const sheets = {
  cafe: ["dining", "chair", "coffee", "espresso", "pastry", "register", "plant", "shelf", "pendant"],
  people: ["police", "doctor", "medic", "nurse", "cashier", "taxi-driver", "bus-driver", "patient",
    "chef", "barista", "postman", "gardener", "red", "blue", "shopper", "elder"],
  work: ["medic0", "medic1", "tend", "push", "taxi-driver0", "open", "police0", "signal",
    "construction-worker", "architect", "engineer", "waiter", "shopper0", "shopper1", "elder0", "elder1"],
  walk: ["blue", "blueBack", "red", "redBack"].flatMap(key => [0, 1, 2, 3].map(i => key + i)),
  fleet: ["taxi", "ambulance", "bus", "policeCar"].flatMap(key => [key, key + "Back"]),
  shops: ["books", "clinic", "mart", "dessert", "arcade", "florist", "post", "bakery", "kape"],
  park: ["fountain", "sun", "birds", "lamp", "grill", "juice", "fruit", "blooms",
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
  const columns = sheet === "shops" || sheet === "cafe" ? 3 : sheet === "fleet" ? 2 : 4;
  const rows = sheets[sheet].length / columns;
  const bounds = sheets[sheet].map((name, index) => {
    let left = width, top = height, right = 0, bottom = 0;
    let length = 0;
    function visit(i: number) {
      if (i < 0 || i >= labels.length || labels[i] || pixels.data[i * 4 + 3] < 25) return;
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
  const stride = Math.max(...bounds.map(b => b.w)) + 6;
  const row = Math.max(...bounds.map(b => b.h)) + 6;
  canvas.width = columns * stride;
  canvas.height = rows * row;
  const atlas = new Texture({ source: Texture.from(canvas).source });
  atlas.source.scaleMode = "linear";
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
    ctx.putImageData(frame, x, y);
    frames.set(name, new Texture({ source: atlas.source, frame: new Rectangle(x, y, w, h) }));
  });
  atlas.source.update();
}

export async function loadCity() {
  const frames = new Map<string, Texture>();
  await Promise.all([
    ...Object.keys(sheets).map(name => loadSheet(name as keyof typeof sheets, frames)),
    ...["grass", "sidewalk", "asphalt", "plaza", "cobblestone", "brick-pavers"].map(async name => {
      frames.set(name, await Assets.load<Texture>(ISOMETRIC_TILE_FILES[name]));
    })
  ]);
  return frames;
}
