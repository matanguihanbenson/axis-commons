import type { Point } from "../protocol.js";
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

export const NPC_JOBS: NpcJob[] = [
  {
    id: "cafe-barista",
    role: "Barista",
    placeId: "cafe-corner",
    sprite: "barista",
    steps: [
      { kind: "walk", tile: { x: 6, y: 3 } },
      { kind: "wait", ms: 500 },
      { kind: "action", action: "pull-coffee", ms: 800 },
      { kind: "action", action: "steam", ms: 600 },
      { kind: "wait", ms: 1000 }
    ]
  },
  {
    id: "cafe-waiter",
    role: "Waiter",
    placeId: "cafe-corner",
    sprite: "waiter",
    steps: [
      { kind: "walk", tile: { x: 4, y: 6 } },
      { kind: "action", action: "carry-cup", ms: 600 },
      { kind: "walk", tile: { x: 9, y: 7 } },
      { kind: "action", action: "set-down", ms: 500 },
      { kind: "wait", ms: 1200 }
    ]
  },
  {
    id: "cafe-cashier",
    role: "Cashier",
    placeId: "cafe-corner",
    sprite: "cashier",
    steps: [
      { kind: "walk", tile: { x: 11, y: 3 } },
      { kind: "action", action: "till", ms: 900 },
      { kind: "wait", ms: 1500 }
    ]
  },
  {
    id: "taxi-driver",
    role: "Taxi driver",
    placeId: "town-square",
    sprite: "taxi-driver",
    steps: [
      { kind: "walk", tile: { x: 20, y: 14 } },
      { kind: "action", action: "drive", ms: 1200 },
      { kind: "wait", ms: 800 }
    ]
  },
  {
    id: "construction-worker",
    role: "Construction worker",
    placeId: "town-square",
    sprite: "construction-worker",
    steps: [
      { kind: "walk", tile: { x: 23, y: 24 } },
      { kind: "action", action: "hammer", ms: 700 },
      { kind: "wait", ms: 900 }
    ]
  },
  {
    id: "architect",
    role: "Architect",
    placeId: "town-square",
    sprite: "architect",
    steps: [
      { kind: "walk", tile: { x: 25, y: 25 } },
      { kind: "action", action: "look-plan", ms: 1200 },
      { kind: "wait", ms: 1000 }
    ]
  },
  {
    id: "engineer",
    role: "Engineer",
    placeId: "town-square",
    sprite: "engineer",
    steps: [
      { kind: "walk", tile: { x: 26, y: 26 } },
      { kind: "action", action: "check", ms: 1000 },
      { kind: "wait", ms: 1000 }
    ]
  }
];

// Aliases for discoverability
export const JOBS = NPC_JOBS;
export const NPCS = NPC_JOBS;
export const npcJobs = NPC_JOBS;
export const jobs = NPC_JOBS;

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
