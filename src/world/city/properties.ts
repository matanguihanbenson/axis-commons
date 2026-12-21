import type {Point} from "../../protocol.js";
import type {TileMap} from "../map.js";
import {DISTRICTS,districtIndex,TOWN_SQUARE_BUILDING_FOOTPRINTS,townSquareBlocked} from "../townSquareLayout.js";
import {deckAt,lift,publicGarages} from "./decks.js";

export type Address={building:string;unit:number};
export type Tenancy={apartment?:Address;hotel?:Address};
export type ResidenceView=Tenancy & {taken?:number[];dim?:boolean};
export type BuildingIntent={kind:"building";action:"enter"|"lift"|"claim"|"release"|"unlock"|"exit"|"lights";building?:string;value?:number};

export const properties=TOWN_SQUARE_BUILDING_FOOTPRINTS.flatMap(b=>{
  if(b.sprite!=="hotel" && b.sprite!=="apartment") return [];
  const kind:"hotel"|"apartment"=b.sprite;
  const garage=publicGarages.find(g=>g.id===b.id);
  const approaches=[1,0,2].flatMap(i=>[{x:b.x+i,y:b.y+3},{x:b.x+3,y:b.y+i},
    {x:b.x+i,y:b.y-1},{x:b.x-1,y:b.y+i}]);
  const door=garage?.door??approaches.find(p=>!townSquareBlocked.has(p.x+","+p.y));
  if(!door) throw Error("No way into "+b.id);
  return [{id:b.id,kind,garage,door,center:{x:b.x+1,y:b.y+1},levels:kind==="hotel"?7:5,
    name:DISTRICTS[districtIndex(b)]+" · "+(kind==="hotel"?"Bay Hotel":"Garden Flats")}];
});
export type Property=typeof properties[number];
const byId=new Map(properties.map(b=>[b.id,b]));
export const property=(id?:string)=>id?byId.get(id):undefined;
export const floorOf=(unit:number)=>Math.floor(unit/100);
export const units=(floor:number)=>[1,2,3,4].map(n=>floor*100+n);
export const numbers=(b:Property)=>Array.from({length:b.levels},(_,i)=>units(i+1)).flat();
export const threshold=(unit:number)=>({x:4+(unit%100-1)*3,y:3});
export const front={x:7,y:9},desk={x:7,y:4},switchAt={x:10,y:5},closet={x:2,y:7};
export const levelName=(level:number)=>level===-1?"B1 · Parking":level===0?"Lobby":"Floor "+level;
export const buildingId=(b:Property,floor:number,unit=0)=>["inside",b.id,floor,unit].join("/");
export function inside(place:string) {
  if(!place.startsWith("inside/")) return;
  const [,id,level,n]=place.split("/");
  const b=property(id),floor=Number(level),unit=Number(n);
  if(!b || !Number.isInteger(floor) || floor<0 || floor>b.levels ||
    unit!==0 && (floor===0 || !units(floor).includes(unit)) || buildingId(b,floor,unit)!==place) return;
  return {b,floor,unit};
}
export function location(place:string) {
  const deck=deckAt(place);
  return deck?{b:property(deck.id)!,floor:-1,unit:0}:inside(place);
}
export type Interior=NonNullable<ReturnType<typeof inside>>;
type Fixture="counter"|"pot"|"sofa"|"table"|"shelf"|"bed"|"kitchen"|"wardrobe"|"lamp"|"work"|"bags"|"tv";
function block(kind:Fixture,x:number,y:number,w=1,h=1) {return {kind,x,y,w,h};}
export function fixtures({b,unit,floor}:Interior) {
  if(unit) return [
    block("bed",2,2,3,3),block("lamp",5,2),block("pot",1,1),block("wardrobe",1,7,1,2),
    block("table",8,5,2,1),block("sofa",8,3,3,1),block("lamp",11,5),
    block("tv",8,7,2),block("pot",13,4),block("shelf",6,1,2),
    b.kind==="hotel"?block("work",11,8,3):block("kitchen",11,8,3,2),
    b.kind==="hotel"?block("bags",3,8,2):block("table",3,8,2),
  ];
  if(floor) return [block("pot",2,2),block("pot",13,8),block("table",5,8,2),block("sofa",8,8,3),
    block("lamp",11,8),block("shelf",1,8,2)];
  return [block("pot",1,1),block("pot",13,1),block("counter",5,2,5,2),block("pot",4,3),block("pot",10,3),
    block("sofa",2,6,3),block("table",3,8),block("lamp",1,8),block("sofa",10,6,3),block("table",11,8),
    block("lamp",13,8),b.kind==="hotel"?block("bags",12,3,2):block("shelf",12,3,2)];
}
export function interiorMap(state:Interior):TileMap {
  const {b,floor,unit}=state;
  const walkable=new Set<string>(),objects=fixtures(state);
  for(let x=1;x<=13;x++) for(let y=floor && !unit?3:1;y<=9;y++) {
    if(objects.some(o=>x>=o.x && x<o.x+o.w && y>=o.y && y<o.y+o.h)) continue;
    walkable.add(x+","+y);
  }
  return {id:buildingId(b,floor,unit),spawn:unit?front:lift,width:15,height:11,revision:"rooms-1",
    walkable,seats:new Map(),tables:new Map(),exits:[]};
}

const entrances=new Set(properties.map(b=>b.door.x+","+b.door.y));
export function sharedEntrance(place:string,point:Point) {
  if(place==="town-square") return entrances.has(point.x+","+point.y);
  const at=location(place);
  if(!at || at.unit) return false;
  const is=(p:Point)=>point.x===p.x && point.y===p.y;
  return is(lift) || (at.floor===0 && (is(desk) || is(front))) ||
    (at.floor>0 && units(at.floor).some(n=>is(threshold(n))));
}
