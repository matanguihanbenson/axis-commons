import type {Point} from "../../../src/protocol.js";
import {TOWN_SQUARE_HEIGHT,TOWN_SQUARE_WIDTH} from "../../../src/world/townSquareLayout.js";
import {pickTile,projectWorldPoint} from "./projection.js";

export const BLOCK=8;
export const blockKey=(p:Point)=>Math.floor(p.x/BLOCK)+","+Math.floor(p.y/BLOCK);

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
      const dx=Math.abs(p.x-focus.x)-w-64*BLOCK-230;
      const dy=p.y-focus.y;
      const limit=h+32*BLOCK+(dy>0?660:160);
      if (dx>512 || Math.abs(dy)>limit+320) continue;
      blocks.push({x,y,visible:dx<0 && Math.abs(dy)<limit});
    }
  }
  return blocks;
}
