export const TOWN_SQUARE_ID = "town-square";

const LAYOUT: string[] = [
  "GGGGBBBBBBBBGGGG",
  "GGGGBBBBBBBBGGGG",
  "AAAXA-AAA-AAA-AA",
  "GGGHPPPPPPPPBBBG",
  "TGGHPPPFFPPPBBBT",
  "GGWHPPPFFPPPBBBG",
  "EEGHPPPPPPPPGDGG",
  "GGGHPMPPPPMPGGEE",
  "TGGHPPPPPPPPGGGT",
  "AAAXA-AAA-AAA-AA",
  "GRGGBBBBBBBBGWGG",
  "GGGGBBBBBBBBGGGG"
];

const TILE_NAMES: Record<string, string> = {
  G: "grass",
  P: "paving",
  H: "path",
  F: "fountain",
  B: "building",
  D: "doorCafe",
  L: "doorLocked",
  T: "tree",
  E: "bench",
  M: "lamp",
  W: "flower",
  R: "planter",
  A: "road",
  "-": "roadMark",
  X: "crosswalk"
};

const BLOCKED_KINDS = new Set(["fountain", "building", "tree", "bench", "lamp", "planter"]);

export const TOWN_SQUARE_WIDTH = LAYOUT[0].length;
export const TOWN_SQUARE_HEIGHT = LAYOUT.length;

export const townSquareTiles: string[][] = LAYOUT.map((row) =>
  [...row].map((code) => TILE_NAMES[code] ?? "grass")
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

export const TOWN_SQUARE_CAFE_DOOR = { x: 13, y: 6 };
export const TOWN_SQUARE_SPAWN = { x: 2, y: 6 };
