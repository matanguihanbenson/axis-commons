// This imports the one server-side map definition so the view does not duplicate it.
import { createCafeMap, createPlazaMap } from "../../src/world/map.js";

export const cafeMap = createCafeMap();
export const plazaMap = createPlazaMap();
export const maps = new Map([
  [cafeMap.id, cafeMap],
  [plazaMap.id, plazaMap]
]);
