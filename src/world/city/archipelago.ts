import {route,type Leg,type View} from "./voyage.js";
import type {RoadNetwork} from "./roadNetwork.js";
import {metroPeriod,metroOffset} from "./outerLoop.js";
import type {Point} from "../../protocol.js";
import type {TileMap} from "../map.js";
import {WalkGrid} from "../walkGrid.js";
import {TOWN_SQUARE_ID as home,TOWN_SQUARE_SPAWN,BEACH} from "../townSquareLayout.js";

export const islands=[
  {id:home,name:"Liwasan",color:0x167268},
  {id:"isle/east",name:"Solara",color:0xc05231},
  {id:"isle/north",name:"Highwater",color:0x245898},
  {id:"isle/west",name:"Westhaven",color:0x695298},
  {id:"isle/south",name:"Coral Bay",color:0x197964}
];
export const outer=(id:string)=>id!==home && islands.some(i=>i.id===id);
export const extent=240;
export const avenues=[40,80,120,160,200];
export const terminals=(id:string)=>outer(id)?{
  port:{x:111,y:237},air:{x:102,y:2},rail:{x:114,y:112},center:{x:101,y:101}
}:{
  port:{x:BEACH.x,y:BEACH.y},air:{x:137,y:2},rail:{x:19,y:33},center:TOWN_SQUARE_SPAWN
};

export const companies=[
  {name:"11 Seven",color:0x16825c,supplier:"Grove Produce",brand:0x388358,body:"chiller" as const},
  {name:"Wc Donalds",color:0xb93d3e,supplier:"Bun & Co",brand:0xd46b28,body:"bakery" as const},
  {name:"Beanline",color:0x63384d,supplier:"Roastworks",brand:0x834557,body:"barrels" as const},
  {name:"Sunpan",color:0x3167a5,supplier:"Millhouse",brand:0x286d96,body:"curtains" as const}
];
export type Landmark=Point & {name:string;sprite:string;accent:number};
export const landmarks:Landmark[]=[];
function site(x:number,y:number,name:string,sprite:string,accent=0x22506a) {
  landmarks.push({x,y,name,sprite,accent});
}
// Keep an entire articulated turn and stop line between a receiving
// street and the next arterial. Shop fronts and service roads share it.
export const supplyY=(i:number)=>[94,175,56,133][i];
for(const [i,c] of companies.entries()) {
  const y=supplyY(i);
  site(88,y,c.supplier,"office",c.brand);
  site(108,y,c.name,["mart","dessert","kape","bakery"][i],c.color);
  site(147,y,c.name+" East",["mart","dessert","kape","bakery"][i],c.color);
}
site(131,90,"Commerce Center","tower");
site(140,90,"City Exchange","office");
site(131,101,"Pacific Bank","office");
site(139,101,"Tidal Grand","hotel");
site(133,108,"Beacon Medical","hospital",0x1a817e);
site(142,108,"Police HQ","policeHQ",0x264785);
site(99,91,"West Precinct","precinct");
site(98,132,"West Clinic","clinic",0x177565);
site(137,133,"Mariner Mall","mall");
site(130,146,"Bay Cinema","cinema");
site(94,145,"Sunwheel Park","wheel",0x965396);
site(102,145,"Carousel","carousel",0xae4664);
site(110,146,"Playland","playground",0x995433);
site(145,146,"Aqua Gardens","fountain");
for(const p of [72,112,152,192]) site(114,p-4,"Central Line","station");
for(const p of [72,112,152,192]) site(172,p-4,"East Line","station");
for(let x=86;x<=146;x+=10) if(x!==116) site(x,154,"Skyline "+x,x%4?"apartment":"office");

export const crossings=[28,52,68,92,102,108,111,132,148,172,188,212];
export const lane=(n:number)=>[10,...avenues,230].some(v=>Math.abs(v-n)<=5);
const zebra=(n:number)=>crossings.some(v=>Math.abs(v-n)<=1);
export const blockedParcel=(x:number,y:number)=>landmarks.some(p=>Math.abs(p.x-x)<=2 && Math.abs(p.y-y)<=2);
let shared:WalkGrid|undefined;
export function islandMap(id:string):TileMap {
  if(!outer(id)) throw Error("Unknown outer island");
  if(!shared) {
    const roads=Array.from({length:extent},(_,i)=>lane(i));
    const stripes=Array.from({length:extent},(_,i)=>zebra(i));
    shared=WalkGrid.from(extent,extent,(x,y)=>
      x>=2 && y>=2 && x<extent-2 && y<extent-2 && (!roads[x] || stripes[y]) &&
      (!roads[y] || stripes[x]) && !blockedParcel(x,y));
  }
  return {id,width:extent,height:extent,revision:id+"-1",spawn:terminals(id).center,walkable:shared,
    seats:new Map(),tables:new Map(),exits:[]};
}

export const travelModes=["bus","taxi","car","ferry","yacht","flight","jet","helicopter","metro"] as const;
export type Mode=typeof travelModes[number];
export type TravelIntent={kind:"voyage";to:string;target:Point;mode:Mode} |
  {kind:"ticket";to:string} | {kind:"registerCraft";mode:Mode};
export type Trip={live?:View;approach?:Point;model?:number;legs?:Leg[];departAt?:number;arriveAfter?:number;arrived?:boolean;from:string;to:string;origin:Point;target:Point;mode:Mode;start:number;duration:number};
export type Passport={trip?:Trip;ticket?:string;owned:Mode[]};
export const privateCraft=(m:Mode)=>m==="yacht" || m==="jet" || m==="helicopter";
export const boarding=(id:string,m:Mode)=>{
  const t=terminals(id);
  return m==="ferry" || m==="yacht"?t.port:m==="flight" || m==="jet" || m==="helicopter"?t.air:m==="metro"?t.rail:undefined;
};
export class Passage {
  constructor(private roads?:RoadNetwork) {}
  readonly players=new Map<string,Passport>();
  act(id:string,from:string,p:Point,action:TravelIntent,clock:number,map:(to:string)=>TileMap|undefined,model?:number) {
    const pass=this.players.get(id)??{owned:[]} as Passport;
    if(pass.trip&&!pass.trip.arrived) return "You are already travelling.";
    if(from!==home && !outer(from)) return "Go outside to plan an island trip.";
    const mode=action.kind==="ticket"?"flight":action.mode;
    if(!travelModes.includes(mode)) return "Choose a valid service.";
    if(mode==="car" && model===undefined) return "Your car is unavailable here. Return to the island where you left it or use a local service.";
    const gate=boarding(from,mode);
    if(mode==="metro" && metroStops.every(s=>Math.hypot(s.x-p.x,s.y-p.y)>3)) return "Walk to a metro stop first.";
    if(gate && mode!=="metro" && Math.hypot(gate.x-p.x,gate.y-p.y)>3) return "Go to the marked boarding point first.";
    this.players.set(id,pass);
    if(action.kind==="registerCraft") {
      if(!privateCraft(mode)) return "This is a public service.";
      if(!pass.owned.includes(mode)) pass.owned.push(mode);
      return;
    }
    const {to}=action;
    if(!islands.some(i=>i.id===to)) return "Choose an island on the map.";
    if(mode==="metro" && (!outer(from) || to!==from)) return "The metro serves this island only.";
    if(to===from && (from===home || gate && mode!=="metro")) return "Choose another island.";
    if(action.kind==="ticket") {pass.ticket=to;return;}
    if(mode==="flight" && pass.ticket!==to) return "Collect a ticket to this island before boarding.";
    if(privateCraft(mode) && !pass.owned.includes(mode)) return "Register your craft first.";
    const target=gate && mode!=="metro"?boarding(to,mode)!:action.target;
    if(!Number.isInteger(target.x) || !Number.isInteger(target.y) ||
      !map(to)?.walkable.has(target.x+","+target.y)) return "Pick an open pavement on the map.";
    if(mode==="metro" && !metroStops.some(s=>s.x===target.x && s.y===target.y)) return "Pick a metro stop.";
    if(mode==="metro") {
      const stop=metroStops.find(s=>Math.hypot(s.x-p.x,s.y-p.y)<=3)!;
      if(stop.x===target.x && stop.y===target.y) return "Choose a different metro stop.";
      const {departAt,arrival}=metroTimes(clock,stop,target);
      pass.trip={from,to,mode,start:clock,departAt,arriveAfter:arrival-clock,duration:arrival-clock,origin:stop,target:{x:target.x,y:target.y}};
      return;
    }
    if(this.roads && (mode==="car" || mode==="taxi" || mode==="bus")) {
      const trip=this.roads.book(from,to,p,target,mode,clock,map,model);
      if(!trip) return "No safe curb found. Walk closer to an avenue and try again.";
      pass.trip=trip;
      return;
    }
    const legs=route(mode,from,to,p,target,clock,map);
    if(!legs.length) return "No safe curb found. Walk closer to an avenue and try again.";
    const duration=legs.reduce((total,leg)=>total+leg.ms,0);
    const departure=legs.findIndex(leg=>leg.stage==="Vehicle departing");
    const arriveAfter=departure<0?duration:legs.slice(0,departure).reduce((total,leg)=>total+leg.ms,0);
    pass.trip={from,to,mode,model:mode==="car"?model:undefined,start:clock,duration,arriveAfter,legs,origin:{...p},target:{x:target.x,y:target.y}};
    if(mode==="flight") pass.ticket=undefined;
  }
  advance(clock:number,arrive:(id:string,place:string,p:Point)=>boolean) {
    let changed=false;
    for(const [id,pass] of this.players) {
      const t=pass.trip;
      if(!t || t.live && t.live.stage!=="Arrived") continue;
      if(!t.arrived&&clock>=t.start+(t.arriveAfter??t.duration)&&arrive(id,t.to,t.target)) {
        t.arrived=true;
        changed=true;
      }
      if(t.arrived&&clock>=t.start+t.duration) {
        delete pass.trip;changed=true;
      }
    }
    return changed;
  }
}
export const metroStops=[...[72,112,152,192].map(y=>({x:114,y})),...[192,152,112,72].map(y=>({x:172,y}))];
export function metroTimes(clock:number,origin:Point,target:Point) {
  const index=(p:Point)=>metroStops.findIndex(stop=>stop.x===p.x && stop.y===p.y);
  const base=metroOffset(index(origin)),first=base+5000;
  const departAt=first+Math.ceil((clock-first)/metroPeriod)*metroPeriod;
  const ride=(metroOffset(index(target))-base+metroPeriod)%metroPeriod;
  return {departAt,arrival:departAt+ride-5000};
}
