import { TOWN_SQUARE_WIDTH } from "../../../src/world/townSquareLayout.js";

export const yardInset=1.5;
export const yardEnds=[yardInset,TOWN_SQUARE_WIDTH-1-yardInset];
export const halfFacade=106;
export const doorWidth=82;

// Vehicle art already mirrors the vertical roads. Work in that local space:
// traffic is always parallel to the 2:1 screen diagonal. The far entrance
// is on the hidden side, so the solid building occludes it.
export function yardPassage(x:number,y:number,vertical:boolean) {
  const along=vertical?y:x;
  const fromStart=along-yardEnds[0],fromEnd=yardEnds[1]-along;
  const gap=Math.min(fromStart,fromEnd);
  if(gap>6) return;
  const far=fromEnd<fromStart;
  const edge=(halfFacade-gap*64)*(far?-1:1);
  const jamb=edge+(far?1:-1)*(doorWidth/2-6);
  // Clip to the inner jamb and the underside of the lintel. At either
  // portal the mask moves past the wheels at exactly the car's speed.
  const ceiling=edge-99-jamb/2;
  const aperture=far
    ? [-620,-520,jamb,-520,jamb,520,-620,520]
    : [jamb,ceiling,620,edge-99-310,620,520,jamb,520];
  return {far,jamb,aperture,gap};
}
