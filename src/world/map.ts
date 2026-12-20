import type { Point } from "../protocol.js";
import {
  TOWN_SQUARE_ID,
  TOWN_SQUARE_WIDTH,
  TOWN_SQUARE_HEIGHT,
  TOWN_SQUARE_SPAWN,
  TOWN_SQUARE_CAFE_DOOR,
  townSquareBlocked
} from "./townSquareLayout.js";

export interface SeatSpec {
  id: string;
  tableId: string;
  position: Point;
}

export interface TableSpec {
  id: string;
  seats: string[];
}

export interface TileMap {
  id: string;
  revision: string;
  width: number;
  height: number;
  spawn: Point;
  walkable: Set<string>;
  seats: Map<string, SeatSpec>;
  tables: Map<string, TableSpec>;
  exits: Array<{ from: Point; to: string; toTile: Point }>;
}


function key(point: Point): string {
  return `${point.x},${point.y}`;
}

export function createCafeMap(): TileMap {
  const width = 10;
  const height = 8;
  const walkable = new Set<string>();
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      walkable.add(`${x},${y}`);
    }
  }

  const seats: SeatSpec[] = [
    { id: "t1-s1", tableId: "t1", position: { x: 1, y: 1 } },
    { id: "t1-s2", tableId: "t1", position: { x: 4, y: 1 } },
    { id: "t1-s3", tableId: "t1", position: { x: 1, y: 4 } },
    { id: "t1-s4", tableId: "t1", position: { x: 4, y: 4 } },
    { id: "t2-s1", tableId: "t2", position: { x: 6, y: 1 } },
    { id: "t2-s2", tableId: "t2", position: { x: 9, y: 1 } },
    { id: "t2-s3", tableId: "t2", position: { x: 6, y: 4 } },
    { id: "t2-s4", tableId: "t2", position: { x: 9, y: 4 } }
  ];

  const seatMap = new Map<string, SeatSpec>();
  for (const seat of seats) {
    seatMap.set(seat.id, seat);
    walkable.delete(`${seat.position.x},${seat.position.y}`);
  }

  const tables = new Map<string, TableSpec>([
    ["t1", { id: "t1", seats: ["t1-s1", "t1-s2", "t1-s3", "t1-s4"] }],
    ["t2", { id: "t2", seats: ["t2-s1", "t2-s2", "t2-s3", "t2-s4"] }]
  ]);

  return {
    id: "cafe-corner",
    revision: "cafe-v1",
    width,
    height,
    spawn: { x: 0, y: 0 },
    walkable,
    seats: seatMap,
    tables,
    exits: [{ from: { x: 9, y: 3 }, to: "town-square", toTile: { ...TOWN_SQUARE_CAFE_DOOR } }]
  };
}



export function createTownSquareMap(): TileMap {
  const width = TOWN_SQUARE_WIDTH;
  const height = TOWN_SQUARE_HEIGHT;
  const walkable = new Set<string>();
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      walkable.add(`${x},${y}`);
    }
  }
  for (const key of townSquareBlocked) {
    walkable.delete(key);
  }

  return {
    id: TOWN_SQUARE_ID,
    revision: "town-square-isometric-v5",
    width,
    height,
    spawn: { ...TOWN_SQUARE_SPAWN },
    walkable,
    seats: new Map(),
    tables: new Map(),
    exits: [{ from: { ...TOWN_SQUARE_CAFE_DOOR }, to: "cafe-corner", toTile: { x: 9, y: 3 } }]
  };
}

export function isWalkable(map: TileMap, point: Point): boolean {
  return (
    point.x >= 0 &&
    point.y >= 0 &&
    point.x < map.width &&
    point.y < map.height &&
    map.walkable.has(`${point.x},${point.y}`)
  );
}

export function manhattan(a: Point, b: Point): number {
  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
}

function octileDistance(a: Point, b: Point): number {
  const dx = Math.abs(a.x - b.x);
  const dy = Math.abs(a.y - b.y);
  const diagonal = Math.min(dx, dy);
  return Math.max(dx, dy) - diagonal + diagonal * Math.SQRT2;
}

export function findPath(
  map: TileMap,
  start: Point,
  goal: Point,
  blocked: Set<string>
): Point[] | null {
  if (!isWalkable(map, start) || !isWalkable(map, goal)) {
    return null;
  }
  const goalKey = `${goal.x},${goal.y}`;
  if (blocked.has(goalKey)) {
    return null;
  }
  const startKey = `${start.x},${start.y}`;
  if (startKey === goalKey) {
    return [];
  }

  // The expanded town has thousands of reachable tiles. Queue improved costs and
  // discard stale entries on pop instead of scanning the whole frontier per step.
  const open: { point: Point; score: number }[] = [{ point: start, score: octileDistance(start,goal) }];
  function push(point: Point, score: number) {
    let i = open.length;
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (open[parent].score <= score) break;
      open[i] = open[parent];
      i = parent;
    }
    open[i] = { point, score };
  }
  function pop() {
    const result = open[0].point;
    const tail = open.pop()!;
    if (!open.length) return result;
    let i = 0;
    while (i * 2 + 1 < open.length) {
      let child = i * 2 + 1;
      if (child + 1 < open.length && open[child + 1].score < open[child].score) child++;
      if (tail.score <= open[child].score) break;
      open[i] = open[child];
      i = child;
    }
    open[i] = tail;
    return result;
  }
  const cameFrom = new Map<string, string>();
  const gScore = new Map<string, number>([[startKey, 0]]);
  const closed = new Set<string>();

  while (open.length > 0) {
    const current = pop();
    const currentKey = `${current.x},${current.y}`;
    if (closed.has(currentKey)) continue;
    closed.add(currentKey);

    if (currentKey === goalKey) {
      const path: Point[] = [];
      let key = currentKey;
      while (key !== startKey) {
        const [x, y] = key.split(",").map(Number);
        path.unshift({ x, y });
        key = cameFrom.get(key)!;
      }
      return path;
    }

    for (let dy = -1; dy <= 1; dy += 1) {
      for (let dx = -1; dx <= 1; dx += 1) {
        if (dx === 0 && dy === 0) {
          continue;
        }
        const neighbor = { x: current.x + dx, y: current.y + dy };
        const neighborKey = `${neighbor.x},${neighbor.y}`;
        if (closed.has(neighborKey)) {
          continue;
        }
        if (!isWalkable(map, neighbor) || blocked.has(neighborKey)) {
          continue;
        }
        const diagonal = dx !== 0 && dy !== 0;
        if (diagonal) {
          const sideA = `${current.x + dx},${current.y}`;
          const sideB = `${current.x},${current.y + dy}`;
          if (
            blocked.has(sideA) ||
            blocked.has(sideB) ||
            !isWalkable(map, { x: current.x + dx, y: current.y }) ||
            !isWalkable(map, { x: current.x, y: current.y + dy })
          ) {
            continue;
          }
        }

        const tentative = (gScore.get(currentKey) ?? Infinity) + (diagonal ? Math.SQRT2 : 1);
        if (tentative < (gScore.get(neighborKey) ?? Infinity)) {
          cameFrom.set(neighborKey, currentKey);
          gScore.set(neighborKey, tentative);
          push(neighbor, tentative + octileDistance(neighbor, goal));
        }
      }
    }
  }

  return null;
}

export function getExit(map: TileMap, point: Point): { to: string; toTile: Point } | undefined {
  return map.exits.find((exit) => exit.from.x === point.x && exit.from.y === point.y);
}
