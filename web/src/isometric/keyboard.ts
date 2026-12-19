import type { Direction } from "../../../src/protocol.js";

const SCREEN_OCTANTS: readonly Direction[] = [
  "up-right",
  "right",
  "down-right",
  "down",
  "down-left",
  "left",
  "up-left",
  "up"
];
const ORTHOGRAPHIC_OCTANTS: readonly Direction[] = [
  "right",
  "down-right",
  "down",
  "down-left",
  "left",
  "up-left",
  "up",
  "up-right"
];

function directionFromOctants(
  dx: number,
  dy: number,
  octants: readonly Direction[],
  deadZone: number
): Direction | null {
  if (Math.hypot(dx, dy) < deadZone || (dx === 0 && dy === 0)) {
    return null;
  }
  const octant = (Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) + 8) % 8;
  return octants[octant];
}

export function directionFromScreenVector(dx: number, dy: number, deadZone = 0): Direction | null {
  return directionFromOctants(dx, dy, SCREEN_OCTANTS, deadZone);
}

export function directionFromOrthographicVector(dx: number, dy: number, deadZone = 0): Direction | null {
  return directionFromOctants(dx, dy, ORTHOGRAPHIC_OCTANTS, deadZone);
}

export function directionFromKeyboard(
  keys: ReadonlySet<string>,
  isometric: boolean
): Direction | null {
  const up = keys.has("arrowup") || keys.has("w");
  const down = keys.has("arrowdown") || keys.has("s");
  const left = keys.has("arrowleft") || keys.has("a");
  const right = keys.has("arrowright") || keys.has("d");
  const screenX = Number(right) - Number(left);
  const screenY = Number(down) - Number(up);
  return isometric
    ? directionFromScreenVector(screenX, screenY)
    : directionFromOrthographicVector(screenX, screenY);
}
