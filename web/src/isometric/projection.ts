export const ISO_TILE_WIDTH = 128;
export const ISO_TILE_HEIGHT = 64;
export const ISO_HALF_WIDTH = ISO_TILE_WIDTH / 2;
export const ISO_HALF_HEIGHT = ISO_TILE_HEIGHT / 2;
export const METERS_PER_TILE = 2;
export const ISO_VERTICAL_OFFSET = 184;

export interface TilePoint {
  x: number;
  y: number;
}

export interface ScreenPoint {
  x: number;
  y: number;
}

export function projectTile(point: TilePoint, mapHeight: number, elevationPx = 0): ScreenPoint {
  return {
    x: (point.x - point.y) * ISO_HALF_WIDTH + (mapHeight - 1) * ISO_HALF_WIDTH,
    y: (point.x + point.y) * ISO_HALF_HEIGHT - elevationPx
  };
}

// Visibility tests run for every pose. Project the two axes separately
// so a horizontal rejection does not allocate a temporary screen point.
export const worldX=(x:number,y:number,height:number)=>(x-y+height)*ISO_HALF_WIDTH;
export const worldY=(x:number,y:number)=>(x+y+1)*ISO_HALF_HEIGHT;

export function projectWorldPoint(point: TilePoint, mapHeight: number, elevationPx = 0): ScreenPoint {
  return {x:worldX(point.x,point.y,mapHeight),y:worldY(point.x,point.y)-elevationPx};
}

export function inverseProjectPoint(point: ScreenPoint, mapHeight: number): TilePoint {
  const screenX = (point.x - (mapHeight - 1) * ISO_HALF_WIDTH) / ISO_HALF_WIDTH;
  const screenY = point.y / ISO_HALF_HEIGHT;
  return {
    x: (screenX + screenY) / 2,
    y: (screenY - screenX) / 2
  };
}

export function pickTile(point: ScreenPoint, mapHeight: number): TilePoint {
  const tilePoint = inverseProjectPoint(
    { x: point.x - ISO_HALF_WIDTH, y: point.y - ISO_HALF_HEIGHT },
    mapHeight
  );
  return {
    x: Math.round(tilePoint.x),
    y: Math.round(tilePoint.y)
  };
}

export function isoWorldBounds(width: number, height: number): ScreenPoint {
  return { x: (width + height) * ISO_HALF_WIDTH, y: (width + height) * ISO_HALF_HEIGHT + ISO_VERTICAL_OFFSET + 24 };
}

export function depthKey(point: TilePoint, layer = 0): number {
  return (point.x + point.y) * 100 + layer;
}

// Contact with the ground sets depth, independently of texture height.
// Material layers break exact ties without moving a sprite across a lane.
export function streetDepth(point: TilePoint, layer=0) {
  return depthKey(point,layer*.001);
}
