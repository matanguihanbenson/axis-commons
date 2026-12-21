import { Graphics, Sprite, Texture } from "pixi.js";

// Fixed road and track geometry lives in render groups. Keep adjacent
// pieces in one batch even when a crossing exceeds Pixi's auto threshold.
export function fixedInk() {
  const g=new Graphics();
  g.context.batchMode="batch";
  return g;
}

let disc:Texture|undefined;
export function ellipse(rx:number,ry:number,color:number,alpha:number) {
  if(!disc) {
    const canvas=document.createElement("canvas");
    canvas.width=512;canvas.height=256;
    const ctx=canvas.getContext("2d")!;
    ctx.fillStyle="#ffffff";
    ctx.beginPath();
    ctx.ellipse(256,128,255,127,0,0,Math.PI*2);
    ctx.fill();
    disc=Texture.from(canvas,true);
  }
  const sprite=new Sprite(disc);
  sprite.anchor.set(.5);
  sprite.setSize(rx*2,ry*2);
  sprite.tint=color;
  sprite.alpha=alpha;
  return sprite;
}
