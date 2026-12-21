import type {Point} from "../../../src/protocol.js";
import {TOWN_SQUARE_HEIGHT,TOWN_SQUARE_WIDTH} from "../../../src/world/townSquareLayout.js";
import {pickTile,projectWorldPoint} from "./projection.js";

export const BLOCK=8;
export const blockKey=(p:Point)=>Math.floor(p.x/BLOCK)+","+Math.floor(p.y/BLOCK);

// Camera targets sit below center on foot and move with the vehicle when
// riding. Culling must use the midpoint of the visible rectangle.
export function viewCenter(camera:Point & {anchor:number},height:number) {
  return {x:camera.x,y:camera.y+(.5-camera.anchor)*height};
}

// Inverse-project a padded viewport. Only touch the small bounding square
// around the camera, then reject its corners in screen space.
export function blocksInView(focus:Point,w:number,h:number) {
  const center=pickTile(focus,TOWN_SQUARE_HEIGHT);
  const radius=Math.ceil(w/128+h/64+30);
  const start=(n:number)=>Math.max(0,Math.floor((n-radius)/BLOCK)*BLOCK);
  const blocks=[];
  for(let y=start(center.y);y<Math.min(TOWN_SQUARE_HEIGHT,center.y+radius);y+=BLOCK) {
    for(let x=start(center.x);x<Math.min(TOWN_SQUARE_WIDTH,center.x+radius);x+=BLOCK) {
      const p=projectWorldPoint({x:x+3.5,y:y+3.5},TOWN_SQUARE_HEIGHT);
      const dx=Math.abs(p.x-focus.x)-w-64*BLOCK;
      const dy=p.y-focus.y;
      const gap=Math.abs(dy)-h-32*BLOCK;
      // Include light pools, cast shadows, tall roofs and the camera's
      // quantization guard. A block's paving does not have a roof.
      const margin=dy>0?730:240;
      if (dx>970 || gap>margin+320) continue;
      const visible=dx<458 && gap<margin;
      const paving=dx<72 && gap<56;
      blocks.push({x,y,visible,paving});
    }
  }
  return blocks;
}
