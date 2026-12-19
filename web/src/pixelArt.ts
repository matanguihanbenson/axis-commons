import * as PIXI from "pixi.js";

export type PixelGrid = string[];

export interface PixelPalette {
  [key: string]: number | null;
}

const textureCache = new Map<string, PIXI.Texture>();

export function makePixelTexture(
  grid: PixelGrid,
  palette: PixelPalette,
  cacheKey: string
): PIXI.Texture {
  const cached = textureCache.get(cacheKey);
  if (cached) {
    return cached;
  }

  const height = grid.length;
  const width = grid[0]?.length ?? 0;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) {
    throw new Error("Missing canvas context.");
  }

  for (let y = 0; y < height; y += 1) {
    const row = grid[y] ?? "";
    for (let x = 0; x < width; x += 1) {
      const color = palette[row[x] ?? "."];
      if (color === null || color === undefined) {
        continue;
      }
      context.fillStyle = `#${color.toString(16).padStart(6, "0")}`;
      context.fillRect(x, y, 1, 1);
    }
  }

  const source = new PIXI.CanvasSource({ resource: canvas, scaleMode: "nearest" });
  const texture = PIXI.Texture.from(source);
  textureCache.set(cacheKey, texture);
  return texture;
}

export const floorA: PixelGrid = [
  "abababababababab",
  "babababababababa",
  "abababababababab",
  "babababababababa",
  "abababababababab",
  "babababababababa",
  "abababababababab",
  "babababababababa",
  "abababababababab",
  "babababababababa",
  "abababababababab",
  "babababababababa",
  "abababababababab",
  "babababababababa",
  "abababababababab",
  "babababababababa"
];

export const floorB: PixelGrid = [
  "cccccccccccccccc",
  "cddddddddddddddc",
  "cdccccccccccccdc",
  "cdccccccccccccdc",
  "cdccccccccccccdc",
  "cdccccccccccccdc",
  "cdccccccccccccdc",
  "cdccccccccccccdc",
  "cdccccccccccccdc",
  "cdccccccccccccdc",
  "cdccccccccccccdc",
  "cdccccccccccccdc",
  "cdccccccccccccdc",
  "cdccccccccccccdc",
  "cddddddddddddddc",
  "cccccccccccccccc"
];

export const wallTile: PixelGrid = [
  "eeeeeeeeeeeeeeee",
  "effffffffffffffe",
  "effffffffffffffe",
  "effffffffffffffe",
  "eeeeeeeeeeeeeeee",
  "effffffffffffffe",
  "effffffffffffffe",
  "effffffffffffffe",
  "eeeeeeeeeeeeeeee",
  "effffffffffffffe",
  "effffffffffffffe",
  "effffffffffffffe",
  "eeeeeeeeeeeeeeee",
  "effffffffffffffe",
  "effffffffffffffe",
  "eeeeeeeeeeeeeeee"
];

export const counterTile: PixelGrid = [
  "gggggggggggggggg",
  "ghhhhhhhhhhhhhhg",
  "ghhhhhhhhhhhhhhg",
  "ghhhhhhhhhhhhhhg",
  "giiiiiiiiiiiiiig",
  "giiiiiiiiiiiiiig",
  "giiiiiiiiiiiiiig",
  "giiiiiiiiiiiiiig",
  "giiiiiiiiiiiiiig",
  "giiiiiiiiiiiiiig",
  "giiiiiiiiiiiiiig",
  "giiiiiiiiiiiiiig",
  "giiiiiiiiiiiiiig",
  "giiiiiiiiiiiiiig",
  "gjjjjjjjjjjjjjjg",
  "gggggggggggggggg"
];

export const tableTile: PixelGrid = [
  "....kkkkkkkk....",
  "...kllllllllk...",
  "..kllllllllllk..",
  ".kllllllllllllk.",
  "kllllllllllllllk",
  "kllllllllllllllk",
  "kllllllllllllllk",
  "kllllllllllllllk",
  "kllllllllllllllk",
  "kllllllllllllllk",
  "kllllllllllllllk",
  "kllllllllllllllk",
  ".kllllllllllllk.",
  "..kllllllllllk..",
  "...kllllllllk...",
  "....kkkkkkkk...."
];

export const chairTile: PixelGrid = [
  "................",
  "....mmmmmm......",
  "...mnnnnnnm.....",
  "...mnnnnnnm.....",
  "...mnnnnnnm.....",
  "...mnnnnnnm.....",
  "....mmmmmm......",
  ".....m..m.......",
  ".....m..m.......",
  ".....m..m.......",
  "................",
  "................",
  "................",
  "................",
  "................",
  "................"
];

export const cupTile: PixelGrid = [
  "..oo..",
  ".o..o.",
  "o....o",
  "o....o",
  ".oooo.",
  "..pp.."
];

export const stampTile: PixelGrid = [
  "..qq..",
  ".qrrq.",
  "qrrrrq",
  "qrrrrq",
  ".qrrq.",
  "..qq.."
];

export const avatarA: PixelGrid = [
  ".....hhhh.....",
  "....hhhhhh....",
  "....ssssss....",
  "...ssssssss...",
  "...seeesssee...",
  "...ssssssss...",
  "....ssssss....",
  ".....bbbb.....",
  "....bbbbbb....",
  "...bbbbbbbb...",
  "...bbbbbbbb...",
  "...bbbbbbbb...",
  "....bbbbbb....",
  ".....bbbb.....",
  "....b....b....",
  "....b....b...."
];

export const avatarB: PixelGrid = [
  ".....iii......",
  "....iiiii.....",
  "....ssssss....",
  "...ssssssss...",
  "...seeesssee...",
  "...ssssssss...",
  "....ssssss....",
  ".....tttt.....",
  "....tttttt....",
  "...tttttttt...",
  "...tttttttt...",
  "...tttttttt...",
  "....tttttt....",
  ".....tttt.....",
  "....t....t....",
  "....t....t...."
];

export const avatarC: PixelGrid = [
  "....uuuuu.....",
  "...uuuuuuu....",
  "...uuuuuuu....",
  "....ssssss....",
  "...ssssssss...",
  "...seeesssee...",
  "...ssssssss...",
  "....ssssss....",
  ".....vvvv.....",
  "....vvvvvv....",
  "...vvvvvvvv...",
  "...vvvvvvvv...",
  "...vvvvvvvv...",
  "....vvvvvv....",
  "....v....v....",
  "....v....v...."
];

export const avatarD: PixelGrid = [
  ".....wwww.....",
  "....wwwwww....",
  "....wwwwww....",
  "....ssssss....",
  "...ssssssss...",
  "...seeesssee...",
  "...ssssssss...",
  "....ssssss....",
  ".....xxxx.....",
  "....xxxxxx....",
  "...xxxxxxxx...",
  "...xxxxxxxx...",
  "...xxxxxxxx...",
  "....xxxxxx....",
  "....x....x....",
  "....x....x...."
];

export const palettes = {
  floor: {
    a: 0xc9b79c,
    b: 0xbfa889
  },
  floorB: {
    c: 0xe7dfcf,
    d: 0xd8cfbd
  },
  wall: {
    e: 0x7b5a3b,
    f: 0x9b7654
  },
  counter: {
    g: 0x5a3f2a,
    h: 0x7a5a3d,
    i: 0x8b6a4a,
    j: 0x4a3422
  },
  table: {
    k: 0x6b4f34,
    l: 0x8a6847
  },
  chair: {
    m: 0x5a4632,
    n: 0x7a6248
  },
  cup: {
    o: 0xf2eee5,
    p: 0x7a3e1b
  },
  stamp: {
    q: 0xb8860b,
    r: 0xf2d06b
  },
  avatarA: {
    h: 0x5b3a29,
    s: 0xe0b089,
    e: 0x1f2937,
    b: 0x2f6f4f
  },
  avatarB: {
    i: 0x2f3e6f,
    s: 0xd8a37a,
    e: 0x1f2937,
    t: 0x4f6fa8
  },
  avatarC: {
    u: 0x8b5a2b,
    s: 0xe6c29f,
    e: 0x1f2937,
    v: 0x8a3f6f
  },
  avatarD: {
    w: 0x3f2f2f,
    s: 0xc99675,
    e: 0x1f2937,
    x: 0x7a6f4f
  }
};