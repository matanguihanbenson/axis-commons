import { TOWN_SQUARE_BUS_TERMINAL as terminal } from "../../../src/world/townSquareLayout.js";

export type VehicleKind = "taxi" | "bus" | "ambulance" | "police";
export interface RoadBand {
  id: string;
  centerY: number;
  firstLaneY: number;
  lastLaneY: number;
  crossings: readonly number[];
}
export const profiles = {
  taxi: { length: 2.2, cruise: 3.3, acceleration: 1.35, dwell: 4 },
  bus: { length: 4.7, cruise: 2.55, acceleration: 0.85, dwell: 7 },
  ambulance: { length: 2.95, cruise: 4.5, acceleration: 1.85, dwell: 7.5 },
  police: { length: 2.3, cruise: 3.65, acceleration: 1.6, dwell: 3.8 }
};

export interface Route {
  kind: VehicleKind;
  road: RoadBand;
  direction: 1 | -1;
  stop: number;
  terminal: boolean;
}

// Parameterize the bend by longitudinal distance. Unequal knot spacing cannot reverse travel.
export function laneY(route: Route, x: number): number {
  const { direction, road, terminal: bay } = route;
  const lane = direction === 1 ? road.lastLaneY : road.firstLaneY;
  const edge = bay ? terminal.y + 1.6 : lane + direction * 0.17;
  const u = Math.min(1, Math.max(0, (Math.abs(x - route.stop) - (bay ? 2.4 : 1)) / (bay ? 4.4 : 3)));
  return edge + (lane - edge) * u * u * (3 - 2 * u);
}

export function stopFor(route: Pick<Route, "terminal" | "road">, index: number): number {
  if (route.terminal) return terminal.x + (terminal.width - 1) / 2;
  const { crossings } = route.road;
  const i = index % (crossings.length - 1);
  return (crossings[i] + crossings[i + 1]) / 2;
}
