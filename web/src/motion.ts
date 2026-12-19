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
}

export function positionAlongWalk(
  member: WalkSnapshot,
  now: number,
  reducedMotion: boolean
): MotionPoint | undefined {
  const { position, path, pathStart, pathStartedAt, stepMs } = member;
  if (!position) {
    return undefined;
  }
  if (
    reducedMotion ||
    !path ||
    !pathStart ||
    typeof pathStartedAt !== "number" ||
    !stepMs ||
    stepMs <= 0 ||
    path.length === 0
  ) {
    return position;
  }
  const destination = path[path.length - 1];
  if (destination.x !== position.x || destination.y !== position.y) {
    return position;
  }
  const elapsed = Math.max(0, now - pathStartedAt);
  const total = path.length * stepMs;
  if (elapsed >= total) {
    return position;
  }
  const step = Math.min(path.length - 1, Math.floor(elapsed / stepMs));
  const progress = (elapsed - step * stepMs) / stepMs;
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
