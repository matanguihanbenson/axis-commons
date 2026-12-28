import type { Point } from "../protocol.js";
import {WalkGrid} from "./walkGrid.js";
import {
  TOWN_SQUARE_ID,
  TOWN_SQUARE_WIDTH,
  TOWN_SQUARE_HEIGHT,
  TOWN_SQUARE_SPAWN,
  TOWN_SQUARE_CAFE_DOOR,
  townSquareBlocked
} from "./townSquareLayout.js";

export interface SeatSpec {
  id: string;
  tableId: string;
  position: Point;
}

export interface TableSpec {
  id: string;
  seats: string[];
}

export interface TileMap {
  id: string;
  revision: string;
  width: number;
  height: number;
  spawn: Point;
  walkable: Set<string> | WalkGrid;
  seats: Map<string, SeatSpec>;
  tables: Map<string, TableSpec>;
  exits: Array<{ from: Point; to: string; toTile: Point }>;
}


function key(point: Point): string {
  return `${point.x},${point.y}`;
}

export function createCafeMap(): TileMap {
  const width = 10;
  const height = 8;
  const walkable = new Set<string>();
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      walkable.add(`${x},${y}`);
    }
  }

  const seats: SeatSpec[] = [
    { id: "t1-s1", tableId: "t1", position: { x: 1, y: 1 } },
    { id: "t1-s2", tableId: "t1", position: { x: 4, y: 1 } },
    { id: "t1-s3", tableId: "t1", position: { x: 1, y: 4 } },
    { id: "t1-s4", tableId: "t1", position: { x: 4, y: 4 } },
    { id: "t2-s1", tableId: "t2", position: { x: 6, y: 1 } },
    { id: "t2-s2", tableId: "t2", position: { x: 9, y: 1 } },
    { id: "t2-s3", tableId: "t2", position: { x: 6, y: 4 } },
    { id: "t2-s4", tableId: "t2", position: { x: 9, y: 4 } }
  ];

  const seatMap = new Map<string, SeatSpec>();
  for (const seat of seats) {
    seatMap.set(seat.id, seat);
    walkable.delete(`${seat.position.x},${seat.position.y}`);
  }

  const tables = new Map<string, TableSpec>([
    ["t1", { id: "t1", seats: ["t1-s1", "t1-s2", "t1-s3", "t1-s4"] }],
    ["t2", { id: "t2", seats: ["t2-s1", "t2-s2", "t2-s3", "t2-s4"] }]
  ]);

  return {
    id: "cafe-corner",
    revision: "cafe-v1",
    width,
    height,
    spawn: { x: 0, y: 0 },
    walkable,
    seats: seatMap,
    tables,
    exits: [{ from: { x: 9, y: 3 }, to: "town-square", toTile: { ...TOWN_SQUARE_CAFE_DOOR } }]
  };
}



let townCells:WalkGrid|undefined;
export function createTownSquareMap(): TileMap {
  const width=TOWN_SQUARE_WIDTH,height=TOWN_SQUARE_HEIGHT;
  if(!townCells) {
    townCells=new WalkGrid(width,height);
    for(const key of townSquareBlocked) townCells.delete(key);
  }
  const walkable=new WalkGrid(width,height,townCells);

  return {
    id: TOWN_SQUARE_ID,
    revision: "town-square-isometric-v10",
    width,
    height,
    spawn: { ...TOWN_SQUARE_SPAWN },
    walkable,
    seats: new Map(),
    tables: new Map(),
    exits: [{ from: { ...TOWN_SQUARE_CAFE_DOOR }, to: "cafe-corner", toTile: { x: 9, y: 3 } }]
  };
}

export function isWalkable(map: TileMap, point: Point): boolean {
  return (
    point.x >= 0 &&
    point.y >= 0 &&
    point.x < map.width &&
    point.y < map.height &&
    (map.walkable instanceof WalkGrid
      ? Number.isInteger(point.x) && Number.isInteger(point.y) && map.walkable.hasIndex(point.y*map.width+point.x)
      : map.walkable.has(`${point.x},${point.y}`))
  );
}

export function manhattan(a: Point, b: Point): number {
  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
}

// Searches run synchronously. Reuse numeric scratch space, with a fresh stamp
// per search so changing occupants, doors or maps never reuses stale paths.
function scratch(size:number) {
  return {checked:new Int32Array(size),closed:new Int32Array(size),discovered:new Int32Array(size),
    cost:new Float64Array(size),parent:new Int32Array(size),stamp:0};
}
let work=scratch(0);

export function findPath(
  map: TileMap,
  start: Point,
  goal: Point,
  blocked: Set<string>
): Point[] | null {
  if (!isWalkable(map, start) || !isWalkable(map, goal)) {
    return null;
  }
  const goalKey = `${goal.x},${goal.y}`;
  if (blocked.has(goalKey)) {
    return null;
  }
  const startKey = `${start.x},${start.y}`;
  if (startKey === goalKey) {
    return [];
  }

  const {width,height}=map;
  if(work.cost.length<width*height || work.stamp===0x7fffffff) work=scratch(width*height);
  const stamp=++work.stamp;
  const {checked,closed,discovered,cost,parent}=work;
  const first=start.y*width+start.x,last=goal.y*width+goal.x;
  const walkable=map.walkable;
  // Seed only the current search. Blocked cells must not leak between
  // simultaneous walks, occupants or changes of map.
  if(walkable instanceof WalkGrid) for(const key of blocked) {
    const i=walkable.index(key);
    if(i>=0) checked[i]=-stamp;
  }
  function legal(x:number,y:number) {
    if(x<0 || y<0 || x>=width || y>=height) return false;
    const index=y*width+x;
    if(Math.abs(checked[index])!==stamp) {
      if(walkable instanceof WalkGrid) checked[index]=walkable.hasIndex(index)?stamp:-stamp;
      else {
        const id=x+","+y;
        checked[index]=walkable.has(id) && !blocked.has(id)?stamp:-stamp;
      }
    }
    return checked[index]===stamp;
  }
  discovered[first]=stamp;
  cost[first]=0;
  const open=[{point:first,score:0}];
  function push(point:number,score:number) {
    let i = open.length;
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (open[parent].score <= score) break;
      open[i] = open[parent];
      i = parent;
    }
    open[i] = { point, score };
  }
  function pop() {
    const result = open[0].point;
    const tail = open.pop()!;
    if (!open.length) return result;
    let i = 0;
    while (i * 2 + 1 < open.length) {
      let child = i * 2 + 1;
      if (child + 1 < open.length && open[child + 1].score < open[child].score) child++;
      if (tail.score <= open[child].score) break;
      open[i] = open[child];
      i = child;
    }
    open[i] = tail;
    return result;
  }
  while(open.length) {
    const current=pop();
    if(closed[current]===stamp) continue;
    closed[current]=stamp;
    if(current===last) {
      const path:Point[]=[];
      for(let i=current;i!==first;i=parent[i]) path.push({x:i%width,y:Math.floor(i/width)});
      return path.reverse();
    }
    const x=current%width,y=Math.floor(current/width);
    for(let dy=-1;dy<=1;dy++) for(let dx=-1;dx<=1;dx++) {
      if(!dx && !dy) continue;
      const nx=x+dx,ny=y+dy,next=ny*width+nx;
      if(closed[next]===stamp || !legal(nx,ny)) continue;
      const diagonal=dx!==0 && dy!==0;
      if(diagonal && (!legal(nx,y) || !legal(x,ny))) continue;
      const tentative=cost[current]+(diagonal?Math.SQRT2:1);
      if(discovered[next]===stamp && tentative>=cost[next]) continue;
      discovered[next]=stamp;
      parent[next]=current;
      cost[next]=tentative;
      const ax=Math.abs(nx-goal.x),ay=Math.abs(ny-goal.y),short=Math.min(ax,ay);
      const octile=Math.max(ax,ay)-short+short*Math.SQRT2;
      push(next,tentative+octile);
    }
  }
  return null;
}

export function getExit(map: TileMap, point: Point): { to: string; toTile: Point } | undefined {
  return map.exits.find((exit) => exit.from.x === point.x && exit.from.y === point.y);
}
