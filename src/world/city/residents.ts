import { clearCrossing } from "./trafficRoutes.js";
import type { Point } from "../../protocol.js";
import { createTownSquareMap, findPath, isWalkable, manhattan } from "../map.js";
import { COAST_START, DISTRICTS, districtIndex, districtStops, BOULEVARDS, MARKET, STATIONS, ZOO, FAIR, HABITATS, TOWN_SQUARE_BUILDING_FOOTPRINTS, TOWN_SQUARE_CAFE_DOOR } from "../townSquareLayout.js";
import { TRAFFIC_ROADS } from "./cityLayout.js";
import type { ActorPose } from "./frame.js";
import { LINES, type Line } from "./transit.js";

interface Place extends Point { activity:string }
export interface Citizen extends Point {
  id:string;
  sprite:string;
  home:Place;
  unit:number;
  parkRegular?:boolean;
  beachRegular?:boolean;
  work:Place;
  goal:Place;
  path:Point[];
  direction:Point;
  speed:number;
  breakTime:number;
  activity:string;
  cashBag:boolean;
  fatigue:number;
  profession:"courier"|"pickpocket"|"local";
  caution:number;
  nextRide?:Line;
  busy:boolean;
}

const map=createTownSquareMap();
const door=new Set([TOWN_SQUARE_CAFE_DOOR.x+","+TOWN_SQUARE_CAFE_DOOR.y]);
const doors:Place[]=TOWN_SQUARE_BUILDING_FOOTPRINTS.flatMap(b=>{
  const point={x:b.x+1,y:b.y+b.depth};
  if (!isWalkable(map,point) || door.has(point.x+","+point.y)) return [];
  return [{...point,activity:["mart","bakery","florist","books","mall"].includes(b.sprite)?"shopping":
    ["office","clinic","hospital","post"].includes(b.sprite)?"at work":"visiting "+b.sprite}];
});
const neighborhoods=DISTRICTS.map((_,i)=>doors.filter(d=>districtIndex(d)===i));
const shops=neighborhoods[0];
const stalls=MARKET.filter(s=>s.y<COAST_START).map(s=>({x:s.x+1,y:s.y,activity:"shopping"})).filter(p=>isWalkable(map,p));
const attractions:Place[]=[ZOO,FAIR,...HABITATS.map(h=>({x:h.x+2,y:h.y})),{x:33,y:99},{x:39,y:99},{x:35,y:104}]
  .map(p=>({...p,activity:"sightseeing"}));
const plazas:Place[]=[...stalls,{x:38,y:39,activity:"resting"},{x:39,y:35,activity:"resting"},
  {x:36,y:22,activity:"commuting"},{x:59,y:36,activity:"resting"}];
const homes=shops.filter(s=>s.activity==="visiting apartment");
const offices=shops.filter(s=>s.activity==="at work");
const spots=[...shops,...plazas,...STATIONS.slice(0,3).map(p=>({...p,activity:"commuting"}))];
const sidewalks=TRAFFIC_ROADS.filter(r=>r.centerY<72).flatMap(r=>[r.centerY-2,r.centerY+2]);
const access=sidewalks.flatMap(y=>Array.from({length:64},(_,i)=>({x:i+4,y,activity:"walking"}))
  .filter(p=>isWalkable(map,p) && BOULEVARDS.every(x=>Math.abs(x-p.x)>2)));

// Carrying bags or tired after a long walk, a resident can hail a cab along
// their actual route. Board on the side that travels toward their destination.
const curbs=TRAFFIC_ROADS.flatMap(road=>[-1,1].map(side=>{
  const y=road.centerY+side*2;
  const stops=access.filter(p=>p.y===y && clearCrossing(road,p.x,"taxi") &&
    BOULEVARDS.every(x=>Math.abs(x-p.x)>=4)).map(({x})=>({
      id:"curb-"+x+"-"+y,x,y,name:road.id.split("-")[0]+" block "+Math.ceil(x/8)
    }));
  return {side,stops};
}));

export function planRide(start:Point,end:Point,burdened:boolean) {
  const direct=manhattan(start,end);
  if (direct<12) return;
  let best=direct-4;
  let choice:Line|undefined;
  for (const line of LINES) {
    const score=manhattan(start,line.from)+manhattan(line.to,end)+
      (line.mode==="train"?2:line.mode==="taxi"?(burdened?0:6):3);
    if (score<best) { best=score; choice=line; }
  }
  if (burdened && Math.abs(start.x-end.x)>=14) {
    for (const {side,stops} of curbs) {
      if (!stops.length || side!==Math.sign(end.x-start.x)) continue;
      const closest=(at:Point)=>stops.reduce((a,b)=>manhattan(a,at)<=manhattan(b,at)?a:b);
      const from=closest(start),to=closest(end);
      const score=manhattan(start,from)+manhattan(to,end)+4;
      if ((to.x-from.x)*side<12 || score>=best) continue;
      best=score;
      choice={mode:"taxi",id:"taxi/"+from.id+"/"+to.id,from,to};
    }
  }
  return choice;
}

export function route(c:Citizen,target:Point) {
  const start={x:Math.round(c.x),y:Math.round(c.y)};
  c.path=findPath(map,start,target,door) ?? [];
}

function beachSpot(district:number,random:()=>number):Place {
  const x=district%5*72+2+Math.floor(random()*68);
  return {x,y:COAST_START+(random()<.23?1:11+Math.floor(random()*4)),activity:"sightseeing"};
}

export function population(random:()=>number, count=68) {
  const pick=<T>(a:T[])=>a[Math.floor(random()*a.length)];
  const list:Citizen[]=[];
  for (let i=0;i<count;i++) {
    const d=i<84 ? 0 : i<108 ? districtIndex(ZOO) : 1+(i-108)%(DISTRICTS.length-1);
    const block=neighborhoods[d];
    const units=d?block.filter(s=>s.activity==="visiting apartment"):homes;
    const home={...pick(units),activity:"home"};
    const work=d?{...pick(block),activity:"at work"}:pick(offices);
    const profession=d?"local":i%9===0?"courier":i%23===0?"pickpocket":"local";
    const beachRegular=d>=20 && Math.floor((i-108)/24)%4!==3;
    const origin=beachRegular?beachSpot(d,random):d===districtIndex(ZOO)?pick(attractions):d?pick([...block,...block.filter(p=>Math.abs(p.y-districtStops[d-1].y)<12)]):i%3===0 ? pick(access) : pick(spots);
    const c:Citizen={x:origin.x,y:origin.y,id:"neighbor/"+i,sprite:i%7?"citizen":"elder",home,work,unit:i+101,
      beachRegular,parkRegular:i>=84 && i<108,goal:origin,activity:origin.activity,path:[],direction:{x:1,y:0},profession,
      speed:profession==="courier"?2.45:.92+random()*.63,breakTime:random()*3,
      cashBag:origin.activity==="shopping",fatigue:random()*40,caution:0,busy:false};
    list.push(c);
  }
  return list;
}

function chooseGoal(c:Citizen,random:()=>number) {
  const choose=<T>(a:T[])=>a[Math.floor(random()*a.length)];
  const district=districtIndex(c.home);
  if (c.beachRegular && c.activity==="sightseeing" && c.fatigue<76) {
    const destination=beachSpot(district,random);
    if(random()<.24) {
      const stand=MARKET.find(s=>s.y>=COAST_START && Math.abs(s.x-c.x)<18);
      if(stand) return {x:stand.x+1,y:stand.y,activity:"shopping"};
    }
    return destination;
  }
  if (c.parkRegular && c.fatigue<86) return choose(attractions);
  if (c.profession==="local" && c.activity==="home" && random()<.22) {
    const dest=choose(STATIONS.filter(s=>districtIndex(s)!==district && Math.abs(s.x-c.x)+Math.abs(s.y-c.y)<155));
    return {...dest,activity:"sightseeing"};
  }
  if (district) {
    if(district===districtIndex(ZOO) && !c.cashBag && c.fatigue<50 && random()<.72) return choose(attractions);
    if (c.activity==="home") return c.work;
    if (c.cashBag || c.fatigue>52 || random()<.38) return c.home;
    if(district>=20 && random()<.38) return beachSpot(district,random);
    if (random()<.3) return {...districtStops[district-1],activity:"resting"};
    return choose(neighborhoods[district]);
  }
  if (c.profession==="courier") {
    if (c.fatigue>100) return c.home;
    // Deliver along the current block until the next parcel takes the rider elsewhere.
    const row=access.filter(p=>p.y===c.y && Math.abs(c.x-p.x)>10);
    return row.length && random()<.78?choose(row):choose(access);
  }
  if (c.profession==="pickpocket") return c.fatigue>90?c.home:random()<.55?choose(stalls):choose(access);
  if (c.cashBag) return c.home;
  if (c.fatigue>52) return choose(plazas);
  if (c.activity==="home") return c.work;
  if (c.activity==="at work") return choose(stalls);
  return choose(spots);
}

export function resume(c:Citizen,point:Point,healing=false) {
  c.busy=false;
  c.x=point.x;
  c.y=point.y;
  c.nextRide=undefined;
  c.breakTime=healing?15:1;
  c.caution=25;
  if (healing) c.goal={...point,activity:"resting"};
  route(c,c.goal);
}

export function walkCitizen(c:Citizen,dt:number,random:()=>number,book:(line:Line)=>boolean) {
  if (c.busy) return;
  c.caution=Math.max(0,c.caution-dt);
  if (c.breakTime>0) {c.breakTime-=dt;return;}
  if (!c.path.length) {
    if (c.nextRide) {
      const line=c.nextRide;
      c.nextRide=undefined;
      if (manhattan(c,line.from)===0 && book(line)) { c.busy=true;return; }
      route(c,c.goal);
      return;
    }
    if (c.activity==="en route" || c.activity==="escaping") {
      c.activity=c.goal.activity;
      if (c.activity==="shopping") c.cashBag=true;
      if (c.activity==="home" || c.activity==="resting") {c.fatigue=0;c.cashBag=false;}
      c.breakTime=c.activity==='home'?14+random()*15:1.5+random()*6;
      return;
    }
    c.goal=chooseGoal(c,random);
    c.nextRide=c.profession==="local" && (districtIndex(c.goal)!==districtIndex(c) || !districtIndex(c.home))?planRide(c,c.goal,c.cashBag || c.fatigue>30):undefined;
    c.activity="en route";
    route(c,c.nextRide?.from??c.goal);
    return;
  }
  const end=c.path[0],dx=end.x-c.x,dy=end.y-c.y,d=Math.hypot(dx,dy);
  c.direction={x:Math.sign(dx),y:Math.sign(dy)};
  const step=dt*(c.activity==="escaping"?2.7:c.speed);
  c.fatigue+=Math.min(step,d);
  if (d<=step) {c.x=end.x;c.y=end.y;c.path.shift();}
  else {c.x+=dx*step/d;c.y+=dy*step/d;}
}

export function pose(c:Citizen,clock:number):ActorPose {
  const {x,y}=c.direction;
  return {id:c.id,sprite:c.sprite,home:[c.home.x,c.home.y,c.unit],x:c.x,y:c.y,phase:clock*c.speed,
    facing:x-y,dy:x+y,action:c.busy?"wait":c.activity==="escaping"?"escape":
      c.path.length && c.breakTime<=0 ? c.profession==="courier"?"cycle":"walk":c.activity==="resting"?"rest":"idle"};
}

export function encounter(person:Citizen,other:Citizen) {
  if (person===other || person.busy || other.busy || person.caution>0 || other.caution>0 ||
      person.profession!=="local" || other.profession==="local" || Math.hypot(person.x-other.x,person.y-other.y)>.46) return;
  const crash=other.profession==="courier";
  if (crash && (!other.path.length || other.breakTime>0 || !person.path.length || person.breakTime>0 ||
      person.direction.x*other.direction.x+person.direction.y*other.direction.y>=0)) return;
  if (!crash && (!person.cashBag || other.activity==="escaping")) return;
  const at=Math.round(person.x),curb=Math.round(person.y);
  const road=TRAFFIC_ROADS.find(r=>Math.abs(r.centerY-curb)===2);
  if (!road || BOULEVARDS.some(x=>Math.abs(x-at)<4) || road.crossings.includes(at) || !isWalkable(map,{x:at,y:curb})) return;
  const side=curb>road.centerY?1 as const:-1 as const;
  const kind=crash?"ambulance" as const:"police" as const;
  // A through ambulance needs space to enter from a hospital or a boulevard
  // before braking, then leave the scene for the receiving ward.
  if(crash && (at<13 || at>58 || ![45,55].includes(road.centerY) && (at<33 || at>39))) return;
  const destination=crash?(side===1?64:7):at;
  return {kind,at,curb,road:road.id,side,destination,
    reason:crash?"Bicycle collision on a delivery":"Shopping bag taken on the way home"};
}

export function react(victim:Citizen,other:Citizen) {
  victim.busy=true;
  other.caution=other.profession==='courier'?75:140;
  if (other.profession==="courier") {
    other.breakTime=5;
  } else {
    victim.cashBag=false;
    other.activity="escaping";
    other.goal=other.home;
    route(other,other.home);
  }
}

// Follow a shopper who is actually carrying a purchase to a nearby sidewalk.
// The shopper may take another route or board before they meet.
export function pursue(c:Citizen,neighbors:Citizen[]) {
  if (c.busy || c.profession!=="pickpocket" || c.caution || c.breakTime>0 || c.activity==="escaping") return;
  const near=neighbors.filter(v=>v.cashBag && !v.busy && v.profession==="local" &&
    v.path.length && !v.caution && manhattan(c,v)<18).sort((a,b)=>manhattan(c,a)-manhattan(c,b));
  for (const shopper of near) {
    const target=shopper.path.slice(0,12).find(p=>sidewalks.includes(p.y) &&
      !TRAFFIC_ROADS.some(r=>r.crossings.includes(p.x)) && BOULEVARDS.every(x=>Math.abs(x-p.x)>=4));
    if (!target) continue;
    if (c.goal.x===target.x && c.goal.y===target.y) break;
    c.goal={...target,activity:"loitering"};
    c.speed=1.86;
    c.activity="en route";
    route(c,c.goal);
    break;
  }
}
