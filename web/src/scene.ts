import { cafeMap } from "./map.js";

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



export const plazaScene: SceneSpec = {
  id: "plaza",
  name: "Plaza",
  width: 8,
  height: 8,
  tileSize: 48,
  tiles: Array.from({ length: 8 }, (_, y) =>
    Array.from({ length: 8 }, (_, x) => {
      if (x === 0 && y === 3) {
        return "floorA";
      }
      if ((x === 2 || x === 5) && (y === 2 || y === 5)) {
        return "floorB";
      }
      if (y === 0 || y === 7) {
        return "wall";
      }
      return x % 2 === 0 ? "floorA" : "floorB";
    })
  ),
  furniture: [
    { type: "counter", x: 3, y: 3, width: 2, height: 2 },
    { type: "table", x: 6, y: 1, width: 1, height: 1 }
  ],
  seats: [],
  spawns: [{ x: 7, y: 3 }],
  labels: false
};

export const playableScenes: SceneSpec[] = [cafeScene, plazaScene];

export const plannedScenes: string[] = [
  "Park bench",
  "Nook",
  "Cinema screening"
];