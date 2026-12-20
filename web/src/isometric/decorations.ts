import * as PIXI from "pixi.js";
import { depthKey, projectTile, projectWorldPoint } from "./projection.js";

export type IsoDecorationKind = "tree" | "bench" | "lamp" | "flower" | "planter" | "fountain";

export function createIsoDecoration(
  kind: IsoDecorationKind,
  x: number,
  y: number,
  mapHeight: number
): PIXI.Container {
  const root = new PIXI.Container();
  const graphic = new PIXI.Graphics();
  if (kind === "tree") {
    graphic.ellipse(0, -4, 28, 12).fill({ color: 0x24382a, alpha: 0.22 });
    graphic.rect(-6, -39, 12, 38).fill({ color: 0x845437 });
    graphic.rect(-19, -43, 38, 11).fill({ color: 0x477d47 });
    graphic.rect(-25, -57, 50, 18).fill({ color: 0x579450 });
    graphic.rect(-16, -72, 33, 19).fill({ color: 0x6aa557 });
    graphic.rect(-7, -84, 14, 14).fill({ color: 0x7cb262 });
    graphic.rect(-18, -51, 8, 8).fill({ color: 0x8bbb62 });
    graphic.rect(10, -68, 8, 8).fill({ color: 0x91bd67 });
    graphic.rect(2, -42, 8, 8).fill({ color: 0x3b703f });
  } else if (kind === "lamp") {
    graphic.ellipse(0, 1, 13, 5).fill({ color: 0x24382a, alpha: 0.2 });
    graphic.rect(-3, -80, 6, 78).fill({ color: 0x424644 });
    graphic.rect(-13, -84, 25, 8).fill({ color: 0x373b3a });
    graphic.rect(-9, -97, 18, 12).fill({ color: 0xffe0a0 });
    graphic.rect(-14, -100, 28, 4).fill({ color: 0x414542 });
    graphic.ellipse(0, -91, 17, 4).fill({ color: 0xffdb7a, alpha: 0.18 });
  } else if (kind === "bench") {
    graphic.ellipse(0, 0, 35, 8).fill({ color: 0x24382a, alpha: 0.2 });
    graphic.poly([-31, -17, 17, -17, 32, -9, -16, -9], true).fill({ color: 0x805038 });
    graphic.poly([-27, -23, 20, -23, 32, -15, -16, -15], true).fill({ color: 0xb77a46 });
    graphic.poly([-16, -36, 20, -36, 31, -29, -6, -29], true).fill({ color: 0x98603a });
    graphic.rect(-20, -9, 5, 13).fill({ color: 0x45413b });
    graphic.rect(20, -9, 5, 13).fill({ color: 0x45413b });
  } else if (kind === "fountain") {
    graphic.ellipse(0, 14, 136, 64).fill({ color: 0x17231d, alpha: 0.24 });
    graphic.ellipse(0, 4, 128, 60).fill({ color: 0x9f9580 });
    graphic.ellipse(0, 4, 128, 60).stroke({ color: 0x5f5646, width: 4, pixelLine: true });
    graphic.ellipse(0, -2, 112, 52).fill({ color: 0x7f7564 });
    graphic.ellipse(0, -8, 96, 44).fill({ color: 0x45a7b2 });
    graphic.ellipse(0, -12, 82, 37).fill({ color: 0x3b939d });
    graphic.ellipse(0, -16, 26, 13).fill({ color: 0xcfc7af });
    graphic.ellipse(0, -22, 12, 6).fill({ color: 0xe8f5f0 });
    graphic.ellipse(-28, -10, 18, 7).fill({ color: 0xcffcff, alpha: 0.65 });
    graphic.ellipse(22, -6, 16, 6).fill({ color: 0xcffcff, alpha: 0.5 });
    graphic.ellipse(0, -28, 5, 5).fill({ color: 0xffffff, alpha: 0.85 });
  } else {

    graphic.ellipse(0, 2, 27, 10).fill({ color: 0x24382a, alpha: 0.18 });
    graphic.poly([-21, -13, 12, -13, 22, -4, -11, -4], true).fill({ color: 0xa95439 });
    graphic.poly([-21, -19, 12, -19, 22, -10, -11, -10], true).fill({ color: 0xd88b57 });
    if (kind === "flower") {
      graphic.rect(-10, -30, 5, 15).fill({ color: 0x548d48 });
      graphic.rect(2, -35, 5, 20).fill({ color: 0x5b954b });
      graphic.ellipse(-8, -31, 5, 5).fill({ color: 0xf5c95e });
      graphic.ellipse(5, -35, 5, 5).fill({ color: 0xe88a72 });
    } else {
      graphic.rect(-12, -38, 8, 24).fill({ color: 0x4e8b50 });
      graphic.rect(0, -42, 8, 28).fill({ color: 0x659c57 });
      graphic.rect(7, -35, 7, 21).fill({ color: 0x72a959 });
    }
  }
  root.addChild(graphic);
  if (kind === "fountain") {
    const position = projectWorldPoint({ x, y }, mapHeight);
    root.position.set(position.x, position.y);
  } else {
    const ground = projectWorldPoint({ x, y }, mapHeight);
    root.position.set(ground.x, ground.y);
  }
  root.zIndex = depthKey({ x, y }, kind === "fountain" ? 4 : 3);
  return root;
}

export function isoGroundOrigin(x: number, y: number, mapHeight: number): { x: number; y: number } {
  return projectTile({ x, y }, mapHeight);
}
