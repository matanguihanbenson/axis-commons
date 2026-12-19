import { METERS_PER_TILE } from "./projection.js";
import {
  createTrafficRoute,
  getTrafficRoutePose,
  headingFromWorldVector,
  type RouteSample,
  type RouteStop,
  type TrafficWaypoint,
  type VehicleAction,
  type VehicleHeading
} from "./trafficRoutes.js";

export type VehicleKind = "taxi" | "ambulance" | "bus";
export type { VehicleHeading } from "./trafficRoutes.js";
export type TravelDirection = -1 | 1;
export type VehicleState = "cruising" | "responding" | "braking" | "yielding" | "pickup" | "dropoff" | "stopped" | "parked" | "departing" | "offscreen";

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
  routeSamples: readonly RouteSample[];
  routeLengthM: number;
  progressMeters: number;
  x: number;
  y: number;
  odometerMeters: number;
  animationFrame: number;
  frameCount: number;
  lengthMeters: number;
  widthMeters: number;
  state: VehicleState;
  stops: readonly RouteStop[];
  nextStopIndex: number;
  stoppedUntil: number;
  departingUntil: number;
  actionStartedAt: number;
  respawnAt: number;
  lastFrameAt: number;
  lastMoveDirection: { x: number; y: number };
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
  heading: VehicleHeading;
  state: VehicleState;
  visible: boolean;
  rotation: number;
  actionFrame: number;
}

interface FleetEntry {
  id: string;
  band: number;
  direction: TravelDirection;
  kind: VehicleKind;
  x: number;
  speed: number;
  serviceStop?: { x: number; action: VehicleAction };
}

const FLEET: readonly FleetEntry[] = [
  { id: "north-avenue-eastbound", band: 0, direction: 1, kind: "taxi", x: 2, speed: 6.1, serviceStop: { x: 12, action: "pickup" } },
  { id: "north-avenue-westbound", band: 0, direction: -1, kind: "taxi", x: 31, speed: 7.6, serviceStop: { x: 36, action: "dropoff" } },
  { id: "market-avenue-eastbound", band: 1, direction: 1, kind: "taxi", x: 18, speed: 5.4, serviceStop: { x: 36, action: "pickup" } },
  { id: "market-avenue-westbound", band: 1, direction: -1, kind: "ambulance", x: 42, speed: 9.2 },
  { id: "plaza-avenue-eastbound", band: 2, direction: 1, kind: "ambulance", x: 7, speed: 8.1 },
  { id: "plaza-avenue-westbound", band: 2, direction: -1, kind: "taxi", x: 35, speed: 5.8, serviceStop: { x: 12, action: "dropoff" } },
  { id: "garden-avenue-eastbound", band: 3, direction: 1, kind: "taxi", x: 24, speed: 7.2, serviceStop: { x: 28, action: "pickup" } },
  { id: "garden-avenue-westbound", band: 3, direction: -1, kind: "taxi", x: 45, speed: 6.5, serviceStop: { x: 36, action: "dropoff" } },
  { id: "north-avenue-bus-route", band: 0, direction: 1, kind: "bus", x: 9, speed: 6.3 }
];

const ROUTE_MARGIN_TILES = 16;
const RESPAWN_DELAY_MS = 12_000;
const CRUISE_ACCELERATION = 1.8;
const SERVICE_BRAKING = 3.4;
const MAX_FRAME_DELTA_MS = 80;

function linearRoute(entry: FleetEntry, band: RoadBand, mapWidth: number): TrafficWaypoint[] {
  const laneY = entry.direction === 1 ? band.firstLaneY : band.lastLaneY;
  const left = -ROUTE_MARGIN_TILES;
  const right = mapWidth + ROUTE_MARGIN_TILES;
  if (entry.serviceStop) {
    const curbY = entry.direction === 1 ? band.startY - 0.45 : band.endY + 0.45;
    const approachX = entry.serviceStop.x - entry.direction * 1.2;
    const nearCurbX = entry.serviceStop.x - entry.direction * 0.55;
    const leaveCurbX = entry.serviceStop.x + entry.direction * 0.55;
    const returnLaneX = entry.serviceStop.x + entry.direction * 1.2;
    const stop: TrafficWaypoint = {
      x: entry.serviceStop.x,
      y: curbY,
      dwellMs: 3_360,
      action: entry.serviceStop.action
    };
    const turnOff: TrafficWaypoint[] = [
      { x: approachX, y: laneY },
      { x: nearCurbX, y: curbY },
      stop,
      { x: leaveCurbX, y: curbY },
      { x: returnLaneX, y: laneY }
    ];
    return entry.direction === 1
      ? [{ x: left, y: laneY }, ...turnOff, { x: right, y: laneY }]
      : [{ x: right, y: laneY }, ...turnOff, { x: left, y: laneY }];
  }
  return entry.direction === 1
    ? [{ x: left, y: laneY }, { x: right, y: laneY }]
    : [{ x: right, y: laneY }, { x: left, y: laneY }];
}

function busRoute(band: RoadBand, mapWidth: number): TrafficWaypoint[] {
  const laneY = band.firstLaneY;
  return [
    { x: -ROUTE_MARGIN_TILES, y: laneY },
    { x: 12, y: laneY, dwellMs: 2_800 },
    { x: 20, y: laneY },
    { x: 20, y: 10.3 },
    { x: 22, y: 11.1 },
    { x: 21.7, y: 12.3 },
    { x: 22.7, y: 14.2, dwellMs: 10_000, parked: true },
    { x: 24.4, y: 14.2 },
    { x: 27.3, y: 11.2 },
    { x: 28, y: laneY },
    { x: 40, y: laneY, dwellMs: 2_200 },
    { x: mapWidth + ROUTE_MARGIN_TILES, y: laneY }
  ];
}

export function createTraffic(bands: readonly RoadBand[], mapWidth: number): TrafficVehicle[] {
  if (bands.length === 0 || mapWidth < 1) return [];
  return FLEET.flatMap((entry, fleetIndex) => {
    const band = bands[entry.band % bands.length];
    const laneY = entry.direction === 1 ? band.firstLaneY : band.lastLaneY;
    const route = entry.kind === "bus" ? busRoute(band, mapWidth) : linearRoute(entry, band, mapWidth);
    const { samples, stops } = createTrafficRoute(route);
    const startX = samples[0].x;
    const progressMeters = Math.abs(entry.x - startX) * METERS_PER_TILE;
    const at = getTrafficRoutePose(samples, progressMeters);
    const heading = headingFromWorldVector(at.directionX, at.directionY, entry.direction === 1 ? "south-east" : "north-west");
    return [{
      id: entry.id,
      kind: entry.kind,
      heading,
      direction: entry.direction,
      laneY,
      desiredSpeedMps: entry.speed,
      speedMps: 0,
      routeSamples: samples,
      routeLengthM: samples[samples.length - 1].distanceMeters,
      progressMeters,
      x: at.x,
      y: at.y,
      odometerMeters: 0,
      animationFrame: fleetIndex % (entry.kind === "ambulance" ? 4 : 3),
      frameCount: entry.kind === "taxi" ? 3 : entry.kind === "ambulance" ? 4 : 1,
      lengthMeters: entry.kind === "taxi" ? 4.6 : entry.kind === "ambulance" ? 6 : 8.5,
      widthMeters: entry.kind === "taxi" ? 1.8 : entry.kind === "ambulance" ? 2 : 2.6,
      state: entry.kind === "ambulance" ? "responding" : "cruising",
      stops,
      nextStopIndex: 0,
      stoppedUntil: 0,
      departingUntil: 0,
      actionStartedAt: 0,
      respawnAt: 0,
      lastFrameAt: 0,
      lastMoveDirection: { x: at.directionX, y: at.directionY }
    }];
  });
}

function nearestCrossingDistance(vehicle: TrafficVehicle, crossings: readonly number[]): { distance: number; x: number } | undefined {
  let nearest: { distance: number; x: number } | undefined;
  for (const crossingX of crossings) {
    const ahead = (crossingX - vehicle.x) * vehicle.direction;
    if (ahead < -0.25) continue;
    const distance = ahead * METERS_PER_TILE;
    if (!nearest || distance < nearest.distance) nearest = { distance, x: crossingX };
  }
  return nearest;
}

function setRoutePose(vehicle: TrafficVehicle): { directionX: number; directionY: number } {
  const at = getTrafficRoutePose(vehicle.routeSamples, vehicle.progressMeters);
  vehicle.x = at.x;
  vehicle.y = at.y;
  if (Math.hypot(at.directionX, at.directionY) > 0.0001) {
    vehicle.lastMoveDirection = { x: at.directionX, y: at.directionY };
  }
  vehicle.heading = headingFromWorldVector(vehicle.lastMoveDirection.x, vehicle.lastMoveDirection.y, vehicle.heading);
  return { directionX: vehicle.lastMoveDirection.x, directionY: vehicle.lastMoveDirection.y };
}

export function stepTraffic(
  vehicles: TrafficVehicle[],
  bands: readonly RoadBand[],
  pedestrians: readonly CrossingPedestrian[],
  now: number
): Map<string, VehiclePose> {
  const poses = new Map<string, VehiclePose>();
  for (const vehicle of vehicles) {
    const elapsedMs = vehicle.lastFrameAt === 0 ? 0 : Math.min(MAX_FRAME_DELTA_MS, Math.max(0, now - vehicle.lastFrameAt));
    vehicle.lastFrameAt = now;
    const elapsed = elapsedMs / 1000;
    if (vehicle.state === "offscreen") {
      if (now >= vehicle.respawnAt) {
        vehicle.progressMeters = 0;
        vehicle.speedMps = 0;
        vehicle.state = vehicle.kind === "ambulance" ? "responding" : "cruising";
        vehicle.nextStopIndex = 0;
      }
    }
    if (vehicle.state !== "offscreen") {
      const normalSpeed = vehicle.desiredSpeedMps * (0.95 + Math.sin(now / 6100 + vehicle.laneY + vehicle.direction) * 0.025);
      let targetSpeed = normalSpeed;
      let reason: "none" | "pedestrian" | "following" | "stop" = "none";
      let stop = vehicle.stops[vehicle.nextStopIndex];
      if (stop && stop.distanceMeters - vehicle.progressMeters < -0.2) {
        vehicle.nextStopIndex += 1;
        stop = vehicle.stops[vehicle.nextStopIndex];
      }
      if (stop) {
        const distance = Math.max(0, stop.distanceMeters - vehicle.progressMeters);
        if (distance <= Math.max(12, (vehicle.speedMps * vehicle.speedMps) / (2 * SERVICE_BRAKING) + 2)) {
          targetSpeed = Math.min(targetSpeed, Math.sqrt(2 * SERVICE_BRAKING * distance));
          reason = "stop";
        }
      }

      const band = bands.find((candidate) => Math.abs(vehicle.laneY - candidate.firstLaneY) < 0.001 || Math.abs(vehicle.laneY - candidate.lastLaneY) < 0.001);
      const crossing = band && nearestCrossingDistance(vehicle, band.crossings);
      const activePedestrian = band && crossing && pedestrians.some((person) =>
        Math.abs(person.x - crossing.x) < 0.65 &&
        person.y >= band.firstLaneY - 0.35 &&
        person.y <= band.lastLaneY + 0.35
      );
      if (activePedestrian && crossing && crossing.distance <= 12 && (vehicle.kind !== "ambulance" || crossing.distance <= 6)) {
        const yieldSpeed = Math.sqrt(2 * SERVICE_BRAKING * Math.max(0, crossing.distance - 1.2));
        if (yieldSpeed < targetSpeed) {
          targetSpeed = yieldSpeed;
          reason = "pedestrian";
        }
      }

      const lead = vehicles
        .filter((other) => other !== vehicle && other.laneY === vehicle.laneY && other.direction === vehicle.direction && other.state !== "offscreen")
        .map((other) => ({ other, gap: (other.x - vehicle.x) * vehicle.direction * METERS_PER_TILE }))
        .filter((candidate) => candidate.gap > 0 && candidate.gap < 24)
        .sort((a, b) => a.gap - b.gap)[0];
      if (lead) {
        const safeSpeed = Math.sqrt(2 * SERVICE_BRAKING * Math.max(0, lead.gap - vehicle.lengthMeters - 3));
        if (safeSpeed < targetSpeed) {
          targetSpeed = safeSpeed;
          reason = "following";
        }
      }

      const isDwell = vehicle.stoppedUntil > now;
      if (isDwell) {
        targetSpeed = 0;
        vehicle.state = stop?.action ?? (stop?.parked ? "parked" : "stopped");
      } else {
        if (vehicle.stoppedUntil > 0 && vehicle.stoppedUntil <= now) {
          vehicle.stoppedUntil = 0;
          vehicle.departingUntil = now + 1_200;
          vehicle.nextStopIndex += 1;
        }
        const acceleration = targetSpeed > vehicle.speedMps ? CRUISE_ACCELERATION : SERVICE_BRAKING;
        vehicle.speedMps += Math.sign(targetSpeed - vehicle.speedMps) * Math.min(acceleration * elapsed, Math.abs(targetSpeed - vehicle.speedMps));
        const previousProgress = vehicle.progressMeters;
        let nextProgress = vehicle.progressMeters + vehicle.speedMps * elapsed;
        stop = vehicle.stops[vehicle.nextStopIndex];
        if (stop && nextProgress >= stop.distanceMeters) {
          nextProgress = stop.distanceMeters;
          if (vehicle.speedMps <= 0.25) {
            vehicle.speedMps = 0;
            vehicle.stoppedUntil = now + stop.dwellMs;
            vehicle.actionStartedAt = now;
            vehicle.state = stop.action ?? (stop.parked ? "parked" : "stopped");
          }
        } else if (reason === "stop" || reason === "pedestrian" || reason === "following") {
          vehicle.state = reason === "pedestrian" ? "yielding" : "braking";
        } else if (vehicle.departingUntil > now) {
          vehicle.state = "departing";
        } else {
          vehicle.state = vehicle.kind === "ambulance" ? "responding" : "cruising";
        }
        vehicle.progressMeters = Math.min(vehicle.routeLengthM, nextProgress);
        vehicle.odometerMeters += Math.max(0, vehicle.progressMeters - previousProgress);
      }
      if (vehicle.stoppedUntil > now && vehicle.speedMps <= 0.25) {
        vehicle.speedMps = 0;
        vehicle.progressMeters = vehicle.stops[vehicle.nextStopIndex]?.distanceMeters ?? vehicle.progressMeters;
        const activeStop = vehicle.stops[vehicle.nextStopIndex];
        vehicle.state = activeStop?.action ?? (activeStop?.parked ? "parked" : "stopped");
      }
      setRoutePose(vehicle);
      if (vehicle.progressMeters >= vehicle.routeLengthM - 0.05) {
        vehicle.state = "offscreen";
        vehicle.respawnAt = now + RESPAWN_DELAY_MS;
        vehicle.speedMps = 0;
      }
      if (elapsed > 0 && vehicle.speedMps > 0.2) {
        vehicle.animationFrame = Math.floor(vehicle.odometerMeters / (vehicle.kind === "bus" ? 1.8 : 0.85)) % vehicle.frameCount;
      }
    }
    poses.set(vehicle.id, {
      x: vehicle.x,
      y: vehicle.y,
      speedMps: vehicle.speedMps,
      frame: vehicle.animationFrame,
      heading: vehicle.heading,
      state: vehicle.state,
      visible: vehicle.state !== "offscreen",
      rotation: Math.atan2(
        (vehicle.lastMoveDirection.x + vehicle.lastMoveDirection.y) * 32,
        (vehicle.lastMoveDirection.x - vehicle.lastMoveDirection.y) * 64
      ),
      actionFrame: Math.min(7, Math.max(0, Math.floor((now - vehicle.actionStartedAt) / 420)))
    });
  }
  return poses;
}
