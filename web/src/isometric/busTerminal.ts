import * as PIXI from "pixi.js";
import { depthKey, projectTile, ISO_HALF_WIDTH } from "./projection.js";
import { TOWN_SQUARE_BUS_TERMINAL } from "../../../src/world/townSquareLayout.js";

function worldPolygon(
  graphics: PIXI.Graphics,
  points: readonly { x: number; y: number }[],
  mapHeight: number,
  color: number,
  alpha = 1
): void {
  const projected = points.map((point) => {
    const projected = projectTile(point, mapHeight);
    return { x: projected.x + ISO_HALF_WIDTH, y: projected.y };
  });
  graphics.poly(projected.flatMap((point) => [point.x, point.y]), true);
  graphics.fill({ color, alpha });
}

export function createBusTerminal(mapHeight: number): PIXI.Container {
  const root = new PIXI.Container();
  const { x, y, width, depth } = TOWN_SQUARE_BUS_TERMINAL;
  const pavement = new PIXI.Graphics();
  worldPolygon(pavement, [
    { x, y }, { x: x + width, y }, { x: x + width, y: y + depth }, { x, y: y + depth }
  ], mapHeight, 0x7b8178);
  pavement.stroke({ color: 0xe6dbbd, width: 4, pixelLine: true });

  for (const bayX of [20.5, 25.1]) {
    worldPolygon(pavement, [
      { x: bayX, y: 12.6 }, { x: bayX + 4.2, y: 12.6 },
      { x: bayX + 4.2, y: 15.8 }, { x: bayX, y: 15.8 }
    ], mapHeight, 0x343d3d, 0.72);
    const curbA = { x: projectTile({ x: bayX, y: 15.8 }, mapHeight).x + ISO_HALF_WIDTH, y: projectTile({ x: bayX, y: 15.8 }, mapHeight).y };
    const curbB = { x: projectTile({ x: bayX + 4.2, y: 15.8 }, mapHeight).x + ISO_HALF_WIDTH, y: projectTile({ x: bayX + 4.2, y: 15.8 }, mapHeight).y };
    pavement.moveTo(curbA.x, curbA.y);
    pavement.lineTo(curbB.x, curbB.y);
    pavement.stroke({ color: 0xf2d783, width: 4, pixelLine: true });
  }
  root.addChild(pavement);

  const canopy = new PIXI.Graphics();
  worldPolygon(canopy, [
    { x: 20.7, y: 12.2 }, { x: 23.3, y: 12.2 },
    { x: 23.3, y: 13.7 }, { x: 20.7, y: 13.7 }
  ], mapHeight, 0x397b75);
  const canopyCorners = [
    { x: 20.7, y: 12.2 }, { x: 23.3, y: 12.2 },
    { x: 23.3, y: 13.7 }, { x: 20.7, y: 13.7 }
  ].map((point) => {
    const projected = projectTile(point, mapHeight);
    return { x: projected.x + ISO_HALF_WIDTH, y: projected.y };
  });
  canopy.poly(canopyCorners.flatMap((point) => [point.x, point.y]), true);
  canopy.stroke({ color: 0xf0cc7c, width: 5, pixelLine: true });
  const signPoint = { x: projectTile({ x: 22, y: 12.5 }, mapHeight).x + ISO_HALF_WIDTH, y: projectTile({ x: 22, y: 12.5 }, mapHeight).y };
  const sign = new PIXI.Text({
    text: "BUS TERMINAL",
    style: { fontFamily: "system-ui, sans-serif", fontSize: 14, fontWeight: "800", fill: 0xfff6dc, letterSpacing: 1 }
  });
  sign.anchor.set(0.5, 0.5);
  sign.position.set(signPoint.x + 72, signPoint.y - 15);
  canopy.addChild(sign);

  for (const xBay of [20.5, 25.1]) {
    const stop = { x: projectTile({ x: xBay + 0.15, y: 12.8 }, mapHeight).x + ISO_HALF_WIDTH, y: projectTile({ x: xBay + 0.15, y: 12.8 }, mapHeight).y };
    const post = new PIXI.Graphics();
    post.rect(stop.x, stop.y - 34, 5, 34).fill({ color: 0x564a3c });
    post.roundRect(stop.x - 10, stop.y - 50, 25, 18, 3).fill({ color: 0xf0d380 });
    post.roundRect(stop.x - 6, stop.y - 47, 17, 12, 2).fill({ color: 0x397b75 });
    canopy.addChild(post);
  }
  root.addChild(canopy);
  root.zIndex = depthKey({ x, y }, 1);
  return root;
}
