import { completedWalkSteps, elapsedWalkStepMs, resolveWalkStepDurations } from "../../src/world/movement.js";

export interface MotionPoint {
  x: number;
  y: number;
}

export interface WalkSnapshot {
  position?: MotionPoint;
  path?: readonly MotionPoint[];
  pathStart?: MotionPoint;
  pathStartedAt?: number;
  stepMs?: number;
  stepDurationsMs?: readonly number[];
}

export function positionAlongWalk(
  member: WalkSnapshot,
  now: number,
  reducedMotion: boolean
): MotionPoint | undefined {
  const { position, path, pathStart, pathStartedAt, stepMs, stepDurationsMs } = member;
  if (!position) {
    return undefined;
  }
  if (
    reducedMotion ||
    !path ||
    !pathStart ||
    typeof pathStartedAt !== "number" ||
    path.length === 0
  ) {
    return position;
  }
  const destination = path[path.length - 1];
  if (destination.x !== position.x || destination.y !== position.y) {
    return position;
  }
  const elapsed = Math.max(0, now - pathStartedAt);
  const durations = resolveWalkStepDurations(path.length, stepDurationsMs, stepMs);
  if (durations.length !== path.length) {
    return position;
  }
  const step = completedWalkSteps(durations, elapsed);
  if (step >= path.length) {
    return position;
  }
  const stepDurationMs = durations[step];
  const progress = (elapsed - elapsedWalkStepMs(durations, step)) / stepDurationMs;
  const from = step === 0 ? pathStart : path[step - 1];
  const to = path[step];
  return {
    x: from.x + (to.x - from.x) * progress,
    y: from.y + (to.y - from.y) * progress
  };
}

export function easeCameraPosition(
  current: number,
  target: number,
  elapsedMs: number,
  followSpeed: number,
  reducedMotion: boolean
): number {
  if (reducedMotion) {
    return target;
  }
  const smoothing = 1 - Math.exp(-followSpeed * Math.max(0, elapsedMs) / 1000);
  return current + (target - current) * smoothing;
}

interface Camera extends MotionPoint { anchor:number; scale:number }

// Follow in world coordinates. Easing the screen offset alone causes a jump
// proportional to the distance from the origin when magnification changes.
export function followCamera(from:Camera|undefined,to:Camera,dt:number,reduced:boolean):Camera {
  if (!from || reduced) return to;
  const ease = (key:keyof Camera)=>easeCameraPosition(from[key],to[key],dt,11,false);
  return {x:ease("x"),y:ease("y"),scale:ease("scale"),anchor:ease("anchor")};
}
