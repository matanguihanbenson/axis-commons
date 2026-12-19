import { LOT_SPECS } from "./homes.js";

export const TOWN_SQUARE_ID = "town-square";

const WIDTH = 48;
const HEIGHT = 48;
const LAYOUT: string[][] = Array.from({ length: HEIGHT }, () => Array.from({ length: WIDTH }, () => "G"));

export const TOWN_SQUARE_ROADS = [
  { id: "north-avenue", startY: 8, endY: 10, crossings: [4, 12, 20, 28, 36, 44] },
  { id: "market-avenue", startY: 19, endY: 21, crossings: [4, 12, 20, 28, 36, 44] },
  { id: "plaza-avenue", startY: 30, endY: 32, crossings: [4, 12, 20, 28, 36, 44] },
  { id: "garden-avenue", startY: 41, endY: 43, crossings: [4, 12, 20, 28, 36, 44] }
] as const;

export const TOWN_SQUARE_BUILDING_FOOTPRINTS = [
  { id: "leaf-and-page", label: "BOOKS", x: 5, y: 1, width: 4, depth: 2 },
  { id: "bright-care", label: "CLINIC", x: 15, y: 1, width: 4, depth: 2 },
  { id: "corner-mart", label: "MART", x: 27, y: 1, width: 4, depth: 2 },
  { id: "sweet-corner", label: "DESSERT", x: 38, y: 1, width: 4, depth: 2 },
  { id: "little-arcade", label: "ARCADE", x: 4, y: 13, width: 4, depth: 2 },
  { id: "petal-lane", label: "FLOWERS", x: 15, y: 13, width: 4, depth: 2 },
  { id: "post-office", label: "POST", x: 30, y: 13, width: 4, depth: 2 },
  { id: "warm-loaves", label: "BAKERY", x: 39, y: 13, width: 4, depth: 2 },
  { id: "story-house", label: "LIBRARY", x: 4, y: 35, width: 4, depth: 2 },
  { id: "makers-studio", label: "STUDIO", x: 14, y: 35, width: 4, depth: 2 },
  { id: "fresh-market", label: "GROCER", x: 30, y: 35, width: 4, depth: 2 },
  { id: "green-steps", label: "GARDEN", x: 39, y: 35, width: 4, depth: 2 },
  { id: "tambayan-cafe", label: "KAPE", x: 30, y: 24, width: 4, depth: 3 }
] as const;

export const TOWN_SQUARE_BUS_TERMINAL = { x: 20, y: 12, width: 10, depth: 6 } as const;

function setRect(x: number, y: number, width: number, height: number, value: string): void {
  for (let row = y; row < y + height; row += 1) {
    for (let column = x; column < x + width; column += 1) {
      if (row >= 0 && row < HEIGHT && column >= 0 && column < WIDTH) {
        LAYOUT[row][column] = value;
      }
    }
  }
}

function fillOpenRow(y: number, value: string): void {
  for (let x = 0; x < WIDTH; x += 1) {
    if (LAYOUT[y][x] === "G") {
      LAYOUT[y][x] = value;
    }
  }
}

function setProp(x: number, y: number, value: string): void {
  if (LAYOUT[y]?.[x] === "G" || LAYOUT[y]?.[x] === "P" || LAYOUT[y]?.[x] === "S") {
    LAYOUT[y][x] = value;
  }
}

// Sidewalk loops link the four districts; roads and building footprints are placed over them.
for (const y of [7, 11, 18, 22, 29, 33, 40, 44]) {
  fillOpenRow(y, "S");
}
for (const x of [3, 11, 19, 27, 35, 43]) {
  for (let y = 0; y < HEIGHT; y += 1) {
    if (LAYOUT[y][x] === "G") {
      LAYOUT[y][x] = "S";
    }
  }
}

for (const road of TOWN_SQUARE_ROADS) {
  const centerY = Math.floor((road.startY + road.endY) / 2);
  for (let y = road.startY; y <= road.endY; y += 1) {
    for (let x = 0; x < WIDTH; x += 1) {
      LAYOUT[y][x] = y === centerY ? "M" : "A";
    }
    for (const x of road.crossings) {
      LAYOUT[y][x] = "X";
    }
  }
}

// Four walkable commons break up the shop blocks and give each district a center.
setRect(20, 23, 9, 7, "P");
setRect(3, 23, 9, 7, "P");
setRect(36, 23, 9, 7, "P");
setRect(20, 34, 9, 6, "P");

for (const building of TOWN_SQUARE_BUILDING_FOOTPRINTS) {
  setRect(building.x, building.y, building.width, building.depth, "B");
}
setRect(TOWN_SQUARE_BUS_TERMINAL.x, TOWN_SQUARE_BUS_TERMINAL.y, TOWN_SQUARE_BUS_TERMINAL.width, TOWN_SQUARE_BUS_TERMINAL.depth, "Q");

for (const lot of LOT_SPECS) {
  for (const tile of lot.tiles) {
    LAYOUT[tile.y][tile.x] = "G";
  }
}

for (const [x, y, code] of [
  [5, 24, "T"], [10, 24, "T"], [4, 28, "T"], [8, 28, "E"],
  [23, 26, "F"], [21, 24, "J"], [27, 28, "J"], [24, 29, "E"],
  [38, 24, "W"], [41, 24, "R"], [39, 28, "E"], [43, 28, "T"],
  [21, 37, "T"], [27, 37, "T"], [24, 39, "E"], [17, 25, "J"],
  [32, 28, "J"], [13, 15, "R"], [24, 15, "W"], [35, 15, "R"]
] as [number, number, string][]) {
  setProp(x, y, code);
}

const CAFE_DOOR = { x: 29, y: 25 };
LAYOUT[CAFE_DOOR.y][CAFE_DOOR.x] = "D";

const TILE_NAMES: Record<string, string> = {
  G: "grass",
  P: "plaza",
  S: "sidewalk",
  F: "fountain",
  B: "building",
  Q: "busTerminal",
  D: "doorCafe",
  L: "doorLocked",
  J: "lamp",
  T: "tree",
  E: "bench",
  W: "flower",
  R: "planter",
  A: "road",
  M: "roadMark",
  X: "crosswalk"
};

const BLOCKED_KINDS = new Set(["fountain", "building", "busTerminal", "tree", "bench", "lamp", "planter", "road", "roadMark", "doorLocked"]);

export const TOWN_SQUARE_WIDTH = WIDTH;
export const TOWN_SQUARE_HEIGHT = HEIGHT;
export const townSquareTiles: string[][] = LAYOUT.map((row) => row.map((code) => TILE_NAMES[code] ?? "grass"));

export const townSquareBlocked = new Set<string>();
for (let y = 0; y < LAYOUT.length; y += 1) {
  for (let x = 0; x < LAYOUT[y].length; x += 1) {
    const kind = TILE_NAMES[LAYOUT[y][x]] ?? "grass";
    if (BLOCKED_KINDS.has(kind)) {
      townSquareBlocked.add(`${x},${y}`);
    }
  }
}

export const TOWN_SQUARE_CAFE_DOOR = CAFE_DOOR;
export const TOWN_SQUARE_SPAWN = { x: 24, y: 27 };
