import { METERS_PER_TILE } from "./projection.js";

export type VehicleKind = "taxi" | "ambulance";
export type VehicleHeading = "north-west" | "south-east";
export type TravelDirection = -1 | 1;

export interface RoadBand {
  id: string;
  startY: number;
  endY: number;
  firstLaneY: number;
  centerY: number;
  lastLaneY: number;
  crossings: readonly number[];
}

export interface TrafficVehicle {
  id: string;
  kind: VehicleKind;
  heading: VehicleHeading;
  direction: TravelDirection;
  laneY: number;
  desiredSpeedMps: number;
  speedMps: number;
  roadLengthM: number;
  traveledMeters: number;
  odometerMeters: number;
  animationFrame: number;
  frameCount: number;
  lengthMeters: number;
  widthMeters: number;
  lastFrameAt: number;
}

export interface CrossingPedestrian {
  x: number;
  y: number;
}

export interface VehiclePose {
  x: number;
  y: number;
  speedMps: number;
  frame: number;
}

const FLEET = [
  { id: "north-avenue-eastbound", band: 0, direction: 1 as const, kind: "taxi" as const, x: 2, speed: 6.1 },
  { id: "north-avenue-westbound", band: 0, direction: -1 as const, kind: "taxi" as const, x: 31, speed: 7.6 },
  { id: "market-avenue-eastbound", band: 1, direction: 1 as const, kind: "taxi" as const, x: 18, speed: 5.4 },
  { id: "market-avenue-westbound", band: 1, direction: -1 as const, kind: "ambulance" as const, x: 42, speed: 8.2 },
  { id: "plaza-avenue-eastbound", band: 2, direction: 1 as const, kind: "ambulance" as const, x: 7, speed: 6.8 },
  { id: "plaza-avenue-westbound", band: 2, direction: -1 as const, kind: "taxi" as const, x: 35, speed: 5.8 },
  { id: "garden-avenue-eastbound", band: 3, direction: 1 as const, kind: "taxi" as const, x: 24, speed: 7.2 },
  { id: "garden-avenue-westbound", band: 3, direction: -1 as const, kind: "taxi" as const, x: 45, speed: 6.5 }
];

export function createTraffic(bands: readonly RoadBand[], mapWidth: number): TrafficVehicle[] {
  const roadLengthM = mapWidth * METERS_PER_TILE;
  return FLEET.map((entry) => {
    const band = bands[entry.band % bands.length];
    const kind = entry.kind;
    return {
      id: entry.id,
      kind,
      // Along this map's east-west roads, increasing x projects south-east and decreasing x north-west.
      heading: entry.direction === 1 ? "south-east" : "north-west",
      direction: entry.direction,
      laneY: entry.direction === 1 ? band.firstLaneY : band.lastLaneY,
      desiredSpeedMps: entry.speed,
      speedMps: 0,
      roadLengthM,
      traveledMeters: ((entry.x * METERS_PER_TILE) % roadLengthM + roadLengthM) % roadLengthM,
      odometerMeters: 0,
      animationFrame: 0,
      frameCount: kind === "taxi" ? 3 : 4,
      lengthMeters: kind === "taxi" ? 4.6 : 6,
      widthMeters: kind === "taxi" ? 1.8 : 2,
      lastFrameAt: 0
    };
  });
}

function wrapDistance(value: number, length: number): number {
  return ((value % length) + length) % length;
}

function nearestCrossingDistance(
  vehicle: TrafficVehicle,
  crossings: readonly number[]
): { distance: number; x: number } | undefined {
  let nearest: { distance: number; x: number } | undefined;
  const vehicleX = vehicle.traveledMeters / METERS_PER_TILE;
  for (const crossingX of crossings) {
    const distanceTiles = vehicle.direction === 1
      ? wrapDistance(crossingX - vehicleX, vehicle.roadLengthM / METERS_PER_TILE)
      : wrapDistance(vehicleX - crossingX, vehicle.roadLengthM / METERS_PER_TILE);
    const distance = distanceTiles * METERS_PER_TILE;
    if (!nearest || distance < nearest.distance) {
      nearest = { distance, x: crossingX };
    }
  }
  return nearest;
}

export function stepTraffic(
  vehicles: TrafficVehicle[],
  bands: readonly RoadBand[],
  pedestrians: readonly CrossingPedestrian[],
  now: number
): Map<string, VehiclePose> {
  const poses = new Map<string, VehiclePose>();
  for (const vehicle of vehicles) {
    const elapsedMs = vehicle.lastFrameAt === 0 ? 0 : Math.min(80, Math.max(0, now - vehicle.lastFrameAt));
    vehicle.lastFrameAt = now;
    const elapsed = elapsedMs / 1000;
    const band = bands.find((candidate) => candidate.firstLaneY <= vehicle.laneY && candidate.lastLaneY >= vehicle.laneY);
    const crossing = band && nearestCrossingDistance(vehicle, band.crossings);
    const activePedestrian = band && crossing && pedestrians.some((person) =>
      Math.abs(person.x - crossing.x) < 0.65 &&
      person.y >= band.firstLaneY - 0.35 &&
      person.y <= band.lastLaneY + 0.35
    );
    const shouldYield = activePedestrian && crossing && crossing.distance <= 12;
    const variation = 0.9 + Math.sin(now / 4300 + vehicle.laneY * 0.7 + vehicle.direction) * 0.07;
    const targetSpeed = shouldYield ? 0 : vehicle.desiredSpeedMps * variation;
    const rate = targetSpeed > vehicle.speedMps ? 2.1 : 4.2;
    const change = rate * elapsed;
    vehicle.speedMps += Math.sign(targetSpeed - vehicle.speedMps) * Math.min(change, Math.abs(targetSpeed - vehicle.speedMps));
    const traveled = vehicle.speedMps * elapsed;
    vehicle.traveledMeters = wrapDistance(vehicle.traveledMeters + traveled * vehicle.direction, vehicle.roadLengthM);
    vehicle.odometerMeters += traveled;
    if (elapsed > 0 && vehicle.speedMps > 0.2) {
      vehicle.animationFrame = Math.floor(vehicle.odometerMeters / 1.15) % vehicle.frameCount;
    } else {
      vehicle.animationFrame = 0;
    }
    poses.set(vehicle.id, {
      x: vehicle.traveledMeters / METERS_PER_TILE,
      y: vehicle.laneY,
      speedMps: vehicle.speedMps,
      frame: vehicle.animationFrame
    });
  }
  return poses;
}
