import {terminals} from "../../../src/world/city/archipelago.js";
import {METERS_PER_TILE} from "./projection.js";
import type {Point} from "../../../src/protocol.js";
import type {CityFrame,RiderView} from "../../../src/world/city/frame.js";
import type {StreetMode} from "../../../src/world/city/ridePlanner.js";
import {climateAt} from "../../../src/world/city/climate.js";
import {routeById,PLATFORM_MS,trains,trainAt} from "../../../src/world/city/transit.js";
import {properties,property,type ResidenceView} from "../../../src/world/city/properties.js";
import {DISTRICTS,districtIndex,districtStops,STATIONS,FAIR,ZOO,BEACH,COAST_START,TOWN_SQUARE_WIDTH,TOWN_SQUARE_HEIGHT as size,
  TOWN_SQUARE_CAFE_DOOR,TOWN_SQUARE_SPAWN,townSquareBlocked} from "../../../src/world/townSquareLayout.js";
import {mapArt,type Markers} from "./cityMap.js";

type Destination={name:string;point:Point};
const district=(p:Point)=>p.y>=COAST_START?"Pearl Beach":DISTRICTS[districtIndex(p)]??"Waterfront";
const distance=(p:Point,q:Point)=>Math.hypot(p.x-q.x,p.y-q.y);
const el=<T extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id) as T;
const label=(id:string,value:string)=>{
  const element=el(id);
  if(element.textContent!==value) element.textContent=value;
};
function land(p:Point) {
  for(let r=0;r<=8;r++) for(let x=p.x-r;x<=p.x+r;x++) for(let y=p.y-r;y<=p.y+r;y++) {
    if(x<0 || y<0 || x>=TOWN_SQUARE_WIDTH || y>=size || Math.abs(x-p.x)+Math.abs(y-p.y)>r) continue;
    if(!townSquareBlocked.has(x+","+y)) return {x,y};
  }
}
const fixed:Destination[]=[
  {name:"West Gardens",point:{x:14,y:43}},{name:"Canopy Zoo",point:ZOO},{name:"Orchard Fair",point:FAIR},
  {name:"Liwasan Park",point:TOWN_SQUARE_SPAWN},{name:"Kape",point:TOWN_SQUARE_CAFE_DOOR},
  {name:"Pearl Beach",point:BEACH},
  {name:"Island airport",point:terminals("town-square").air},
  {name:"Passenger pier",point:terminals("town-square").port},
  {name:"Market Street",point:{x:30,y:47}},{name:"Blossom Pier",point:{x:58,y:47}},
  {name:"Bus terminal",point:{x:36,y:22}},{name:"West General Hospital",point:{x:6,y:52}},
  {name:"East General Hospital",point:{x:67,y:52}},
  ...districtStops.map(point=>({name:point.name,point})),
  ...STATIONS.map(point=>({name:point.name+" Station",point}))
];
export function phoneApp(id:string,canvas:HTMLCanvasElement,request:(mode:StreetMode,p:Point)=>boolean,
  cancel:()=>void,rail:()=>void,vehicle:(id:string,frame:CityFrame)=>Point|undefined) {
  const app=el<HTMLDialogElement>("phone"),map=el<HTMLCanvasElement>("routeMap"),
    mini=el<HTMLCanvasElement>("miniMap"),search=el<HTMLInputElement>("placeSearch");
  const atlas=mapArt();
  let markers:Markers={me:TOWN_SQUARE_SPAWN},keys:ResidenceView={},mode:StreetMode="taxi";
  let expanded=false,pending=false,lastDraw=-1000,rider:RiderView|undefined;
  let selected:Destination|undefined,clock=0,wasOutside=true;
  const active=()=>!!rider || pending;
  function choose(destination:Destination) {
    selected=destination;
    label("selectedName",destination.name);
    el("places").hidden=search.hidden=true;
    el("confirmation").hidden=false;
    el("tripError").hidden=true;
    refresh();
    el("bookTrip").focus();
  }
  function results() {
    const list=el("places");
    const nearby=(["apartment","hotel"] as const).map(kind=>{
      const b=property(keys[kind]?.building)??properties.filter(p=>p.kind===kind).sort((a,b)=>
        distance(a.door,markers.me)-distance(b.door,markers.me))[0];
      return {name:(keys[kind]?"My ":"Nearest ")+kind,point:b.door};
    });
    const options=[...nearby,...fixed].filter(d=>d.name.toLowerCase().includes(search.value.toLowerCase().trim()));
    list.replaceChildren();
    for(const d of options) {
      const point=land(d.point);
      if(!point) continue;
      const b=document.createElement("button");
      b.textContent=d.name;b.onclick=()=>choose({name:d.name,point});
      list.append(b);
    }
    if(!list.children.length) list.textContent="No match. Try a district or pin a place on the map.";
    list.scrollTop=0;
  }
  function clear() {
    selected=undefined;
    el("places").hidden=search.hidden=false;
    el("confirmation").hidden=el("tripError").hidden=true;
    search.value="";results();refresh();
  }
  function refresh() {
    app.classList.toggle("expanded",expanded);
    app.classList.toggle("busy",active());
    el("pickupLegend").hidden=!rider?.pickup || !!rider.vehicle;
    const title=expanded?"City map":active()?"My trip":"City rides";
    label("appTitle",title);
    label("expandMap",expanded?"Local view":"City map");
    label("bookTrip",mode==="bus"?"Call a bus":"Book taxi");
    el("cab").setAttribute("aria-pressed",String(mode==="taxi"));
    el("bus").setAttribute("aria-pressed",String(mode==="bus"));
    el("booking").hidden=active();
    el("tracking").hidden=!active();
    el("stopTrip").hidden=pending || !!rider?.vehicle || rider?.exitAt!==undefined;
    const h=expanded?820:410;
    if(map.height!==h) map.height=h;
    lastDraw=-1000;
    draw();
  }
  function draw() {
    if(!app.open) return;
    label("phoneTime",climateAt(clock).time);
    const pin=markers.pin??selected?.point;
    atlas.paint(map,{...markers,pin},expanded?"city":"near");
    map.setAttribute("aria-label","You are in "+district(markers.me)+(pin?". Destination in "+district(pin):"")+
      (markers.driver?". Driver in "+district(markers.driver):""));
  }
  const close=()=>{app.close();canvas.focus({preventScroll:true});};
  function open(kind:StreetMode|"city"=mode) {
    if(!wasOutside) return;
    if(kind!=="city") mode=kind;
    expanded=true;
    if(!app.open) app.showModal();
    if(!active() && !selected) clear();
    else refresh();
    el("closePhone").focus();
  }
  el("openPhone").onclick=el("trackTrip").onclick=()=>open();
  el("mini").onclick=()=>open("city");
  el("closePhone").onclick=close;
  el("changePlace").onclick=()=>{clear();search.focus();};
  el("expandMap").onclick=()=>{expanded=!expanded;refresh();};
  el("cab").onclick=()=>{mode="taxi";refresh();};
  el("bus").onclick=()=>{mode="bus";refresh();};
  el("skyline").onclick=()=>{close();rail();};
  search.oninput=results;
  search.onkeydown=e=>{if(e.key==="Enter") el("places").querySelector("button")?.click();};
  map.onclick=e=>{
    if(active()) return;
    if(!expanded) {expanded=true;refresh();return;}
    const rect=map.getBoundingClientRect();
    const p=land({x:Math.floor((e.clientX-rect.left)*size/rect.width-(size-TOWN_SQUARE_WIDTH)/2),y:Math.floor((e.clientY-rect.top)*size/rect.height)});
    if(p) choose({point:p,name:district(p)+" · Pinned spot"});
  };
  el("bookTrip").onclick=()=>{
    if(!selected || active()) return;
    if(!request(mode,selected.point)) return fail("Could not call a driver. Check your connection or finish your current trip.");
    pending=true;
    label("driverName","Requesting "+(mode==="bus"?"bus":"taxi"));
    label("tripProgress","Finding the closest available driver…");
    el("tripError").hidden=true;
    expanded=false;refresh();
  };
  el("stopTrip").onclick=cancel;
  const fail=(message:string)=>{
    pending=false;
    label("tripError",message);el("tripError").hidden=false;
    refresh();
  };
  return {open,fail,transfer:(point:Point,name:string)=>{open("taxi");if(!active()) choose({point,name});},
    sync(data?:ResidenceView){keys=data??{};},
    update(p:Point,city:CityFrame|undefined,outside:boolean) {
      el("mini").hidden=!outside;
      wasOutside=outside;
      if(!outside) {
        if(app.open) close();
        rider=undefined;pending=false;selected=undefined;return;
      }
      if(!city) return;
      const next=city.riders.find(r=>!r.npc && r.id===id);
      const changed=!!next!==!!rider || next?.vehicle!==rider?.vehicle;
      if(next) pending=false;
      if(!next && rider) {
        selected=undefined;
        if(app.open) clear();
      }
      rider=next;clock=city.clock;
      if(!changed && performance.now()-lastDraw<150) return;
      lastDraw=performance.now();
      const own=city.drivers?.find(d=>d.id===id),auto=own && city.cars[own.index];
      const aboard=rider?.vehicle;
      const me=rider?.exitAt!==undefined ? routeById.get(rider.line)?.to??p : aboard ? aboard.startsWith("train")?trainAt(clock/1000,trains.indexOf(aboard)):vehicle(aboard,city)??p:
        auto && auto[2]!=="depot"?{x:auto[0],y:auto[1]}:p;
      const booking=rider?.pickup,index=booking?.driver;
      const pose=index===undefined?undefined:city.cars[index];
      const driver=pose?{x:pose[0],y:pose[1]}:undefined;
      markers={me,path:booking?.path,driver:aboard?undefined:driver,curb:aboard?undefined:booking?.from,pin:booking?.to};
      atlas.paint(mini,markers,"mini");
      if(rider) {
        const type=rider.mode==="taxi"?"Taxi":rider.mode==="bus"?"Bus":"Skyline rail";
        const call=city.calls.find(c=>c.id===booking?.call);
        const progress=aboard?"On board · "+district(me):call?.stage==="helping"?"At your curb · Boarding":
          driver && booking?district(driver)+" · "+Math.ceil(distance(driver,booking.from)*METERS_PER_TILE)+" m from pickup":
          rider.exitAt!==undefined?"Lift to the hall":
          rider.liftAt!==undefined && clock-rider.liftAt<PLATFORM_MS?"Lift to the platform":
          rider.mode==="train"?"On the platform":"Looking for a driver";
        const name=["Lina","Benji","Cora","Mateo","Sal","Maya","Jiro","Alma","Pia","Rico","Luis","Bea"];
        label("driverName",type+(index===undefined?"":" #"+(index+1)+" · "+name[index%name.length])+" · "+(selected?.name??(booking?district(booking.to):"Train trip")));
        label("tripProgress",progress);
      }
      if(changed) refresh();else draw();
    }
  };
}
