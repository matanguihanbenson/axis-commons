import type { Point } from "../protocol.js";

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
  walkable: Set<string>;
  seats: Map<string, SeatSpec>;
  tables: Map<string, TableSpec>;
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
    walkable,
    seats: seatMap,
    tables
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