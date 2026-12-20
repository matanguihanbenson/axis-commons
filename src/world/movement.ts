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
