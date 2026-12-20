import { Container, Graphics, Sprite, Text, Texture } from "pixi.js";
import type { Point } from "../../../src/protocol.js";
import { stepDurationMs, type NpcStep } from "../../../src/world/npcs.js";
import { TOWN_SQUARE_HEIGHT, TOWN_SQUARE_WIDTH } from "../../../src/world/townSquareLayout.js";
import { projectWorldPoint, depthKey } from "./projection.js";
import { TRAFFIC_ROADS } from "./cityLayout.js";
import { createTraffic, stepTraffic } from "./traffic.js";
import { serviceActors, type ActorPose } from "./serviceJobs.js";

export interface NpcView {
  id: string;
  sprite: string;
  role: string;
  position: Point;
  step: NpcStep;
  stepStartedAt: number;
}

export function jobPose(npc: NpcView, now: number, reduced: boolean): ActorPose {
  const { step, position, id, sprite } = npc;
  const phase = Math.max(0, now - npc.stepStartedAt);
  const t = reduced ? 0 : Math.min(1, phase / stepDurationMs(step, position));
  const dx = (step.tile?.x ?? position.x) - position.x;
  const dy = (step.tile?.y ?? position.y) - position.y;
  return {
    id, sprite, phase: phase / 1000, action: step.action ?? (dx || dy ? "walk" : "wait"), facing: dx - dy,
    x: position.x + dx * t, y: position.y + dy * t
  };
}

export function foot(p: Point, town: boolean) {
  return town ? projectWorldPoint(p, TOWN_SQUARE_HEIGHT) : { x: p.x * 48 + 24, y: p.y * 48 + 38 };
}

function person(layer: Container, name?: string, mine = false) {
  const root = layer.addChild(new Container());
  root.addChild(new Graphics().ellipse(0, 0, 16, 6).fill({color:0x302a34,alpha:.26}));
  const art = root.addChild(new Sprite());
  art.anchor.set(.5,1);
  if (name) {
    const label = root.addChild(new Text({
      text: name, style: { fontFamily:"system-ui", fontSize:17, fontWeight:"700", fill:0xfffcdf }
    }));
    label.anchor.set(.5);
    label.y = -94;
    const width = label.width + 26;
    root.addChildAt(new Graphics().roundRect(-width/2,-109,width,30,13)
      .poly([-6,-80,0,-72,6,-80]).fill(mine ? 0x13584e : 0x40315c)
      .stroke({ color:0xffe9a9, width:2 }), 2);
  }
  const detail = root.addChild(new Graphics());
  return { root, art, detail, flip:1, back:false };
}

export function actors(layer: Container, frames: Map<string,Texture>, reduced: boolean) {
  const people = new Map<string, ReturnType<typeof person>>();
  const fleet = createTraffic(TRAFFIC_ROADS, TOWN_SQUARE_WIDTH);
  const cars = fleet.map(car => {
    const root = layer.addChild(new Container());
    const key = (car.kind === "police" ? "policeCar" : car.kind) + (car.direction === 1 ? "" : "Back");
    const shadow = root.addChild(new Graphics());
    const width = (car.length + .82) * 64;
    shadow.ellipse(0, 0, width*.52, width*.142).fill({color:0x14202c,alpha:.36});
    shadow.rotation = .44;
    const body = root.addChild(new Sprite(frames.get(key)));
    body.anchor.set(.5,.7);
    body.scale.set(width / body.texture.width);
    const lights = root.addChild(new Graphics());
    if (car.kind === "ambulance" || car.kind === "police") {
      lights.position.set(width * (car.direction === 1 ? .06 : -.06), body.height * -.46);
      for (const x of [-8,8]) lights.circle(x,0,6).fill(x < 0 ? 0xff533d : 0x8ccfff).circle(x,0,3).fill(0xfff5d6);
    }
    return { root, car, lights };
  });
  function draw(pose: ActorPose, town: boolean, name?: string, mine = false, back?: boolean) {
    const { id, sprite, action, facing, phase } = pose;
    let view = people.get(id);
    if (!view) {
      view = person(layer, name, mine);
      people.set(id, view);
    }
    const { root, art } = view;
    root.visible = true;
    root.position.copyFrom(foot(pose,town));
    root.zIndex = town ? depthKey(pose, 18) : pose.y;
    root.scale.set(town ? 1 : .66);
    if (facing) view.flip = Math.sign(facing);
    if (back !== undefined) view.back = back;
    const walking = action === "walk" && !reduced;
    const step = Math.floor(phase * 6.2) % 4;
    let key = sprite;
    if (sprite === "red" || sprite === "blue") {
      key += (view.back ? "Back" : "") + (walking ? step : 0);
    } else if (["open","tend","push","signal"].includes(action)) key = action;
    else if (walking && step % 2) key += step === 3 && frames.has(sprite+"1") ? "1" : "0";
    art.texture = frames.get(key) ?? frames.get(sprite)!;
    const height = action === "tend" ? 48 : sprite === "patient" ? 57 : name ? 67 : 61;
    const scale = height / art.texture.height;
    art.scale.set(scale * view.flip, scale);
    art.y = walking ? -Math.abs(Math.sin(phase * 9.7)) * 2 : 0;
    const detail = view.detail;
    detail.clear();
    if (reduced) return;
    if (action === "water" || action === "pull-coffee") {
      const steam = action === "pull-coffee";
      for (let i = 0; i < 4; i++) {
        const t = (phase * 1.5 + i / 4) % 1;
        detail.circle(19 + 4 * t, -16 + (steam ? -23 : 15) * t, steam ? 3 : 1.6)
          .fill({color:steam ? 0xfff8ee : 0x55ccfe, alpha:1-t});
      }
    } else if (action === "hammer") {
      const t = phase * 2 % 1;
      detail.star(18,-13,4,6*t).fill({color:0xffc44c,alpha:1-t});
    }
  }
  function traffic(now: number, players: Point[], town: boolean, focus: Point, width: number, height: number) {
    for (const view of people.values()) view.root.visible = false;
    if (town && !reduced) stepTraffic(fleet, players, now);
    for (const {root,car,lights} of cars) {
      const center = foot(car,true);
      root.visible = town && Math.abs(center.x-focus.x) < width*.5+300 && Math.abs(center.y-focus.y) < height*.62+240;
      if (!root.visible) continue;
      root.position.copyFrom(center);
      root.zIndex = depthKey(car,5);
      lights.alpha = reduced ? 0 : .42 + .38 * Math.sin(now * .009 + car.cycle);
      for (const pose of serviceActors(car)) draw(pose, true);
    }
  }
  return { draw, traffic };
}
