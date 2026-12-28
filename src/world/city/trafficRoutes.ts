import { TOWN_SQUARE_BUS_TERMINAL as terminal } from "../townSquareLayout.js";

export type VehicleKind = "taxi" | "bus" | "ambulance" | "police";
export interface RoadBand {
  id: string;
  centerY: number;
  vertical?: boolean;
  firstLaneY: number;
  lastLaneY: number;
  crossings: readonly number[];
  // Parallel bands share a junction, but each has its own queue.
  edge?:number;
  sidewalk?:number;
  serviceCrossings?:readonly number[];
  green?:(seconds:number,vertical:boolean)=>boolean;
  walkSignal?:(seconds:number,vertical:boolean)=>boolean;
  intersections?:readonly number[];
}
export const profiles = {
  truck: { length: 3.65, cruise: 2.9, acceleration: .88, dwell: 10 },
  private: { length: 2.28, cruise: 3.68, acceleration: 1.52, dwell: 2.8 },
  taxi: { length: 2.2, cruise: 3.3, acceleration: 1.35, dwell: 4 },
  bus: { length: 4.15, cruise: 2.55, acceleration: 0.85, dwell: 7 },
  ambulance: { length: 2.95, cruise: 4.5, acceleration: 1.85, dwell: 7.5 },
  police: { length: 2.3, cruise: 3.65, acceleration: 1.6, dwell: 3.8 }
};

export interface Route {
  kind: VehicleKind | 'private' | 'truck';
  road: RoadBand;
  direction: 1 | -1;
  stop: number;
  terminal: boolean;
}

// Front and rear bumpers must both fit between zebra stripes.
export function clearCrossing(road:RoadBand,x:number,kind:Route['kind']) {
  return road.crossings.every(c=>Math.abs(c-x)>=profiles[kind].length/2+.72);
}

// Parameterize the bend by longitudinal distance. Unequal knot spacing cannot reverse travel.
export function laneY(route: Route, x: number): number {
  const { direction, road } = route;
  const lane = direction === 1 ? road.lastLaneY : road.firstLaneY;
  if (route.stop===Infinity) return lane;
  const bay = route.terminal && direction===-1 && route.stop >= terminal.x && route.stop < terminal.x+terminal.width;
  const edge = bay ? terminal.y + 1.6 : lane + (road.vertical?-direction:direction) * 0.17;
  const u = Math.min(1, Math.max(0, (Math.abs(x - route.stop) - (bay ? 2.4 : 1)) / (bay ? 4.4 : 3)));
  return edge + (lane - edge) * u * u * (3 - 2 * u);
}
