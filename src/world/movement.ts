import type { Point, Direction } from "../protocol.js";

export const METERS_PER_WALK_TILE = 2;
export const WALK_SPEED_METERS_PER_SECOND = 3.2;

export function walkStepDurationMs(from: Point, to: Point): number {
  const tileDistance = Math.hypot(to.x - from.x, to.y - from.y);
  return Math.round((tileDistance * METERS_PER_WALK_TILE / WALK_SPEED_METERS_PER_SECOND) * 1000);
}

export function totalWalkDurationMs(stepDurationsMs: readonly number[]): number {
  return stepDurationsMs.reduce((total, duration) => total + duration, 0);
}

export function resolveWalkStepDurations(
  stepCount: number,
  stepDurationsMs?: readonly number[],
  fallbackStepMs?: number
): number[] {
  if (
    stepDurationsMs?.length === stepCount &&
    stepDurationsMs.every((duration) => Number.isFinite(duration) && duration > 0)
  ) {
    return [...stepDurationsMs];
  }
  return fallbackStepMs && fallbackStepMs > 0 ? Array(stepCount).fill(fallbackStepMs) as number[] : [];
}

export function completedWalkSteps(stepDurationsMs: readonly number[], elapsedMs: number): number {
  let completed = 0;
  let duration = 0;
  for (const stepDuration of stepDurationsMs) {
    if (elapsedMs < duration + stepDuration) break;
    duration += stepDuration;
    completed += 1;
  }
  return completed;
}

export function elapsedWalkStepMs(stepDurationsMs: readonly number[], completedSteps: number): number {
  return stepDurationsMs.slice(0, completedSteps).reduce((total, duration) => total + duration, 0);
}

// One finite reservation per sustained input. The host rechecks occupancy
// on renewal, at corners and at the entrance to each new place.
export const strideTiles=16;
export function stridePath(start:Point,direction:Direction,single:boolean,
  open:(p:Point)=>boolean,exit:(p:Point)=>boolean) {
  const path:Point[]=[];
  const {x,y}=directionDelta(direction);
  let at=start;
  for(let i=0;i<(single?1:strideTiles);i++) {
    const forward={x:at.x+x,y:at.y+y};
    const across={x:forward.x,y:at.y},along={x:at.x,y:forward.y};
    if(open(forward) && (!x || !y || open(across) && open(along))) at=forward;
    else if(x && y && open(across)) at=across;
    else if(x && y && open(along)) at=along;
    else break;
    path.push(at);
    if(exit(at)) break;
  }
  return path;
}

export function directionDelta(direction: Direction): Point {
  switch (direction) {
    case "up":
      return { x: 0, y: -1 };
    case "down":
      return { x: 0, y: 1 };
    case "left":
      return { x: -1, y: 0 };
    case "right":
      return { x: 1, y: 0 };
    case "up-left":
      return { x: -1, y: -1 };
    case "up-right":
      return { x: 1, y: -1 };
    case "down-left":
      return { x: -1, y: 1 };
    case "down-right":
      return { x: 1, y: 1 };
  }
}
