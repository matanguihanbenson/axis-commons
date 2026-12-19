export const TOWN_SQUARE_ID = "town-square";

const WIDTH = 16;
const HEIGHT = 18;
const LAYOUT: string[][] = Array.from({ length: HEIGHT }, () => Array.from({ length: WIDTH }, () => "G"));
export const TOWN_SQUARE_ROADS = [
  { id: "north-avenue", startY: 3, endY: 5, crossings: [2, 8, 13] },
  { id: "south-avenue", startY: 12, endY: 14, crossings: [2, 8, 13] }
] as const;

function fillRow(y: number, value: string): void {
  LAYOUT[y].fill(value);
}

for (const y of [0, 1, 16, 17]) {
  for (let x = 4; x <= 11; x += 1) {
    LAYOUT[y][x] = "B";
  }
}

for (const y of [2, 6, 11, 15]) {
  fillRow(y, "S");
}

for (const road of TOWN_SQUARE_ROADS) {
  const centerY = Math.floor((road.startY + road.endY) / 2);
  for (let y = road.startY; y <= road.endY; y += 1) {
    fillRow(y, y === centerY ? "M" : "A");
    for (const x of road.crossings) {
      LAYOUT[y][x] = "X";
    }
  }
}

for (let y = 7; y <= 10; y += 1) {
  fillRow(y, "P");
}
for (let y = 8; y <= 10; y += 1) {
  for (let x = 12; x <= 15; x += 1) {
    LAYOUT[y][x] = "B";
  }
}
for (const [x, y] of [[6, 8], [7, 8], [6, 9], [7, 9]]) {
  LAYOUT[y][x] = "F";
}
for (const [x, y, code] of [
  [2, 8, "T"], [3, 7, "J"], [10, 7, "J"], [9, 9, "T"],
  [3, 10, "E"], [10, 10, "E"], [11, 7, "W"], [4, 9, "R"],
  [5, 7, "W"], [8, 10, "R"]
] as [number, number, string][]) {
  LAYOUT[y][x] = code;
}
LAYOUT[9][11] = "D";

const TILE_NAMES: Record<string, string> = {
  G: "grass",
  P: "plaza",
  S: "sidewalk",
  F: "fountain",
  B: "building",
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

const BLOCKED_KINDS = new Set(["fountain", "building", "tree", "bench", "lamp", "planter", "road", "roadMark", "doorLocked"]);

export const TOWN_SQUARE_WIDTH = WIDTH;
export const TOWN_SQUARE_HEIGHT = HEIGHT;

export const townSquareTiles: string[][] = LAYOUT.map((row) =>
  row.map((code) => TILE_NAMES[code] ?? "grass")
);

export const townSquareBlocked = new Set<string>();
for (let y = 0; y < LAYOUT.length; y += 1) {
  for (let x = 0; x < LAYOUT[y].length; x += 1) {
    const kind = TILE_NAMES[LAYOUT[y][x]] ?? "grass";
    if (BLOCKED_KINDS.has(kind)) {
      townSquareBlocked.add(`${x},${y}`);
    }
  }
}

export const TOWN_SQUARE_CAFE_DOOR = { x: 11, y: 9 };
export const TOWN_SQUARE_SPAWN = { x: 4, y: 8 };
