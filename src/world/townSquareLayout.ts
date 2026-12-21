import type { Point } from "../protocol.js";
import { LOT_SPECS } from "./homes.js";

export const TOWN_SQUARE_ID = "town-square";
export const TOWN_SQUARE_WIDTH = 360;
export const COAST_START = 360;
export const TOWN_SQUARE_HEIGHT = COAST_START+16;
export const BEACH = {x:170,y:COAST_START+11};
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
  ["palm",88],["orchard",116],["heights",146],["lake",174],["hill",205],["canal",232],["sunset",265],
  ["marina",292],["meadow",310],["maple",334],["strand",352]
].map(([name, y]) => ({
  id: name + "-avenue", startY: +y - 1, endY: +y + 1,
  crossings: Array.from({ length: TOWN_SQUARE_WIDTH/8 }, (_, i) => 4 + i * 8)
}));

export const BOULEVARDS = [22,50,88,120,152,184,216,248,272,298,328,348];
// Even a full-length bus can wait between neighboring zebra crossings.
export const SIDE_CROSSINGS = [4,11,21,30,38,47,53,61,68,
  ...Array.from({length:35},(_,i)=>76+i*8).filter(y=>TOWN_SQUARE_ROADS.every(r=>Math.abs(y-r.startY-1)>2))];
export const RAIL_X = 17;
export const RAIL_HEIGHT = 228;
export const DISTRICT_SIZE=72;
export const DISTRICT_COLUMNS=TOWN_SQUARE_WIDTH/DISTRICT_SIZE;
export const DISTRICTS=[
  "Liwasan Park","University Row","Palm Grove","East Market","Glass Harbor",
  "Orchard End","Cedar Heights","Museum Quarter","Hillside","Bayview",
  "Lantern Bay","Lake Gardens","Sunrise Park","Riverbank","Willow Vale",
  "South Gardens","Canal Town","Star Plaza","Sunset Point","Copper Row",
  "Windmill Hill","Maple Green","Seaport","Rose Terrace","Pearl Strand"
];
export const districtIndex=(p:Point)=>Math.floor(Math.min(p.y,COAST_START-1)/DISTRICT_SIZE)*DISTRICT_COLUMNS+Math.floor(p.x/DISTRICT_SIZE);
export const RAIL_COLUMNS=[RAIL_X,96,169,237,313,356];
export const STATIONS = [
  {id:"north",name:"North Gardens",x:RAIL_X+2,y:13},
  {id:"central",name:"Liwasan Central",x:RAIL_X+2,y:33},
  {id:"quay",name:"South Quay",x:RAIL_X+2,y:60}
];
// The order is the physical order along a double-track line, including the
// original three stops. A single ticket covers the full through journey.
for (const [i,x] of RAIL_COLUMNS.entries()) {
  const rows=[33,105,181,249,321];
  for(const y of i%2 ? rows.reverse():rows) {
    if(i===0 && y===33) continue;
    const name=i===RAIL_COLUMNS.length-1?
      ["North Cape","Bay Esplanade","Willow East","Copper Docks","Pearl Beach"][Math.floor(y/72)]:
      DISTRICTS[districtIndex({x,y})];
    STATIONS.push({id:name.toLowerCase().replaceAll(" ","-"),name,x:x+2,y});
  }
}
export const RAIL_PIERS = [6, 21, 24, 30, 36, 41, 48, 52, 58, 61, 67];
export const railPiers=RAIL_PIERS.map(y=>({x:RAIL_X,y}));
for(let x=RAIL_X+9;x<RAIL_COLUMNS.at(-1)!-7;x+=6) {
  if(BOULEVARDS.every(b=>Math.abs(x-b)>2)) railPiers.push({x,y:2});
}
for (const x of RAIL_COLUMNS) for(let y=x===RAIL_X?74:12;y<346;y+=6) {
  if (TOWN_SQUARE_ROADS.some(r=>Math.abs(r.startY+1-y)<=2) ||
    STATIONS.some(s=>x===s.x-2 && Math.abs(s.y-y)<=2)) continue;
  railPiers.push({x,y});
}
for(let i=1;i<RAIL_COLUMNS.length;i++) {
  const y=i%2?344:5;
  for(let x=RAIL_COLUMNS[i-1]+8;x<RAIL_COLUMNS[i]-7;x+=6)
    if(BOULEVARDS.every(b=>Math.abs(x-b)>2)) railPiers.push({x,y});
}

export const townSquareTiles: string[][] = Array.from({ length: TOWN_SQUARE_HEIGHT }, (_, y) =>
  Array.from({ length: TOWN_SQUARE_WIDTH }, (_, x) =>
    x < 1 || y < 1 || x >= TOWN_SQUARE_WIDTH-1 || y >= COAST_START-1 || x % 8 === 4 ? "sidewalk" : "grass"));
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
for (const x of BOULEVARDS) for (let y=0;y<COAST_START;y++) {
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
  fill(station.x-3,station.y-1,3,3,"platform",true);
  fill(station.x,station.y-1,2,3,"sidewalk");
}
for (const {x,y} of railPiers) fill(x,y,1,1,"pier",true);
shop("mall", 26, 22);
shop("tower", 42, 22);
shop("apartment", 46, 22);
shop("gate", 42, 13);
shop("florist", 46, 13);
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
    if (y===3 && x>=16 || x===16 || (x===26 && y===49) || (y===67 && x===66)) continue;
    if (y===49 && (x===5 || x===66)) {
      shop("hospital",x,y);
      continue;
    }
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
      shop(y===49 && x===32 || y===59 && x===11 || y===3 && x===11 ? "house" : styles[(seed+Math.floor(row/2))%8], x, y);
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

// Across the boulevard from the fair, outside the railway corridor.
export const ZOO={x:59,y:105};
export const FAIR={x:28,y:105};
export const HABITATS=[
  {sprite:"panda",x:55,y:97},{sprite:"giraffe",x:60,y:97},
  {sprite:"penguin",x:55,y:102},{sprite:"elephant",x:60,y:102},
  {sprite:"flamingo",x:55,y:108},{sprite:"zebra",x:60,y:108}
];
export const inZoo=(p:Point)=>p.x>=53 && p.x<=65 && p.y>=94 && p.y<=111;
export const inFair=(p:Point)=>p.x>=25 && p.x<=46 && p.y>=94 && p.y<=111;
fill(53,94,13,18,"plaza");
fill(25,94,22,18,"plaza");
fill(52,105,7,1,"sidewalk");
for (const h of HABITATS) prop(h.sprite,h.x,h.y,378,3);
for (const y of [94,111]) for(let x=25;x<=65;x+=2) {
  if(x>46 && x<53) continue;
  prop(x%4===1?"tree":"pink",x,y,178);
}
for(const [x,y] of [[54,99],[62,106],[57,105],[29,108],[34,101],[39,105],[45,101]])
  prop("bench",x,y,91);
prop("zooGate",59,104,206);
prop("fairGate",26,104,220);
shop("wheel",32,96);
shop("carousel",38,96);
shop("playground",40,105);
shop("arcade",28,96);
shop("dessert",43,96);
prop("stage",35,107,243,3);
for (const x of [30,33,37,41,44]) {
  prop("parasol",x,103,146);
  prop("flowers",x+1,109,116);
}
for (const x of [54,59,64,27,32,38,43]) prop("lamp",x,100,58);
export const districtStops: Array<Point & {name:string}>=[];
const centers=["fountain","office","gazebo","mall","tower","tree","apartment","museum","tower","gazebo",
  "gate","gazebo","fountain","bridge","pink","pink","clock","cinema","mall","office",
  "gazebo","tree","gate","pink","tower"];
for (let d=1;d<DISTRICTS.length;d++) {
  const ox=d%DISTRICT_COLUMNS*DISTRICT_SIZE,oy=Math.floor(d/DISTRICT_COLUMNS)*DISTRICT_SIZE;
  const open=(x:number,y:number,w:number,h:number)=>{
    if (x<ox+3 || y<oy+3 || x+w>ox+DISTRICT_SIZE-3 || y+h>oy+DISTRICT_SIZE-3) return false;
    // Keep the reclaimed old airfield as landscaped public space.
    if(x<149 && x+w>123 && y<330 && y+h>313) return false;
    if(d===5 && y<=112 && y+h>=93) return false;
    if(y<8 || y<348 && y+h>340 || RAIL_COLUMNS.some(r=>r>=x-3 && r<x+w+3)) return false;
    if (BOULEVARDS.some(b=>b>=x-2 && b<x+w+2) ||
        TOWN_SQUARE_ROADS.some(r=>r.startY+1>=y-2 && r.startY+1<y+h+2)) return false;
    for (let j=y;j<y+h;j++) for(let i=x;i<x+w;i++) if (townSquareBlocked.has(i+","+j)) return false;
    return true;
  };
  let hx=0,hy=0;
  if (d===5) {
    hx=32;hy=104;
    districtStops.push({name:DISTRICTS[d],x:32,y:109});
    shop("apartment",6,103);
  } else {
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
  } else prop(icon,hx+3,hy+2,icon==="tower"?336:222,3);
  if (icon!=="bridge") shop("apartment",hx+5,hy);
  prop("lamp",hx+1,hy+4,56);
  prop("bench",hx+6,hy+4,97);
  prop("flowers",hx+1,hy+1,102);
  districtStops.push({name:DISTRICTS[d],x:hx+3,y:hy+5});

  }
  const local=["apartment","bakery","books","office","mart","florist","clinic","post","hotel","dessert"];
  const garden=[2,5,10,11,14,15,20,21,23].includes(d);
  for (let j=0;j<13;j++) for(let i=0;i<13;i++) {
    const seed=(d*191+i*41+j*73+i*j*7)%137;
    const x=ox+4+i*5,y=oy===0?[3,12,21,30,35,39,48,58,67,69,70,70,70][j]:oy+4+j*5;
    if (!open(x,y,4,4) || Math.abs(x-hx-2)<6 && Math.abs(y-hy-2)<6) continue;
    if (seed%10<(garden?4:1)) {
      if(garden && seed%13===0) {
        fill(x,y,4,3,"water",true);
        prop("bench",x+1,y+3,97);
      } else {
        prop(["palm","tree","pink"][d%3],x+1,y+1,146+seed%68);
        prop(seed%2?"flowers":"tree",x+3,y+2,seed%2?95:169);
      }
    } else {
      shop(seed%8===4?"house":seed%4===0?"apartment":local[seed%local.length],x,y);
      fill(x,y+3,4,1,"sidewalk");
      for(let k=0;k<4;k++) if(townSquareTiles[y+k][x-1]==="grass") fill(x-1,y+k,1,1,"sidewalk");
      prop(seed%3?"planter":"lamp",x+3,y+1,seed%3?85:51);
      if(seed%3) prop(seed%2?"pink":"tree",x+3,y+2,145);
    }
  }
}

// Give every district a public safety desk and a walk-in clinic without
// displacing homes, station approaches, the market or existing tenant keys.
for(let i=0;i<DISTRICTS.length;i++) {
  const sites=TOWN_SQUARE_BUILDING_FOOTPRINTS.filter(b=>districtIndex(b)===i);
  function assign(sprite:string,choices:string[]) {
    const site=choices.map(name=>sites.find(b=>b.sprite===name)).find(Boolean);
    if(!site) throw Error("Missing civic parcel in "+DISTRICTS[i]);
    site.sprite=sprite;
    site.id=sprite+"-"+site.x+"-"+site.y;
  }
  const candidates=["post","office","florist","dessert","books","mart","bakery"];
  if(!sites.some(b=>b.sprite==="clinic")) assign("clinic",candidates);
  assign(i===0?"policeHQ":"precinct",i?candidates:["gate",...candidates]);
}

// The promenade connects every boulevard terminus on foot. Leave a clear
// strip between the sun shelters and the swash, even at high tide.
fill(0,COAST_START,TOWN_SQUARE_WIDTH,16,"sand");
fill(0,COAST_START,TOWN_SQUARE_WIDTH,3,"boardwalk");
for(let x=0;x<TOWN_SQUARE_WIDTH;x+=24) {
  const bay=x/24;
  const place=(sprite:string,dx:number,dy:number,width:number)=>prop(sprite,x+dx,COAST_START+dy,width);
  fill(x+11,COAST_START+3,2,5+bay%3,"boardwalk");
  place("lamp",2,0,58);
  place("bench",7,2,108);
  place("palm",3,3,210);
  place("palm",5,4+bay%2,150);
  place("flowers",6,3,96);
  const art=["gazebo","juice","grill","fruit","parasol"][bay%5];
  if(art==="gazebo" || art==="parasol") place(art,15,3,168);
  else {
    const stall={id:"beach-"+bay,art,x:x+15,y:COAST_START+3,
      item:art==="juice"?"Coconut cooler":art==="grill"?"Grilled corn":"Chilled watermelon",
      vendor:art==="grill"?"chef":"cashier"};
    MARKET.push(stall);place(art,15,3,147);
    townSquareTiles[stall.y][stall.x]=stall.id;
  }
  place("lamp",14,2,52);
  place("palm",19,3,181);
  place("parasol",6+bay%3,8+bay%3,138);
  place("parasol",16+bay%4,10-bay%3,124);
  if(bay%2) place("palm",22,7,187);
}
