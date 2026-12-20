import type { Point } from "../protocol.js";
import { MARKET } from "./townSquareLayout.js";
import { isWalkable } from "./map.js";
import type { TileMap } from "./map.js";
import { walkStepDurationMs } from "./movement.js";

export type NpcStepKind = "walk" | "wait" | "action";

export interface NpcStep {
  kind: NpcStepKind;
  tile?: Point;
  ms?: number;
  action?: string;
}

export interface NpcJob {
  id: string;
  role: string;
  placeId: string;
  sprite: string;
  steps: NpcStep[];
}

function assignment(
  id: string, sprite: string, action: string, x: number, y: number, endX = x, endY = y
): NpcJob {
  const duration = 2400 + (x * 271 + y * 53) % 2100;
  const steps: NpcStep[] = [
    { kind: "walk", tile: { x, y } },
    { kind: "action", action, ms: duration }
  ];
  if (endX !== x || endY !== y) steps.push({ kind: "walk", tile: { x: endX, y: endY } });
  steps.push({ kind: "wait", ms: 1700 + y * 30 });
  const role = sprite[0].toUpperCase() + sprite.slice(1).replace("-", " ");
  return { id, sprite, role, placeId: id.startsWith("cafe-") ? "cafe-corner" : "town-square", steps };
}

export const NPC_JOBS: NpcJob[] = [
  assignment("cafe-barista", "barista", "pull-coffee", 5, 6),
  assignment("cafe-waiter", "waiter", "carry-cup", 4, 5, 7, 5),
  assignment("cafe-cashier", "cashier", "till", 8, 6),
  assignment("taxi-driver", "taxi-driver", "hail", 39, 22),
  assignment("construction-worker", "construction-worker", "hammer", 33, 22),
  assignment("architect", "architect", "look-plan", 32, 22),
  assignment("engineer", "engineer", "check", 31, 22),
  assignment("station", "bus-driver", "dispatch", 37, 22),
  assignment("clinic", "doctor", "examine", 41, 33),
  assignment("triage", "nurse", "check", 40, 33),
  assignment("response", "medic", "check", 42, 33),
  assignment("watch", "police", "signal", 34, 30, 34, 32),
  assignment("park", "gardener", "water", 40, 37),
  assignment("mail", "postman", "deliver", 29, 34, 29, 32),
  assignment("shopper", "shopper", "browse", 34, 38, 36, 38),
  assignment("visitor", "elder", "rest", 38, 35, 38, 33),
  ...MARKET.map(s => assignment("vendor-" + s.id, s.vendor, "serve", s.x - 1, s.y))
];

export interface NpcState {
  id: string;
  jobId: string;
  placeId: string;
  loopIndex: number;
  stepStartedAt: number;
  position: Point;
  pausedAt: number | null;
}

export interface NpcRecord {
  id: string;
  jobId: string;
  placeId: string;
  loopIndex: number;
  stepStartedAt: number;
  positionX: number;
  positionY: number;
  pausedAt: number | null;
}

export function stepDurationMs(step: NpcStep, from: Point): number {
  if (step.kind === "wait") return Math.max(1, step.ms ?? 1000);
  if (step.kind === "action") return Math.max(1, step.ms ?? 300);
  if (step.kind === "walk" && step.tile) {
    return Math.max(1, walkStepDurationMs(from, step.tile));
  }
  return 1;
}

export function isNpcStepWalkable(step: NpcStep, map: TileMap): boolean {
  if (step.kind !== "walk" || !step.tile) return true;
  return isWalkable(map, step.tile);
}
