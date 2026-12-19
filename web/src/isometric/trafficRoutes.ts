import { METERS_PER_TILE } from "./projection.js";

export type VehicleHeading = "north" | "north-east" | "east" | "south-east" | "south" | "south-west" | "west" | "north-west";
export type VehicleAction = "pickup" | "dropoff";

export interface TrafficWaypoint {
  x: number;
  y: number;
  dwellMs?: number;
  parked?: boolean;
  action?: VehicleAction;
}

export interface RouteSample {
  x: number;
  y: number;
  distanceMeters: number;
}

export interface RouteStop {
  distanceMeters: number;
  dwellMs: number;
  parked: boolean;
  action?: VehicleAction;
}

export interface TrafficRoute {
  samples: RouteSample[];
  stops: RouteStop[];
}

function catmullRom(p0: number, p1: number, p2: number, p3: number, t: number): number {
  const t2 = t * t;
  const t3 = t2 * t;
  return 0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
}

export function createTrafficRoute(points: readonly TrafficWaypoint[]): TrafficRoute {
  if (points.length < 2) throw new Error("A traffic route needs at least two waypoints.");
  const samples: RouteSample[] = [{ x: points[0].x, y: points[0].y, distanceMeters: 0 }];
  const waypointDistances = [0];
  const stepsPerSegment = 24;
  for (let segment = 0; segment < points.length - 1; segment += 1) {
    const p0 = points[Math.max(0, segment - 1)];
    const p1 = points[segment];
    const p2 = points[segment + 1];
    const p3 = points[Math.min(points.length - 1, segment + 2)];
    for (let step = 1; step <= stepsPerSegment; step += 1) {
      const t = step / stepsPerSegment;
      const point = {
        x: catmullRom(p0.x, p1.x, p2.x, p3.x, t),
        y: catmullRom(p0.y, p1.y, p2.y, p3.y, t)
      };
      const previous = samples[samples.length - 1];
      const dx = point.x - previous.x;
      const dy = point.y - previous.y;
      samples.push({
        ...point,
        distanceMeters: previous.distanceMeters + Math.hypot(dx, dy) * METERS_PER_TILE
      });
    }
    waypointDistances.push(samples[samples.length - 1].distanceMeters);
  }
  return {
    samples,
    stops: points.flatMap((point, index) => point.dwellMs ? [{
      distanceMeters: waypointDistances[index],
      dwellMs: point.dwellMs,
      parked: point.parked ?? false,
      action: point.action
    }] : [])
  };
}

export function getTrafficRoutePose(samples: readonly RouteSample[], progressMeters: number): {
  x: number; y: number; directionX: number; directionY: number;
} {
  let low = 0;
  let high = samples.length - 1;
  while (low < high) {
    const middle = Math.floor((low + high) / 2);
    if (samples[middle].distanceMeters < progressMeters) low = middle + 1;
    else high = middle;
  }
  const index = Math.max(1, low);
  const from = samples[index - 1];
  const to = samples[index];
  const length = to.distanceMeters - from.distanceMeters;
  const fraction = length <= 0 ? 0 : (progressMeters - from.distanceMeters) / length;
  return {
    x: from.x + (to.x - from.x) * fraction,
    y: from.y + (to.y - from.y) * fraction,
    directionX: to.x - from.x,
    directionY: to.y - from.y
  };
}

export function headingFromWorldVector(dx: number, dy: number, fallback: VehicleHeading): VehicleHeading {
  if (Math.abs(dx) + Math.abs(dy) < 0.0001) return fallback;
  const screenAngle = Math.atan2(dx + dy, dx - dy);
  const octant = (Math.round(screenAngle / (Math.PI / 4)) + 8) % 8;
  const screenHeadings: readonly VehicleHeading[] = ["east", "south-east", "south", "south-west", "west", "north-west", "north", "north-east"];
  return screenHeadings[octant];
}
