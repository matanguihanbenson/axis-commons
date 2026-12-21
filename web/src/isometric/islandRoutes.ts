import {islands,outer,travelModes,terminals,extent,landmarks,avenues,boarding,privateCraft,metroStops,islandMap,type Mode,type Passport} from "../../../src/world/city/archipelago.js";
import {TOWN_SQUARE_WIDTH as width,TOWN_SQUARE_HEIGHT as height,townSquareBlocked,TOWN_SQUARE_ID as home} from "../../../src/world/townSquareLayout.js";
import type {Point} from "../../../src/protocol.js";
import {mapArt} from "./cityMap.js";
import {journeyView} from "./journeyView.js";

const titles:Record<Mode,string>={taxi:"Taxi",bus:"Bus",car:"My car · island valet",flight:"Airliner",jet:"Private jet",ferry:"Ferry",helicopter:"Helicopter",yacht:"Yacht",metro:"Metro"};
const dist=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.y-b.y);
export function islandRoutes(send:(msg:Record<string,unknown>)=>boolean,walk:(p:Point)=>void,
  location:()=>string,here:()=>Point,notice:(msg:string)=>void,transfer:(point:Point,name:string)=>void) {
  const button=document.querySelector<HTMLButtonElement>("#islands")!;
  const ui=document.createElement("dialog");
  ui.className="journey passages";
  ui.innerHTML=`<header><strong>Island links</strong><button aria-label="Close island map">Close</button></header>
    <div><select aria-label="Destination island" id="islandChoice"></select>
    <select aria-label="Service" id="islandService"></select></div>
    <p>Tap a destination or choose a landmark</p>
    <div class="lineMap"><canvas width="720" height="720" aria-label="Destination streets and island landmarks"></canvas></div>
    <select aria-label="Arrival point" id="arrival"></select>
    <button id="depart">Travel</button><button id="toGate" hidden>Local ride</button><div role="status"></div>`;
  document.body.append(ui);
  const close=()=>ui.close();
  ui.querySelector("header button")!.addEventListener("click",close);
  const map=ui.querySelector("canvas")!,ctx=map.getContext("2d")!;
  const select=(id:string)=>ui.querySelector<HTMLSelectElement>("#"+id)!;
  const destination=select("islandChoice"),service=select("islandService"),arrival=select("arrival");
  const depart=ui.querySelector<HTMLButtonElement>("#depart")!;
  const status=ui.querySelector<HTMLElement>('[role="status"]')!;
  const trip=journeyView();
  const mode=()=>service.value as Mode;
  let pass:Passport={owned:[]},target:Point={x:0,y:0},stops:Point[]=[];
  let oldMap:ReturnType<typeof mapArt>|undefined;
  const waiting=new Set<string>();
  for(const i of islands) destination.add(new Option(i.name,i.id));
  for(const type of travelModes) service.add(new Option(titles[type],type));
  function pick(p:Point) {
    const to=destination.value;
    if(mode()==="metro") return metroStops.reduce((a,b)=>dist(p,a)<dist(p,b)?a:b);
    const map=outer(to)?islandMap(to):undefined;
    for(let r=0;r<=12;r++) for(let dx=-r;dx<=r;dx++) for(let dy=-r;dy<=r;dy++) {
      if(Math.abs(dx)+Math.abs(dy)!==r) continue;
      const x=p.x+dx,y=p.y+dy,k=x+","+y;
      if(map?map.walkable.has(k):x>=0 && y>=0 && x<width && y<height && !townSquareBlocked.has(k)) return {x,y};
    }
    return terminals(to).center;
  }
  function draw() {
    const to=destination.value;
    if(to===home) {
      oldMap??=mapArt();
      oldMap.paint(map,{me:location()===home?here():terminals(home).center,pin:target},"city");
    } else {
      const rect=(x:number,y:number,w:number,h:number,c:string)=>{
        ctx.fillStyle=c;ctx.fillRect(x*3,y*3,w*3,h*3);
      };
      rect(0,0,240,240,"#30859c");rect(1,1,238,238,"#ffe2a7");rect(4,4,232,232,"#92bb7a");
      rect(83,83,74,74,"#f3d4a5");
      for(const a of [10,...avenues,230]) {
        rect(a-4,6,8,228,"#526274");rect(6,a-4,228,8,"#526274");
        rect(a,6,.6,228,"#f9cf7b");rect(6,a,228,.6,"#f9cf7b");
      }
      for(const b of landmarks) rect(b.x-2,b.y-2,4,4,"#944f44");
      for(const x of [113,171]) rect(x,59,1.7,145,"#116261");
      for(const y of [59,204]) rect(113,y,59,1.7,"#116261");
      for(const p of metroStops) rect(p.x-2,p.y-2,4,4,"#ffcb53");
      rect(72,1,60,5,"#4c5d70");
      for(const [name,x,y] of [["Business",131,103],["Market",91,97],["Airport",101,10],
        ["Sunwheel",94,154],["Pier",112,233],["Metro",116,71],["Open lots",34,28]] as const) {
        ctx.font="bold 25px system-ui";ctx.fillStyle="#172e40";ctx.textAlign="center";
        ctx.lineWidth=5;ctx.strokeStyle="#fff2d3";ctx.strokeText(name,x*3,y*3);ctx.fillText(name,x*3,y*3);
      }
      if(to===location()) rect(here().x-2,here().y-2,5,5,"#146cdd");
      ctx.fillStyle="#d9454a";ctx.beginPath();ctx.arc(target.x*3,target.y*3,12,0,Math.PI*2);
      ctx.fill();ctx.lineWidth=4;ctx.strokeStyle="white";ctx.stroke();
    }
    const m=mode(),gate=m==="metro"?metroStops.reduce((a,b)=>dist(a,here())<dist(b,here())?a:b):boarding(location(),m);
    const far=gate && dist(here(),gate)>3;
    const atGate=m==="metro"?metroStops.some(p=>dist(here(),p)<=3):!far;
    const ticket=m==="flight" && pass.ticket!==to;
    const register=privateCraft(m) && !pass.owned.includes(m);
    const gateName=m==="metro"?"metro":m==="ferry" || m==="yacht"?"pier":"airport";
    depart.textContent=!atGate?"Walk to "+gateName:ticket?"Collect free ticket":register?"Register "+titles[m]:"Board "+titles[m];
    status.textContent=!atGate?"Board at the "+gateName+". You can take a local ride there first.":
      ticket?"Visit the counter before boarding.":register?"Private ownership lasts for this local host session.":
      "Arrival · "+target.x+", "+target.y;
    const ride=ui.querySelector<HTMLButtonElement>("#toGate")!;
    ride.hidden=atGate;
    ride.textContent="Ride to "+gateName;
    ride.onclick=()=>{
      if(!gate) return;
      if(location()===home) {close();transfer(gate,gateName==="pier"?"Passenger pier":"Island airport");}
      else if(send({kind:"voyage",mode:"bus",target:gate,to:location()})) close();
    };
    depart.onclick=()=>{
      if(!atGate && gate) {close();walk(gate);return;}
      if(ticket || register) {
        send(ticket?{kind:"ticket",to}:{kind:"registerCraft",mode:m});
        return;
      }
      if(send({kind:"voyage",mode:m,to,target})) {close();notice("Boarding "+titles[m]);}
    };
  }
  function refresh() {
    const m=mode(),from=location();
    const local=outer(from) && (m==="bus" || m==="taxi" || m==="car");
    for(const o of destination.options) o.disabled=m==="metro"?o.value!==from:!local && o.value===from;
    if(destination.selectedOptions[0]?.disabled) destination.value=Array.from(destination.options).find(o=>!o.disabled)!.value;
    const to=destination.value,ports=terminals(to);
    arrival.replaceChildren();stops=[];
    const add=(label:string,p:Point)=>{arrival.add(new Option(label,String(stops.length)));stops.push(p);};
    if(m==="metro") metroStops.forEach((p,i)=>add(["North gate","Central","Park","South gate","East Quay","East Park","Exchange","Northeast"][i],p));
    else if(boarding(to,m)) add(m==="ferry" || m==="yacht"?"Passenger pier":"Airport",boarding(to,m)!);
    else {
      add("City center",ports.center);add("Airport",ports.air);add("Passenger pier",ports.port);add("Central station",ports.rail);
      if(outer(to)) for(const b of landmarks) add(b.name,{x:b.x,y:b.y+3});
    }
    arrival.disabled=stops.length===1;
    if(m==="metro") {
      const index=stops.findIndex(stop=>dist(stop,here())<=3);
      if(index>=0) arrival.options[index].disabled=true;
      arrival.selectedIndex=index===0?1:0;
    }
    target=pick(stops[arrival.selectedIndex]);draw();
  }
  service.onchange=destination.onchange=refresh;
  arrival.onchange=()=>{target=pick(stops[arrival.selectedIndex]);draw();};
  map.onclick=e=>{
    if(stops.length===1) return;
    const r=map.getBoundingClientRect(),old=destination.value===home,size=old?height:extent;
    target=pick({x:Math.floor((e.clientX-r.left)*size/r.width-(old?(height-width)/2:0)),y:Math.floor((e.clientY-r.top)*size/r.height)});
    arrival.selectedIndex=mode()==="metro"?stops.indexOf(target):-1;
    draw();
  };
  const open=(m:Mode="bus",to?:string)=>{
    if(pass.trip&&!pass.trip.arrived) return;
    for(const o of service.options) o.disabled=o.value==="metro" && !outer(location());
    service.value=m;destination.value=to??(outer(location())?location():islands[1].id);
    refresh();ui.showModal();
  };
  button.onclick=()=>open();
  document.getElementById("otherIsland")!.onclick=()=>{
    (document.getElementById("phone") as HTMLDialogElement).close();
    open(document.getElementById("bus")!.getAttribute("aria-pressed")==="true"?"bus":"taxi");
  };
  return {open,waiting,
    sync(state:Passport|undefined,travelling:string[]=[]) {
      pass=state??{owned:[]};
      waiting.clear();for(const id of travelling) waiting.add(id);
      const hidden=(!!pass.trip&&!pass.trip.arrived) || (location()!==home && !outer(location()));
      if(button.hidden!==hidden) button.hidden=hidden;
      if(ui.open) {
        if(button.hidden) close();else draw();
      }
    },
    render(clock:number,live?:import("../../../src/world/city/voyage.js").View) {
      return trip(pass.trip?.live && live?{...pass.trip,live}:pass.trip,clock);
    }
  };
}
