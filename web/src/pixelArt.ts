import * as PIXI from "pixi.js";

export type PixelGrid = string[];

export interface PixelPalette {
  [key: string]: number | null;
}

const textureCache = new Map<string, PIXI.Texture>();

export function paintPixelGrid(
  canvas: HTMLCanvasElement,
  grid: PixelGrid,
  palette: PixelPalette
): void {
  const height = grid.length;
  const width = grid[0]?.length ?? 0;
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) {
    throw new Error("Missing canvas context.");
  }
  context.clearRect(0, 0, width, height);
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
}

export function makePixelTexture(
  grid: PixelGrid,
  palette: PixelPalette,
  cacheKey: string
): PIXI.Texture {
  const cached = textureCache.get(cacheKey);
  if (cached) {
    return cached;
  }

  const canvas = document.createElement("canvas");
  paintPixelGrid(canvas, grid, palette);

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


export const townPaving: PixelGrid = [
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

export const townGrass: PixelGrid = [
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

export const townPath: PixelGrid = [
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

export const townFountain: PixelGrid = [
  "................",
  "....gggggggg....",
  "...ghhhhhhhhg...",
  "..ghiiiiiiiihg..",
  "..ghijjjjjjihg..",
  "..ghijjjjjjihg..",
  "..ghijjjjjjihg..",
  "..ghijjjjjjihg..",
  "..ghijjjjjjihg..",
  "..ghijjjjjjihg..",
  "..ghiiiiiiiihg..",
  "...ghhhhhhhhg...",
  "....gggggggg....",
  "......kkkk......",
  "......kkkk......",
  "................"
];

export const townBuilding: PixelGrid = [
  "llllllllllllllll",
  "lmmmmmmmmmmmmmmml",
  "lmnnnnnnnnnnnnnml",
  "lmnnnnnnnnnnnnnml",
  "lmmmmmmmmmmmmmmml",
  "lmnnnnnnnnnnnnnml",
  "lmnnnnnnnnnnnnnml",
  "lmmmmmmmmmmmmmmml",
  "lmnnnnnnnnnnnnnml",
  "lmnnnnnnnnnnnnnml",
  "lmmmmmmmmmmmmmmml",
  "lmnnnnnnnnnnnnnml",
  "lmnnnnnnnnnnnnnml",
  "lmmmmmmmmmmmmmmml",
  "loooooooooooooool",
  "llllllllllllllll"
];

export const townDoorCafe: PixelGrid = [
  "................",
  "....pppppppp....",
  "...pqqqqqqqqp...",
  "...pqqqqqqqqp...",
  "...pqqrrrrqqp...",
  "...pqqrrrrqqp...",
  "...pqqrrrrqqp...",
  "...pqqrrrrqqp...",
  "...pqqrrrrqqp...",
  "...pqqrrrrqqp...",
  "...pqqrrrrqqp...",
  "...pqqrrrrqqp...",
  "...pqqqqqqqqp...",
  "...pppppppppp...",
  "................",
  "................"
];

export const townDoorLocked: PixelGrid = [
  "................",
  "....ssssssss....",
  "...stttttttts...",
  "...stttttttts...",
  "...sttuuut tts...",
  "...sttuuut tts...",
  "...sttuuut tts...",
  "...sttuuut tts...",
  "...sttuuut tts...",
  "...sttuuut tts...",
  "...sttuuut tts...",
  "...sttuuut tts...",
  "...stttttttts...",
  "...ssssssssss...",
  "................",
  "................"
];

export const townTree: PixelGrid = [
  "......uuuu......",
  ".....uuuuuu.....",
  "....uuuuuuuu....",
  "...uuuuuuuuuu...",
  "..uuuuuuuuuuuu..",
  "..uuuuuuuuuuuu..",
  "...uuuuuuuuuu...",
  "....uuuuuuuu....",
  ".....uuuuuu.....",
  "......vvvv......",
  "......vvvv......",
  "......vvvv......",
  "......vvvv......",
  "......vvvv......",
  ".....vvvvvv.....",
  "................"
];

export const townBench: PixelGrid = [
  "................",
  "................",
  "..wwwwwwwwww....",
  "..wxxxxxxxxw....",
  "..wxxxxxxxxw....",
  "..wwwwwwwwww....",
  "....w....w......",
  "....w....w......",
  "................",
  "................",
  "................",
  "................",
  "................",
  "................",
  "................",
  "................"
];

export const townLamp: PixelGrid = [
  "......yyyy......",
  ".....yyyyyy.....",
  "......yyyy......",
  ".......zz.......",
  ".......zz.......",
  ".......zz.......",
  ".......zz.......",
  ".......zz.......",
  ".......zz.......",
  ".......zz.......",
  ".......zz.......",
  "......zzzz......",
  ".....zzzzzz.....",
  "................",
  "................",
  "................"
];

export const townFlower: PixelGrid = [
  "................",
  ".....AAAA.......",
  "....ABABA.......",
  ".....AAA........",
  "......C.........",
  "......C.........",
  "......C.........",
  "................",
  "................",
  "................",
  "................",
  "................",
  "................",
  "................",
  "................",
  "................"
];

export const townPlanter: PixelGrid = [
  "................",
  "....BBBBBB......",
  "...BCCCCCCB.....",
  "...BCCCCCCB.....",
  "...BCCCCCCB.....",
  "....BBBBBB......",
  "......DDDD......",
  "......DDDD......",
  "......DDDD......",
  "......DDDD......",
  "................",
  "................",
  "................",
  "................",
  "................",
  "................"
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

export const lotDirt: PixelGrid = [
  "abababababababab",
  "babababababababa",
  "ababcbababababab",
  "babababababcbaba",
  "abababababababab",
  "bababcbababababa",
  "ababababababcbab",
  "babababababababa",
  "abababcbabababab",
  "babababababababa",
  "abababababcbabab",
  "babababababababa",
  "ababcbababababab",
  "babababababababa",
  "abababababababab",
  "babababababababa"
];

export const lotMarker: PixelGrid = [
  "................",
  "....kkkkkkkk....",
  "....kffffffk....",
  "....kfFffFfk....",
  "....kffffffk....",
  "....kffffffk....",
  "....kkkkkkkk....",
  ".......pp.......",
  ".......pp.......",
  ".......pp.......",
  ".......pp.......",
  ".......pp.......",
  ".......pp.......",
  "......pppp......",
  ".....pppppp.....",
  "................"
];

export const houseCottage: PixelGrid = [
  "................",
  ".......cc.......",
  "......cccc......",
  ".....rrrrrr.....",
  "....rRRrrRRr....",
  "...rRRrrrrRRr...",
  "..rRRrrrrrrRRr..",
  ".rRRrrrrrrrrRRr.",
  "rrrrrrrrrrrrrrrr",
  ".kwwwwwwwwwwwwk.",
  ".kwwgGwwwgGwwwk.",
  ".kwwggwwwggwwwk.",
  ".kwwwwwwwwwwwwk.",
  ".kwwwddddwwwwwk.",
  ".kwwwddddwwwwwk.",
  ".kkkkkkkkkkkkkk."
];

export const houseTownhouse: PixelGrid = [
  "................",
  "....rrrrrrrr....",
  "...rRRRRRRRRr...",
  "...rRrrrrrrRr...",
  "...rRBBBBBBRr...",
  "...rRBBBBBBRr...",
  "...rRBBBBBBRr...",
  "...rRBBBBBBRr...",
  "...rRBBBBBBRr...",
  "...rRBBBBBBRr...",
  "...rRBBggBBRr...",
  "...rRBBggBBRr...",
  "...rRBBBBBBRr...",
  "...rrBBddBBrr...",
  "...kkkkkkkkkk...",
  "................"
];

export const houseShopHouse: PixelGrid = [
  "................",
  "..aaaaaaaaaaaa..",
  "..aAaAaAaAaAaA..",
  "..aaaaaaaaaaaa..",
  "..kwwwwwwwwwwk..",
  "..kwbbbbbbbbwk..",
  "..kwbggggggbwk..",
  "..kwbggggggbwk..",
  "..kwbggggggbwk..",
  "..kwbbbbbbbbwk..",
  "..kwwwwwwwwwwk..",
  "..kwwddwwddwwk..",
  "..kwwddwwddwwk..",
  "..kwwwwwwwwwwk..",
  "..kkkkkkkkkkkk..",
  "................"
];

export const buildFoundation: PixelGrid = [
  "................",
  "................",
  "................",
  "................",
  "................",
  "................",
  "................",
  "................",
  "................",
  "................",
  "................",
  "................",
  "..ssssssssssss..",
  "..sSSSSSSSSSSs..",
  "..ssssssssssss..",
  "..sSSSSSSSSSSs.."
];

export const buildFrame: PixelGrid = [
  "................",
  "................",
  "................",
  "..wwwwwwwwwwww..",
  "..wWWwWWWWWWwW..",
  "..wwwwwwwwwwww..",
  "..wWWw......wW..",
  "..wWWw......wW..",
  "..wWWw......wW..",
  "..wWWw......wW..",
  "..wWWw......wW..",
  "..wWWw......wW..",
  "..wWWw......wW..",
  "..wWWw......wW..",
  "..wwwwwwwwwwww..",
  "................"
];

export const buildWalls: PixelGrid = [
  "................",
  "................",
  "................",
  "..kkkkkkkkkkkk..",
  "..kPPPPPPPPPPk..",
  "..kPppppppppPk..",
  "..kPppppppppPk..",
  "..kPppppppppPk..",
  "..kPppppppppPk..",
  "..kPppppppppPk..",
  "..kPppppppppPk..",
  "..kPppppppppPk..",
  "..kPppppppppPk..",
  "..kPppppppppPk..",
  "..kkkkkkkkkkkk..",
  "................"
];

export const buildRoof: PixelGrid = [
  "................",
  ".....rrrrrr.....",
  "....rRRrrRRr....",
  "...rRRrrrrRRr...",
  "..rRRrrrrrrRRr..",
  ".rRRrrrrrrrrRRr.",
  "rrrrrrrrrrrrrrrr",
  "..kPppppppppPk..",
  "..kPppppppppPk..",
  "..kPppppppppPk..",
  "..kPppppppppPk..",
  "..kPppppppppPk..",
  "..kPppppppppPk..",
  "..kPppppppppPk..",
  "..kkkkkkkkkkkk..",
  "................"
];

export const buildFinishing: PixelGrid = [
  "................",
  ".....rrrrrr.....",
  "....rRRrrRRr....",
  "...rRRrrrrRRr...",
  "..rRRrrrrrrRRr..",
  ".rRRrrrrrrrrRRr.",
  "rrrrrrrrrrrrrrrr",
  "..kPPPPPPPPPPk..",
  "..kPppppppppPk..",
  "..kPpggppggpPk..",
  "..kPpggppggpPk..",
  "..kPppppppppPk..",
  "..kPppddddppPk..",
  "..kPppddddppPk..",
  "..kkkkkkkkkkkk..",
  "................"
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

  townPaving: {
    a: 0x9f8f7a,
    b: 0x8f7f6a
  },
  townGrass: {
    c: 0x6f9f5f,
    d: 0x5f8f4f
  },
  townPath: {
    e: 0xb7a88f,
    f: 0xa7987f
  },
  townFountain: {
    g: 0x7a7a7a,
    h: 0x9a9a9a,
    i: 0x5fa8d3,
    j: 0x8fc7e8,
    k: 0x6a6a6a
  },
  townBuilding: {
    l: 0x6b4f34,
    m: 0x8a6847,
    n: 0x5a3f2a,
    o: 0x4a3422
  },
  townDoorCafe: {
    p: 0x6b4f34,
    q: 0x8a6847,
    r: 0x3b2a1a
  },
  townDoorLocked: {
    s: 0x6b4f34,
    t: 0x8a6847,
    u: 0x3b2a1a
  },
  townTree: {
    u: 0x2f6f3f,
    v: 0x4a3422
  },
  townBench: {
    w: 0x6b4f34,
    x: 0x8a6847
  },
  townLamp: {
    y: 0xf2d06b,
    z: 0x4a4a4a
  },
  townFlower: {
    A: 0xe85d75,
    B: 0xffffff,
    C: 0x2f6f3f
  },
  townPlanter: {
    B: 0x6b4f34,
    C: 0x2f6f3f,
    D: 0x4a3422
  },

  avatarD: {
    w: 0x3f2f2f,
    s: 0xc99675,
    e: 0x1f2937,
    x: 0x7a6f4f
  },
  lotDirt: {
    a: 0xb89a6f,
    b: 0xa88a5f,
    c: 0x8f7750
  },
  lotMarker: {
    p: 0x6b4f34,
    q: 0x8a6847,
    k: 0x4a3422,
    f: 0xd85a5a,
    F: 0xf2c06b
  },
  houseCottage: {
    r: 0x9c4a3c,
    R: 0xb85c4a,
    w: 0xe8dcc0,
    W: 0xd4c4a4,
    d: 0x6b4f34,
    g: 0x8fc7e8,
    G: 0x5fa8d3,
    c: 0x7a5a3d,
    k: 0x4a3422
  },
  houseTownhouse: {
    r: 0x4f6fa8,
    R: 0x6f8fc8,
    B: 0xb86b4a,
    d: 0x4a3422,
    g: 0x8fc7e8,
    k: 0x3b2a1a
  },
  houseShopHouse: {
    a: 0xd85a5a,
    A: 0xf2eee5,
    w: 0xe8dcc0,
    b: 0x6b4f34,
    g: 0x8fc7e8,
    d: 0x4a3422,
    k: 0x3b2a1a
  },
  buildStage: {
    s: 0x8a8a8a,
    S: 0xb0b0b0,
    w: 0x8a6847,
    W: 0xb08a5a,
    p: 0xe8dcc0,
    P: 0xd4c4a4,
    r: 0x9c4a3c,
    R: 0xb85c4a,
    d: 0x6b4f34,
    g: 0x8fc7e8,
    k: 0x4a3422
  }
};

export const blueprintArt: Record<string, { grid: PixelGrid; palette: PixelPalette }> = {
  cottage: { grid: houseCottage, palette: palettes.houseCottage },
  townhouse: { grid: houseTownhouse, palette: palettes.houseTownhouse },
  "shop-house": { grid: houseShopHouse, palette: palettes.houseShopHouse }
};

export const buildStageArt: Array<{ grid: PixelGrid; palette: PixelPalette }> = [
  { grid: buildFoundation, palette: palettes.buildStage },
  { grid: buildFrame, palette: palettes.buildStage },
  { grid: buildWalls, palette: palettes.buildStage },
  { grid: buildRoof, palette: palettes.buildStage },
  { grid: buildFinishing, palette: palettes.buildStage }
];