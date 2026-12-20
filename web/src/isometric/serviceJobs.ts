import type { Point } from "../../../src/protocol.js";
import type { TrafficVehicle } from "./traffic.js";
import { profiles } from "./trafficRoutes.js";

export interface ActorPose extends Point {
  id: string;
  sprite: string;
  action: string;
  facing: number;
  phase: number;
}

interface Cue {
  time: number;
  offset: number;
  action: string;
}
type Track = [string, ...Cue[]];
function cue(time: number, offset: number, action = "walk"): Cue {
  return { time, offset, action };
}

// A service only supplies a door, a curb and a clock. Characters own the poses and choreography.
const jobs: Record<TrafficVehicle["kind"], Track[]> = {
  ambulance: [
    ["medic", cue(0, 0), cue(.29, 1.25, "tend"), cue(.56, 1.25, "push"), cue(.96, .25)],
    ["patient", cue(0, 1.85, "wait"), cue(.56, 1.85, "ride"), cue(.96, 0)]
  ],
  taxi: [
    ["taxi-driver", cue(0, 0), cue(.23, .52, "open"), cue(.76, .52), cue(.98, 0)],
    ["shopper", cue(0, 1.7, "wait"), cue(.29, 1.7), cue(.72, 0)]
  ],
  bus: [
    ["elder", cue(0, 0), cue(.43, 1.75, "wait"), cue(.92, 1.75)],
    ["shopper", cue(.1, 1.65, "wait"), cue(.47, 1.65), cue(.93, 0)],
    ["bus-driver", cue(0, 0), cue(.23, .45, "dispatch"), cue(.69, .45), cue(.99, 0)]
  ],
  police: [
    ["police", cue(0, 0), cue(.25, 1, "signal"), cue(.74, 1), cue(.98, 0)]
  ]
};

export function serviceActors(car: TrafficVehicle): ActorPose[] {
  if (car.state !== "service") return [];
  const progress = car.serviceTime / profiles[car.kind].dwell;
  const actors: ActorPose[] = [];
  for (const [i, [sprite, ...track]] of jobs[car.kind].entries()) {
    const index = track.findIndex(c => c.time > progress);
    if (index <= 0) continue;
    const a = track[index - 1], b = track[index];
    const t = (progress - a.time) / (b.time - a.time);
    const offset = a.offset + (b.offset - a.offset) * t;
    const side = car.direction;
    const door = car.kind === "ambulance" ? -1.25 : car.kind === "bus" ? 1.4 : 0;
    actors.push({
      id: car.id + "/" + sprite, sprite, phase: car.serviceTime, action: a.action,
      facing: (b.offset < a.offset ? 1 : -1) * side,
      x: car.x + side * (door + (i === 0 ? -.32 : .28)),
      y: car.y + side * (.41 + offset * .7)
    });
  }
  return actors;
}
