import type { Point } from "../protocol.js";

export interface LotSpec {
  id: string;
  name: string;
  tiles: Point[];
}

export interface HouseBlueprint {
  id: string;
  name: string;
  width: number;
  height: number;
  cost: number;
}

export const BUILD_STAGES = ["foundation", "frame", "walls", "roof", "finishing"] as const;
export type BuildStageName = (typeof BUILD_STAGES)[number];

export const BUILD_STAGE_MS = 12 * 60 * 1000;
export const BUILD_TOTAL_MS = BUILD_STAGE_MS * BUILD_STAGES.length;
export const LOT_RELEASE_MS = 14 * 24 * 60 * 60 * 1000;

// Four 2x2 grass corner plots that are already drawn on the town square map.
export const LOT_SPECS: LotSpec[] = [
  {
    id: "lot-nw",
    name: "Northwest lot",
    tiles: [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 0, y: 1 }, { x: 1, y: 1 }]
  },
  {
    id: "lot-ne",
    name: "Northeast lot",
    tiles: [{ x: 14, y: 0 }, { x: 15, y: 0 }, { x: 14, y: 1 }, { x: 15, y: 1 }]
  },
  {
    id: "lot-sw",
    name: "Southwest lot",
    tiles: [{ x: 2, y: 10 }, { x: 3, y: 10 }, { x: 2, y: 11 }, { x: 3, y: 11 }]
  },
  {
    id: "lot-se",
    name: "Southeast lot",
    tiles: [{ x: 14, y: 10 }, { x: 15, y: 10 }, { x: 14, y: 11 }, { x: 15, y: 11 }]
  }
];

export const HOUSE_BLUEPRINTS: HouseBlueprint[] = [
  { id: "cottage", name: "Cottage", width: 2, height: 2, cost: 0 },
  { id: "townhouse", name: "Townhouse", width: 2, height: 2, cost: 0 },
  { id: "shop-house", name: "Shop-house", width: 2, height: 2, cost: 0 }
];

export function findLot(lotId: string): LotSpec | undefined {
  return LOT_SPECS.find((lot) => lot.id === lotId);
}

export function findBlueprint(blueprintId: string): HouseBlueprint | undefined {
  return HOUSE_BLUEPRINTS.find((blueprint) => blueprint.id === blueprintId);
}

export function lotBounds(lot: LotSpec): { minX: number; minY: number; width: number; height: number } {
  const xs = lot.tiles.map((tile) => tile.x);
  const ys = lot.tiles.map((tile) => tile.y);
  const minX = Math.min(...xs);
  const minY = Math.min(...ys);
  return {
    minX,
    minY,
    width: Math.max(...xs) - minX + 1,
    height: Math.max(...ys) - minY + 1
  };
}

export function isNextToLot(lot: LotSpec, position: Point): boolean {
  const inside = lot.tiles.some((tile) => tile.x === position.x && tile.y === position.y);
  if (inside) {
    return false;
  }
  return lot.tiles.some(
    (tile) => Math.abs(tile.x - position.x) + Math.abs(tile.y - position.y) === 1
  );
}

// Pure stage math used by tests and previews. The stored stage is advanced separately on the alarm.
export function buildStageAt(
  startedAt: number,
  now: number,
  stageMs: number = BUILD_STAGE_MS
): { stage: number; remainingMs: number; finished: boolean } {
  const elapsed = Math.max(0, now - startedAt);
  const stage = Math.min(BUILD_STAGES.length, Math.floor(elapsed / stageMs));
  if (stage >= BUILD_STAGES.length) {
    return { stage, remainingMs: 0, finished: true };
  }
  const stageStartedAt = startedAt + stage * stageMs;
  return {
    stage,
    remainingMs: Math.max(0, stageStartedAt + stageMs - now),
    finished: false
  };
}

export function stageRemainingMs(
  stageStartedAt: number,
  stage: number,
  now: number,
  stageMs: number = BUILD_STAGE_MS
): number {
  if (stage >= BUILD_STAGES.length) {
    return 0;
  }
  return Math.max(0, stageStartedAt + stageMs - now);
}
