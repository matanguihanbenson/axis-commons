import type { Point } from "../protocol.js";
import { LOT_SPECS } from "./homes.js";

export const TOWN_SQUARE_ID = "town-square";
export const TOWN_SQUARE_WIDTH = 288;
export const TOWN_SQUARE_HEIGHT = 288;
export const PARK = { x: 36, y: 36 };
export const TOWN_SQUARE_SPAWN = { x: 38, y: 38 };
export const TOWN_SQUARE_CAFE_DOOR = { x: 32, y: 34 };
export const TOWN_SQUARE_BUS_TERMINAL = { x: 31, y: 23, width: 11, depth: 3 };
export const MARKET = [
  { id: "grill", item: "BBQ skewer", x: 32, y: 38, vendor: "chef" },
  { id: "juice", item: "Calamansi juice", x: 38, y: 32, vendor: "cashier" },
  { id: "fruit", item: "Mango", x: 34, y: 41, vendor: "cashier" },
  { id: "blooms", item: "Sampaguita", x: 41, y: 34, vendor: "gardener" },
  { id: "market-0", art: "grill", item: "Banana cue", x: 26, y: 35, vendor: "chef" },
  { id: "market-1", art: "juice", item: "Buko juice", x: 26, y: 37, vendor: "cashier" },
  { id: "market-2", art: "fruit", item: "Pineapple", x: 26, y: 39, vendor: "cashier" },
  { id: "market-3", art: "blooms", item: "Orchids", x: 26, y: 41, vendor: "gardener" },
  { id: "market-4", art: "grill", item: "Fish balls", x: 29, y: 35, vendor: "chef" },
  { id: "market-5", art: "juice", item: "Melon cooler", x: 29, y: 37, vendor: "cashier" },
  { id: "market-6", art: "fruit", item: "Papaya", x: 29, y: 39, vendor: "cashier" },
  { id: "market-7", art: "blooms", item: "Sunflowers", x: 29, y: 41, vendor: "gardener" }
];
export const VISIT_TICKETS = 4;
export const TOWN_SQUARE_ROADS = [
  ["north", 9], ["market", 18], ["station", 27],
  ["plaza", 45], ["garden", 55], ["harbor", 64],
  ["palm",88],["orchard",116],["heights",146],["lake",174],["hill",205],["canal",232],["sunset",265]
].map(([name, y]) => ({
  id: name + "-avenue", startY: +y - 1, endY: +y + 1,
  crossings: Array.from({ length: TOWN_SQUARE_WIDTH/8 }, (_, i) => 4 + i * 8)
}));

export const BOULEVARDS = [22,50,88,120,152,184,216,248,272];
// Even a full-length bus can wait between neighboring zebra crossings.
export const SIDE_CROSSINGS = [4,11,21,30,38,47,53,61,68,
  ...Array.from({length:27},(_,i)=>76+i*8).filter(y=>TOWN_SQUARE_ROADS.every(r=>Math.abs(y-r.startY-1)>2))];
export const RAIL_X = 17;
export const RAIL_HEIGHT = 228;
export const STATIONS = [
  {id:"north",name:"North Gardens",x:RAIL_X+2,y:5},
  {id:"central",name:"Liwasan Central",x:RAIL_X+2,y:33},
  {id:"quay",name:"South Quay",x:RAIL_X+2,y:60}
];
export const RAIL_PIERS = [2, 6, 12, 15, 21, 24, 30, 36, 41, 48, 52, 58, 61, 67];
export const townSquareTiles: string[][] = Array.from({ length: TOWN_SQUARE_HEIGHT }, (_, y) =>
  Array.from({ length: TOWN_SQUARE_WIDTH }, (_, x) =>
    x < 1 || y < 1 || x >= TOWN_SQUARE_WIDTH-1 || y >= TOWN_SQUARE_HEIGHT-1 || x % 8 === 4 ? "sidewalk" : "grass"));
export const townSquareBlocked = new Set<string>();
export const scenery: Array<Point & { sprite: string; width: number }> = [];
export const TOWN_SQUARE_BUILDING_FOOTPRINTS: Array<Point & {
  id: string; sprite: string; width: number; depth: number
}> = [];

function fill(x: number, y: number, width: number, height: number, kind: string, blocked = false) {
  for (let j = y; j < y + height; j++) {
    for (let i = x; i < x + width; i++) {
      townSquareTiles[j][i] = kind;
      if (blocked) townSquareBlocked.add(i + "," + j);
    }
  }
}

for (const road of TOWN_SQUARE_ROADS) {
  fill(0, road.startY - 1, TOWN_SQUARE_WIDTH, 5, "sidewalk");
  for (let x = 0; x < TOWN_SQUARE_WIDTH; x++) {
    if (road.crossings.includes(x)) fill(x, road.startY, 1, 3, "crosswalk");
    else {
      fill(x, road.startY, 1, 3, "road", true);
      fill(x, road.startY + 1, 1, 1, "roadMark", true);
    }
  }
}
for (const x of BOULEVARDS) for (let y=0;y<TOWN_SQUARE_HEIGHT;y++) {
  if (TOWN_SQUARE_ROADS.some(r => y>=r.startY && y<=r.endY)) continue;
  if (SIDE_CROSSINGS.includes(y)) fill(x-1,y,3,1,"crosswalk");
  else fill(x-1,y,3,1,"road",true);
}
const bay = TOWN_SQUARE_BUS_TERMINAL;
fill(bay.x, bay.y, bay.width, bay.depth, "busTerminal", true);
fill(24, 30, 25, 13, "plaza");
fill(28, 21, 17, 2, "sidewalk");

function prop(sprite: string, x: number, y: number, width: number, size = 1) {
  const offset = (size - 1) / 2;
  fill(x - offset, y - offset, size, size, sprite, true);
  scenery.push({ sprite, x, y, width });
}

function shop(sprite: string, x: number, y: number) {
  TOWN_SQUARE_BUILDING_FOOTPRINTS.push({ id: sprite + "-" + x + "-" + y, sprite, x, y, width: 3, depth: 3 });
  fill(x, y, 3, 3, "building", true);
}

// The plaza connects the food market, clinic and civic quarter.
shop("kape", 31, 31);
shop("clinic", 40, 30);
shop("cinema", 26, 30);
shop("museum", 44, 30);
shop("office", 46, 35);
shop("arcade", 45, 40);
shop("hotel", 11, 39);
shop("apartment", 12, 33);
for (const station of STATIONS) {
  fill(RAIL_X-1,station.y-1,3,3,"platform",true);
  fill(station.x,station.y-1,2,3,"sidewalk");
}
for (const y of RAIL_PIERS) fill(RAIL_X,y,1,1,"pier",true);
shop("mall", 26, 22);
shop("tower", 42, 22);
shop("wheel", 46, 22);
shop("gate", 42, 13);
shop("carousel", 46, 13);
shop("playground", 26, 49);
fill(32, 34, 1, 1, "doorCafe");
prop("fountain", PARK.x, PARK.y, 225, 3);
prop("sun", 36, 32, 102);
prop("birds", 32, 36, 94);
prop("clock",43,39,153);
prop("stage",43,34,199);
for (const stall of MARKET) {
  prop(stall.art ?? stall.id, stall.x, stall.y, 124);
  townSquareTiles[stall.y][stall.x]=stall.id;
}
for (const [x,y] of [[31,35],[35,31],[42,39],[39,42],[34,42],[43,35],[25,33],[30,42],[24,41],[25,23]]) prop("lamp",x,y,50);
for (const [x,y] of [[34,35],[35,34],[37,42],[31,37],[37,31],[40,41],[41,40],[40,42],[42,40],
  [41,41],[44,35],[32,30],[24,39],[24,40],[24,35],[47,33],[45,23],[29,30]]) prop("flowers",x,y,98);
for (const [x,y] of [[41,38],[35,41],[42,36],[31,41],[27,36],[28,40],[30,23],[46,21]]) prop("bench",x,y,91);
for (const [x,y] of [[35,30],[39,31],[42,38],[38,42],[44,42],[30,30],[43,41],[43,37],
  [24,36],[24,42],[46,33],[48,39],[19,37],[15,38],[14,40],[11,33],[53,32],[39,23],[25,24],[44,21]]) {
  prop(x % 2 ? "pink" : "tree", x, y, 163);
}
for (const [x,y] of [[37,30],[40,36],[36,40],[31,40],[25,38],[25,40],[42,21]]) prop("parasol",x,y,124);
for (const [x,y] of [[42,41],[41,42],[45,39],[25,42],[45,34],[39,21],[30,33]]) prop("planter",x,y,91);
prop("shelter", 36, 23, 208);

// The two paths across the inlet are real walkable tiles.
for (let y=30;y<=42;y++) {
  fill(54,y,4,1,y===36?"boardwalk":"water",y!==36);
}
for (let x=58;x<=70;x++) {
  fill(x,40,1,3,x===64?"boardwalk":"water",x!==64);
}
fill(58,36,13,1,"sidewalk");
fill(64,30,1,10,"sidewalk");
prop("gazebo",61,33,225,3);
prop("fountain",66,34,148);
for (const [x,y] of [[59,31],[60,38],[63,31],[65,38],[68,35],[69,30],[69,38],[53,39]]) {
  prop("pink",x,y,189);
  prop("flowers",x-1,y+1,100);
}
for (const x of [59,63,67]) prop("bench",x,35,96);

const styles = ["florist","books","mart","bakery","dessert","post","apartment","hotel"];
for (const [row,y] of [3,13,22,32,39,49,59,67].entries()) {
  for (const [i,x] of [5,11,16,26,32,38,44,54,60,66].entries()) {
    if (x===16 || (x===26 && y===49) || (y===67 && x===66)) continue;
    if (y===49 && x===38) {
      prop("flowers",38,50,118);
      prop("bench",40,51,106);
      prop("tree",42,51,179);
      continue;
    }
    if ((x===60 && y===49) || (x===32 && y===59)) {
      shop("clinic",x,y);
      continue;
    }
    if ((y===32 || y===39) && x>=11) continue;
    if (y===22 && x>=26 && x<54 || y===13 && x>=38 && x<54 || y===49 && x===16) continue;
    const seed = (row*3 + i*5)%8;
    if ((row+i)%4===0 || (row===7 && i%2)) {
      prop(seed ? "pink" : "tree", x, y+1, 190);
      prop(seed ? "bench" : "parasol", x+2, y+2, 108);
      prop("flowers",x+3,y,100);
    } else {
      shop(styles[(seed+Math.floor(row/2))%8], x, y);
      prop(seed%3 ? "palm" : "pink",x+3,y+2,164);
    }
    if (y!==22) prop(i%2 ? "lamp" : "planter",x-1,y+2,i%2 ? 53 : 103);
  }
}
for (const x of [2,70]) {
  for (const y of [5,13,22,49,59]) prop("palm",x,y,166);
}
for (const lot of LOT_SPECS) {
  for (const tile of lot.tiles) fill(tile.x, tile.y, 1, 1, "grass");
}

// The park is the old quarter in a four-by-four region. Keep avenues, station
// access and the pavement at every crossing clear when laying out new blocks.
export const DISTRICT_SIZE=72;
export const DISTRICTS=[
  "Liwasan Park","University Row","Palm Grove","East Market",
  "Orchard End","Cedar Heights","Museum Quarter","Hillside",
  "Lantern Bay","Lake Gardens","Sunrise Park","Riverbank",
  "South Gardens","Canal Town","Star Plaza","Sunset Point"
];
export const districtIndex=(p:Point)=>Math.floor(p.y/DISTRICT_SIZE)*4+Math.floor(p.x/DISTRICT_SIZE);
export const districtStops: Array<Point & {name:string}>=[];
const centers=["fountain","office","gazebo","mall","tree","apartment","museum","tower",
  "gate","gazebo","fountain","bridge","pink","clock","cinema","wheel"];
for (let d=1;d<DISTRICTS.length;d++) {
  const ox=d%4*DISTRICT_SIZE,oy=Math.floor(d/4)*DISTRICT_SIZE;
  const open=(x:number,y:number,w:number,h:number)=>{
    if (x<ox+3 || y<oy+3 || x+w>ox+DISTRICT_SIZE-3 || y+h>oy+DISTRICT_SIZE-3) return false;
    if (BOULEVARDS.some(b=>b>=x-2 && b<x+w+2) ||
        TOWN_SQUARE_ROADS.some(r=>r.startY+1>=y-2 && r.startY+1<y+h+2)) return false;
    for (let j=y;j<y+h;j++) for(let i=x;i<x+w;i++) if (townSquareBlocked.has(i+","+j)) return false;
    return true;
  };
  let hx=0,hy=0;
  for (const y of [32,35,26,20,8,48,57]) {
    const x=[32,24,38,18,48,6].find(x=>open(ox+x,oy+y,8,7));
    if (x!==undefined) {hx=ox+x;hy=oy+y;break;}
  }
  if (!hx) throw Error("Missing district square "+d);
  fill(hx,hy,8,7,"plaza");
  const icon=centers[d];
  if (["office","mall","apartment","museum","cinema"].includes(icon)) shop(icon,hx+2,hy+1);
  else if (icon==="bridge") {
    fill(hx,hy+2,8,3,"water",true);
    for(let j=hy+2;j<hy+5;j++) {townSquareBlocked.delete((hx+3)+","+j);townSquareTiles[j][hx+3]="boardwalk";}
  } else prop(icon,hx+3,hy+2,icon==="tower" || icon==="wheel"?336:222,3);
  if (icon!=="bridge") shop("apartment",hx+5,hy);
  prop("lamp",hx+1,hy+4,56);
  prop("bench",hx+6,hy+4,97);
  prop("flowers",hx+1,hy+1,102);
  districtStops.push({name:DISTRICTS[d],x:hx+3,y:hy+5});

  const local=["apartment","bakery","books","office","mart","florist","clinic","post","hotel","dessert"];
  const garden=[2,4,8,9,10,11,12].includes(d);
  for (let j=0;j<10;j++) for(let i=0;i<10;i++) {
    const seed=(d*191+i*41+j*73+i*j*7)%137;
    const x=ox+4+i*6+(seed%2),y=oy===0?[3,12,21,30,36,39,48,58,67,69][j]:oy+4+j*6+((seed>>2)%2);
    if (!open(x,y,4,4) || Math.abs(x-hx-2)<9 && Math.abs(y-hy-2)<8) continue;
    if (seed%10<(garden?6:2)) {
      if(garden && seed%9===0) {
        fill(x,y,4,3,"water",true);
        prop("bench",x+1,y+3,97);
      } else {
        prop(["palm","tree","pink"][d%3],x+1,y+1,146+seed%68);
        prop(seed%2?"flowers":"tree",x+3,y+2,seed%2?95:169);
      }
    } else {
      shop(seed%4===0?"apartment":local[seed%local.length],x,y);
      fill(x,y+3,4,1,"sidewalk");
      prop(seed%3?"planter":"lamp",x+3,y+1,seed%3?85:51);
    }
  }
}
