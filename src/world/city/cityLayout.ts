import type { RoadBand } from "./traffic.js";
import { BOULEVARDS, SIDE_CROSSINGS, TOWN_SQUARE_ROADS } from "../townSquareLayout.js";

export const TRAFFIC_ROADS: readonly RoadBand[] = TOWN_SQUARE_ROADS.map((road) => {
  const centerY = (road.startY + road.endY) / 2;
  return {
    ...road,
    centerY,
    firstLaneY: centerY - 0.94,
    lastLaneY: centerY + 0.94
  };
});

// A car always has a longitudinal x and a lateral y in its road's coordinates.
// Transpose once at the boundary to the map and reflect the matching vehicle art.
export const CROSS_TRAFFIC:RoadBand[] = BOULEVARDS.map(centerY=>({
  id:"cross-avenue-"+centerY, centerY, vertical:true,
  firstLaneY:centerY+.94,lastLaneY:centerY-.94,crossings:SIDE_CROSSINGS
}));
export const CITY_ROADS = [...TRAFFIC_ROADS,...CROSS_TRAFFIC];
