import type { Point } from "../../../src/protocol.js";
import { laneY, profiles, stopFor, type RoadBand, type Route, type VehicleKind } from "./trafficRoutes.js";
export type { RoadBand } from "./trafficRoutes.js";

export interface TrafficVehicle extends Route, Point {
  id: string;
  speed: number;
  cruise: number;
  length: number;
  clock: number;
  width: number;
  cycle: number;
  state: "cruise" | "brake" | "yield" | "service" | "depart";
  served: boolean;
  serviceTime: number;
}

export function createTraffic(roads: readonly RoadBand[], width: number): TrafficVehicle[] {
  const fleet: TrafficVehicle[] = [];
  const kinds: VehicleKind[] = ["taxi", "ambulance", "taxi", "bus", "police"];
  for (const [r, road] of roads.entries()) {
    for (const direction of [1, -1] as const) {
      for (let i = 0; i < 5; i++) {
        const seed = i + 7 * r + (direction === 1 ? 3 : 0);
        const station = road.id === "station-avenue" && direction === -1;
        const kind = station ? (["taxi", "bus", "police", "bus", "taxi"] as const)[i] : kinds[seed % kinds.length];
        const profile = profiles[kind];
        const terminal = station && kind === "bus";
        const stop = stopFor({ terminal, road }, seed * 3 + 6);
        const route = { road, direction, kind, terminal, stop };
        const x = (i + 0.15 + ((r * 3 + direction + 6) % 6) / 9) * width / 5;
        const cruise = profile.cruise * (0.86 + seed * 0.117 % 0.29);
        const distance = (stop - x) * direction;
        fleet.push({
          ...route, id: road.id + "-" + direction + "-" + i, width, x, y: laneY(route, x),
          speed: Math.min(cruise, Math.sqrt(4 * Math.abs(distance))), cruise, length: profile.length,
          clock: -1, cycle: seed, state: "cruise", served: distance < 0, serviceTime: 0
        });
      }
    }
  }
  return fleet;
}

function advance(car: TrafficVehicle, lane: TrafficVehicle[], people: readonly Point[], dt: number) {
  const profile = profiles[car.kind];
  const sign = car.direction;
  if (car.state === "service") {
    car.serviceTime += dt;
    if (car.serviceTime < profile.dwell) return;
    car.served = true;
    car.state = "depart";
  }
  const distance = car.served ? Infinity : (car.stop - car.x) * sign;
  let clearance = Infinity;
  for (const other of lane) {
    const ahead = (other.x - car.x) * sign;
    if (ahead <= 0) continue;
    clearance = Math.min(clearance, ahead - (other.length + car.length) / 2 - 0.58);
  }
  for (const person of people) {
    if (Math.abs(person.y - car.road.centerY) > 2.12) continue;
    const gap = (person.x - car.x) * sign - car.length / 2;
    if (gap < 0 || gap > 10) continue;
    if (car.road.crossings.some(x => Math.abs(x - person.x) < 0.55)) {
      clearance = Math.min(clearance, gap - 0.66);
    }
  }
  const available = Math.max(0, Math.min(distance, clearance));
  const slope = (laneY(car, car.x + 0.05) - laneY(car, car.x - 0.05)) / 0.1;
  const cruise = car.cruise * (1 + 0.052 * Math.sin(car.x * 0.37 + car.cycle));
  const braking = profile.acceleration * 1.65;
  const target = Math.min(cruise, Math.sqrt(2 * braking * available), clearance < distance ? Math.max(0, clearance * 1.55) : Infinity);
  const delta = Math.max(-braking * dt, Math.min(target - car.speed, profile.acceleration * dt));
  car.speed += delta;
  const travel = Math.min(available, car.speed * dt / Math.hypot(1, slope));
  car.x += sign * travel;
  car.y = laneY(car, car.x);
  if (available <= travel) car.speed = 0;
  if (distance <= travel + 0.0001) {
    car.speed = 0;
    car.state = "service";
    car.serviceTime = 0;
  } else if (clearance < distance && clearance < 0.4) car.state = "yield";
  else if (target < cruise - 0.01) car.state = "brake";
  else car.state = car.served && car.speed < cruise * 0.8 ? "depart" : "cruise";

  const margin = 26;
  if (sign === 1 ? car.x > car.width + margin : car.x < -margin) {
    const entry = sign === 1 ? -margin : car.width + margin;
    if (lane.some(v => v !== car && Math.abs(v.x - entry) < 7)) return;
    car.x = entry;
    car.cycle++;
    car.stop = stopFor(car, car.cycle);
    car.served = false;
    car.y = laneY(car, car.x);
    car.cruise = profile.cruise * (0.88 + car.cycle * 0.073 % 0.26);
  }
}

export function stepTraffic(fleet: TrafficVehicle[], people: readonly Point[], now: number) {
  const lanes = new Map<string, TrafficVehicle[]>();
  for (const car of fleet) {
    const key = car.road.id + car.direction;
    if (!lanes.has(key)) lanes.set(key, []);
    lanes.get(key)!.push(car);
  }
  for (const lane of lanes.values()) {
    const last = lane[0].clock;
    // Discard suspended-tab time. Split long render frames so braking cannot skip a stop.
    let seconds = last < 0 ? 0 : Math.max(0, Math.min(0.2, (now - last) / 1000));
    for (const car of lane) car.clock = now;
    while (seconds > 0) {
      const dt = Math.min(seconds, 1 / 60);
      for (const car of lane) advance(car, lane, people, dt);
      seconds -= dt;
    }
  }
}
