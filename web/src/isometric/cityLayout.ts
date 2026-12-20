import type { RoadBand } from "./traffic.js";
import { TOWN_SQUARE_ROADS } from "../../../src/world/townSquareLayout.js";

export const TRAFFIC_ROADS: readonly RoadBand[] = TOWN_SQUARE_ROADS.map((road) => {
  const centerY = (road.startY + road.endY) / 2;
  return {
    ...road,
    centerY,
    firstLaneY: centerY - 0.75,
    lastLaneY: centerY + 0.75
  };
});
