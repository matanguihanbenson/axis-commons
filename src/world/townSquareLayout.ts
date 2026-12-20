import type { Point } from "../protocol.js";
import { LOT_SPECS } from "./homes.js";

export const TOWN_SQUARE_ID = "town-square";
export const TOWN_SQUARE_WIDTH = 72;
export const TOWN_SQUARE_HEIGHT = 72;
export const PARK = { x: 36, y: 36 };
export const TOWN_SQUARE_SPAWN = { x: 38, y: 38 };
export const TOWN_SQUARE_CAFE_DOOR = { x: 32, y: 34 };
export const TOWN_SQUARE_BUS_TERMINAL = { x: 31, y: 23, width: 11, depth: 3 };
export const MARKET = [
  { id: "grill", item: "BBQ skewer", x: 32, y: 38, vendor: "chef" },
  { id: "juice", item: "Calamansi juice", x: 38, y: 32, vendor: "cashier" },
  { id: "fruit", item: "Mango", x: 34, y: 41, vendor: "cashier" },
  { id: "blooms", item: "Sampaguita", x: 41, y: 34, vendor: "gardener" }
];
export const VISIT_TICKETS = 4;
export const TOWN_SQUARE_ROADS = [
  ["north", 9], ["market", 18], ["station", 27],
  ["plaza", 45], ["garden", 55], ["harbor", 64]
].map(([name, y]) => ({
  id: name + "-avenue", startY: +y - 1, endY: +y + 1,
  crossings: Array.from({ length: 9 }, (_, i) => 4 + i * 8)
}));

export const townSquareTiles: string[][] = Array.from({ length: TOWN_SQUARE_HEIGHT }, (_, y) =>
  Array.from({ length: TOWN_SQUARE_WIDTH }, (_, x) =>
    x < 1 || y < 1 || x >= 71 || y >= 71 || x % 8 === 4 ? "sidewalk" : "grass"));
export const townSquareBlocked = new Set<string>();
export const scenery: Array<Point & { sprite: string; width: number }> = [];
export const TOWN_SQUARE_BUILDING_FOOTPRINTS: Array<Point & {
  id: string; sprite: string; width: number; depth: number
}> = [];

function fill(x: number, y: number, width: number, height: number, kind: string, blocked = false) {
  for (let j = y; j < y + height; j++) {
    for (let i = x; i < x + width; i++) {
      townSquareTiles[j][i] = kind;
      if (blocked) townSquareBlocked.add(i + "," + j);
    }
  }
}

for (const road of TOWN_SQUARE_ROADS) {
  fill(0, road.startY - 1, 72, 5, "sidewalk");
  for (let x = 0; x < 72; x++) {
    if (road.crossings.includes(x)) fill(x, road.startY, 1, 3, "crosswalk");
    else {
      fill(x, road.startY, 1, 3, "road", true);
      fill(x, road.startY + 1, 1, 1, "roadMark", true);
    }
  }
}
const bay = TOWN_SQUARE_BUS_TERMINAL;
fill(bay.x, bay.y, bay.width, bay.depth, "busTerminal", true);
fill(28, 30, 17, 13, "plaza");
fill(28, 21, 17, 2, "sidewalk");

function prop(sprite: string, x: number, y: number, width: number, size = 1) {
  const offset = (size - 1) / 2;
  fill(x - offset, y - offset, size, size, sprite, true);
  scenery.push({ sprite, x, y, width });
}

function shop(sprite: string, x: number, y: number) {
  TOWN_SQUARE_BUILDING_FOOTPRINTS.push({ id: sprite + "-" + x + "-" + y, sprite, x, y, width: 3, depth: 3 });
  fill(x, y, 3, 3, "building", true);
}

// Leave a clear central promenade between the two streets.
shop("kape", 31, 31);
shop("clinic", 40, 30);
shop("books", 26, 34);
shop("bakery", 30, 40);
shop("arcade", 45, 36);
shop("mart", 47, 40);
shop("florist", 22, 39);
shop("dessert", 47, 30);
fill(32, 34, 1, 1, "doorCafe");
prop("fountain", PARK.x, PARK.y, 225, 3);
prop("sun", 36, 32, 102);
prop("birds", 32, 36, 94);
for (const stall of MARKET) prop(stall.id, stall.x, stall.y, 127);
for (const [x, y] of [[31,35],[35,31],[42,39],[39,42],[34,42],[43,34]]) prop("lamp", x, y, 50);
for (const [x, y] of [[34,35],[35,34],[37,42],[31,37],[37,31]]) prop("flowers", x, y, 92);
for (const [x,y] of [[41,39],[35,41]]) prop("bench", x, y, 91);
for (const [x,y] of [[30,35],[35,30],[29,39],[39,31],[42,38],[38,42],[44,42],[30,30]]) {
  prop(x % 2 ? "pink" : "tree", x, y, 184);
}
for (const [x,y] of [[30,37],[37,30],[40,36],[36,40]]) prop("parasol", x, y, 124);
// Raised planting beds flank the open promenade to the south avenue.
for (const [x,y] of [[40,41],[41,40],[40,42],[42,40],[41,41],[29,38],[44,35],[32,30],[26,38]]) prop("flowers",x,y,98);
for (const [x,y] of [[43,41],[43,37],[28,32],[24,36],[26,41],[46,33],[49,35],[50,39]]) prop("pink",x,y,171);
for (const [x,y] of [[42,41],[41,42],[45,41],[26,39],[45,34]]) prop("planter",x,y,91);
prop("shelter", 36, 23, 208);

// The waterfront and the shopping streets have alternating gardens and shop courts.
const styles = ["florist", "books", "mart", "bakery", "dessert", "post", "arcade", "clinic"];
for (const [row, y] of [3, 13, 22, 32, 39, 49, 59, 67].entries()) {
  for (let i = 0; i < 8; i++) {
    const x = 6 + i * 8;
    if ((row === 3 || row === 4 || row === 2) && x >= 26 && x < 46) continue;
    if ((row === 3 || row === 4) && (x === 22 || x === 46)) continue;
    const seed = (row * 3 + i * 5) % 8;
    if ((row + i) % 4 === 0 || (row === 7 && i % 2)) {
      prop(seed ? "pink" : "tree", x, y + 1, 190);
      prop(seed ? "bench" : "parasol", x + 2, y + 2, 108);
      prop("flowers", x + 3, y, 100);
    } else {
      shop(styles[(seed + Math.floor(row / 2)) % 8], x, y);
      prop(seed % 3 ? "palm" : "pink", x + 3, y + 2, 164);
    }
    if (y !== 22) prop(i % 2 ? "lamp" : "planter", x - 1, y + 2, i % 2 ? 53 : 103);
  }
}
for (const x of [2, 68]) {
  for (const y of [5,13,22,32,40,49,59]) prop("palm", x, y, 166);
}
for (const [x,y] of [[16,36],[54,36],[36,50]]) {
  if (townSquareTiles[y][x] === "grass" || townSquareTiles[y][x] === "sidewalk") prop("fountain", x, y, 122);
}
for (const lot of LOT_SPECS) {
  for (const tile of lot.tiles) fill(tile.x, tile.y, 1, 1, "grass");
}
