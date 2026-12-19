import { cafeMap } from "./map.js";
import { TOWN_SQUARE_WIDTH, TOWN_SQUARE_HEIGHT, townSquareTiles, TOWN_SQUARE_SPAWN } from "../../src/world/townSquareLayout.js";

export interface ScenePoint {
  x: number;
  y: number;
}

export interface SceneSeat {
  id: string;
  tableId: string;
  position: ScenePoint;
}

export interface SceneFurniture {
  type: "table" | "counter";
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface SceneSpec {
  id: string;
  name: string;
  projection?: "orthographic" | "isometric";
  width: number;
  height: number;
  tileSize: number;
  tiles: string[][];
  furniture: SceneFurniture[];
  seats: SceneSeat[];
  spawns: ScenePoint[];
  labels: boolean;
}

export const cafeScene: SceneSpec = {
  id: "cafe-corner",
  name: "Cafe corner",
  width: cafeMap.width,
  height: cafeMap.height,
  tileSize: 48,
  tiles: Array.from({ length: cafeMap.height }, (_, y) =>
    Array.from({ length: cafeMap.width }, (_, x) => (y === 0 ? "wall" : y === cafeMap.height - 1 ? "counter" : x % 2 === 0 ? "floorA" : "floorB"))
  ),
  furniture: [
    { type: "table", x: 1.5, y: 1.5, width: 3, height: 3 },
    { type: "table", x: 6.5, y: 1.5, width: 3, height: 3 },
    { type: "counter", x: 0, y: 7, width: 10, height: 1 }
  ],
  seats: [...cafeMap.seats.values()].map((seat) => ({
    id: seat.id,
    tableId: seat.tableId,
    position: { x: seat.position.x, y: seat.position.y }
  })),
  spawns: [{ x: 0, y: 0 }],
  labels: true
};



export const townSquareScene: SceneSpec = {
  id: "town-square",
  name: "Town square",
  projection: "isometric",
  width: TOWN_SQUARE_WIDTH,
  height: TOWN_SQUARE_HEIGHT,
  tileSize: 128,
  tiles: townSquareTiles,
  furniture: [],
  seats: [],
  spawns: [TOWN_SQUARE_SPAWN],
  labels: true
};

export const playableScenes: SceneSpec[] = [townSquareScene, cafeScene];

export const plannedScenes: string[] = [
  "Park bench",
  "Nook",
  "Cinema screening"
];
