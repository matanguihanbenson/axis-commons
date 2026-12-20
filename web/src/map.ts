import { halls } from "../../src/world/city/station.js";

import { createCafeMap, createTownSquareMap } from "../../src/world/map.js";

export const cafeMap = createCafeMap();
export const townSquareMap = createTownSquareMap();
export const maps = new Map([
  [townSquareMap.id, townSquareMap],
  [cafeMap.id, cafeMap], ...halls()
]);
