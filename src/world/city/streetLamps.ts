import {CITY_ROADS} from "./cityLayout.js";
import {garages} from "./parking.js";
import {townSquareBlocked,townSquareTiles,TOWN_SQUARE_WIDTH,TOWN_SQUARE_HEIGHT} from "../townSquareLayout.js";

// The base sits at the kerb edge, outside both the traffic lanes and the
// walkable centre of a pavement tile. Keep crossings and garage mouths clear.
export const lampPosts=CITY_ROADS.flatMap(road=>{
  const posts=[];
  const end=road.vertical?TOWN_SQUARE_HEIGHT:TOWN_SQUARE_WIDTH;
  const axis=(u:number,v:number)=>road.vertical?{x:v,y:u}:{x:u,y:v};
  const cross=CITY_ROADS.filter(other=>!!other.vertical!==!!road.vertical);
  for(let s=2;s<end-1;s+=6) {
    const sign=((s-2)/6+road.centerY)%2?1:-1;
    for(const u of [s,s+1,s-1,s+2]) {
      if(u>=end || road.crossings.some(x=>Math.abs(x-u)<1) || cross.some(r=>Math.abs(r.centerY-u)<3)) continue;
      const curb=axis(u,road.centerY+sign*2);
      if(townSquareBlocked.has(curb.x+","+curb.y) || townSquareTiles[curb.y]?.[curb.x]==="crosswalk" ||
        garages.some(g=>Math.hypot(g.x-curb.x,g.y-curb.y)<1.8 || g.door.x===curb.x && g.door.y===curb.y)) continue;
      posts.push({...axis(u,road.centerY+sign*1.67),curb,arm:road.vertical?-sign:sign,side:sign});
      break;
    }
  }
  return posts;
});
