import { climateAt } from "../../../src/world/city/climate.js";
import type { Point } from "../../../src/protocol.js";
import { COAST_START, DISTRICTS, districtIndex, MARKET, TOWN_SQUARE_HEIGHT, TOWN_SQUARE_CAFE_DOOR } from "../../../src/world/townSquareLayout.js";
import { callStatus, conversation, landmarks, stallAt, type Visit } from "./visits.js";
import type { CallView as StreetCall, CityFrame } from "../../../src/world/city/frame.js";
import { PLATFORM_MS, LINES, departure, routeById, nearStop, type Mode, type Line } from "../../../src/world/city/transit.js";
import type { actors } from "./actors.js";
import type { createTown } from "./renderer.js";

type Crowd = ReturnType<typeof actors>;
type Town = ReturnType<typeof createTown>;

export function interactions(town:Town, people:Crowd, canvas:HTMLCanvasElement, walk:(p:Point)=>void,
  notify:(message:string)=>void, change:(avatar:string)=>void, memberId:string, selectRail:(line:Line)=>void, send:(intent:Record<string,unknown>)=>boolean,enterBuilding:(v:Visit)=>boolean,openPhone:(mode?:"bus"|"taxi")=>void) {
  const el = (key:string)=>document.getElementById(key)!;
  const panel = el("visit"), message = el("visitText"), choices = el("choices");
  let zoom = 1;
  let frame:CityFrame|undefined;
  let planned:Line|undefined;
  let requested=false;
  let riding:Line|undefined;
  let outside=true;
  let position:Point={x:38,y:38};
  const status=el("rideStatus"),info=el("rideInfo"),cancelRide=el("cancelRide");
  function travel(line:Line) {
    close();
    if (planned || requested || riding) return notify("You already have a trip.");
    walk({x:line.from.x,y:line.from.y});
    planned=line;
    if (line.mode==='train') selectRail(line);
  }

  const timetable=new Map<HTMLButtonElement,Line>();
  function departures(clock:number) {
    for (const [entry,line] of timetable) {
      const eta=departure(clock/1000,line.from,line.to);
      const text=line.from.name+" → "+line.to.name+(line.to.id==="orchard-end"?" · Zoo & fair":"")+" · "+(eta?eta+"s":"Boarding");
      if (entry.textContent!==text) entry.textContent=text;
    }
  }
  function lines(mode:Mode,station?:string) {
    if(mode!=="train") return openPhone(mode);
    const distance=(p:Point)=>Math.hypot(p.x-position.x,p.y-position.y);
    const nearest=LINES.filter(l=>l.mode==="train").reduce((a,b)=>distance(a.from)<=distance(b.from)?a:b);
    if (mode==="train" && !station) station=nearest.from.id;
    const options=LINES.filter(l=>l.mode===mode && (!station || l.from.id===station))
      .sort((a,b)=>distance(a.from)-distance(b.from));
    show("Skyline rail","Trains run 24 hours a day. Choose your station and destination. Load your Skycard at the counter and tap at the gate.");
    {
      const from=document.createElement("select");
      from.setAttribute("aria-label","Departure station");
      for(const stop of new Set(LINES.filter(l=>l.mode==="train").map(l=>l.from)))
        from.add(new Option("From "+stop.name,stop.id,false,stop.id===station));
      from.onchange=()=>lines("train",from.value);
      choices.append(from);
      options.sort((a,b)=>distance(a.to)-distance(b.to));
    }
    for (const line of options) {
      const entry=button(line.from.name+" → "+line.to.name,()=>travel(line));
      if (mode==="train") timetable.set(entry,line);
    }
    departures(frame?.clock??0);
  }
  function planner() { close(); openPhone(); }
  function hail(mode:"bus"|"taxi",target:Point) {
    if(requested || riding || planned) return false;
    cancel();
    requested=send({kind:"hail",mode,target});
    return requested;
  }
  cancelRide.onclick=()=>{
    if (planned) {
      planned=undefined;
      send({kind:"stop"});
      return;
    }
    send({kind:"cancelRide"});
  };
  function failed() {
    requested=false;
    planned=undefined;
  }
  function service(p:Point,moving:boolean,city:CityFrame|undefined) {
    if (city && timetable.size && city.clock!==frame?.clock) departures(city.clock);
    frame=city;
    position=p;
    const rider=city?.riders.find(r=>!r.npc && r.id===memberId);
    if (rider) {
      requested=false;
      planned=undefined;
      riding=rider.pickup?{id:rider.line,mode:rider.mode,from:{...rider.pickup.from,id:"pickup",name:"Pickup"},
        to:{...rider.pickup.to,id:"drop",name:DISTRICTS[districtIndex(rider.pickup.to)]}}:routeById.get(rider.line);
    } else if (city && riding) {
      if (!nearStop(p,riding.from)) notify("Arrived at "+riding.to.name+".");
      riding=undefined;
    }
    if (planned && !moving) {
      if (!nearStop(p,planned.from)) {
        planned=undefined;
        notify("The stop is occupied. Try another path or wait for it to clear.");
      } else {
        if (planned.mode==="train") send({kind:"enterRail",station:planned.from.id});
        else requested=send({kind:"ride",line:planned.id});
        planned=undefined;
      }
    }
    status.hidden=!(rider || requested || planned);
    cancelRide.hidden=!!rider?.vehicle || rider?.exitAt!==undefined || requested;
    el("trackTrip").hidden=!rider?.pickup;
    if (status.hidden) return;
    const job=rider?.pickup && city?.calls.find(c=>c.id===rider.pickup!.call);
    const description=planned ? "Walking to "+planned.from.name+" · "+planned.mode :
      !rider || !riding ? "Requesting pickup…" :
      rider.exitAt!==undefined ? "Lift to "+riding.to.name+" hall" :
      rider.liftAt!==undefined && city!.clock-rider.liftAt<PLATFORM_MS ? "Taking lift to platform" :
      rider.vehicle ? "Aboard "+rider.mode+" · "+riding.to.name+" · "+(city?.riders.filter(r=>r.vehicle===rider.vehicle).length??0)+" aboard" :
      rider.pickup ? (moving?"Meeting your "+rider.mode:job?.stage==="helping"?"Boarding "+rider.mode:"Waiting for "+rider.mode) :
      "Waiting for "+rider.mode+" · "+riding.to.name+(rider.wait?" · "+rider.wait+"s":"");
    if (info.textContent!==description) info.textContent=description;
  }
  let report:HTMLButtonElement|undefined;
  let watch:StreetCall|undefined;
  let driver:number|undefined;
  let lastCall = -1;
  let shore:Point|undefined;
  const sunshade=(v:Visit)=>v.sprite==="parasol" && v.tile.y>=COAST_START;
  let resting = false;
  let arrival:Visit|undefined;
  const visits = new Set<string>();
  function close() {
    if(shore) {shore=undefined;resting=false;}
    watch = arrival = report = driver = undefined;
    panel.hidden = true;
    timetable.clear();
    choices.replaceChildren();
  }
  function cancel() {
    planned=undefined;
    close();
    resting = false;
  }
  el("dismiss").onclick=()=>{close(); canvas.focus({preventScroll:true});};
  function button(name:string, act:()=>void) {
    const b = document.createElement("button");
    b.textContent=name;
    b.onclick=act;
    return choices.appendChild(b);
  }
  function show(title:string, body:string) {
    close();
    panel.hidden = false;
    el("visitTitle").textContent = title;
    message.textContent=body;
  }
  function resize(factor:number) {
    zoom=Math.max(.63,Math.min(2.7,zoom*factor));
    canvas.focus({preventScroll:true});
  }
  el("closer").onclick=()=>resize(1.25);
  el("wider").onclick=()=>resize(.8);

  function followDriver(selected?:string) {
    if(!frame) return;
    // Follow an existing trip. The camera never starts or changes a journey.
    const candidates=frame.cars.flatMap(([x,y,state,,,,,,ramp,speed],index)=>{
      const owner=people.commuter(index);
      if(!owner || state==="depot" || (selected ? owner.id!==selected : index===driver)) return [];
      const distance=Math.hypot(x-position.x,y-position.y);
      const score=distance+(ramp!=null?10:(speed??0)>.5?0:45);
      return [{...owner,index,score}];
    }).sort((a,b)=>a.score-b.score);
    const chosen=candidates[0];
    if(chosen) {
      show(chosen.model+" · Private car","Following the driver.");
      driver=chosen.index;
    } else show("Private cars","No other drivers are on the road. Check again shortly.");
    button("Next driver",()=>followDriver());
    button("Back to me",close);
  }

  function follow(c:StreetCall) {
    const street = c.road.split("-")[0];
    const title = street[0].toUpperCase()+street.slice(1)+" Avenue · "+c.kind;
    show(title,c.reason+" · "+callStatus(c));
    el("notice").hidden=true;
    watch=c;
    lastCall=people.calls.indexOf(c);
    button("Next call",nextCall);
    button("Watch a driver",()=>followDriver());

    report=button("Report now",()=>{
      send({kind:"reportIncident",callId:c.id});
    });
  }
  function nextCall() {
    if (people.calls.length) return follow(people.calls[(lastCall+1)%people.calls.length]);
    show("City calls","No open requests. Check back when someone needs a ride or help.");
    button("Watch a driver",()=>followDriver());
  }


  function examine(hit:NonNullable<ReturnType<Crowd["pick"]>>) {
    if (hit.call) {
      follow(hit.call);
      if (hit.call.kind==="bus" || hit.call.kind==="taxi") button("Plan a ride",planner);
      return;
    }
    if("model" in hit && hit.model) {
      show(hit.model,"A resident’s car. "+(hit.target?"Heading to "+hit.target+".":"Pulling into the garage."));
      button("Watch this driver",()=>followDriver(hit.id));
      return;
    }
    const vehicle = ["ambulance","taxi","bus","police"].includes(hit.role) && hit.id.includes("-avenue-") && !hit.id.endsWith("/staff");
    const name = hit.role[0].toUpperCase()+hit.role.slice(1).replace("-"," ");
    show(name,vehicle ? hit.state==="yield"?"Waiting for a clear lane.":
      hit.state==="service"?"On a break at the stand.":hit.role==="bus"?"Between stops on a route from the bus depot.":
      hit.role==="taxi"?"On duty from the taxi garage. Open your phone to call a cab.":"On the road. No active call." :
      conversation(hit.role,hit.state));
    if("target" in hit && hit.target) message.textContent+=" Heading to "+hit.target+".";
    if (hit.home) {
      const [x,y,unit]=hit.home;
      message.textContent+=" I live in "+(unit?"apartment "+unit:"a house")+" in "+DISTRICTS[districtIndex({x,y})]+".";

    }
    if (vehicle) {
      if (hit.role==="taxi" || hit.role==="bus") button("Plan a ride",()=>lines(hit.role as Mode));
      const call=people.calls.find(c=>c.kind===hit.role);
      if (call) button("Follow a "+hit.role+" call",()=>follow(call));
    } else {
      button("Wave",()=>{
        if (outside) send({kind:"greet",actorId:hit.id});
        else people.wave(hit.id);
        message.textContent=name+" waves back.";
      });
    }
  }

  function activate(v:Visit) {
    const {sprite,tile}=v;
    const [title,verb,detail]=landmarks[sprite];
    visits.add(sprite);
    if(sunshade(v)) {
      show("Pearl Beach","Take in the view from the shade.");
      shore={x:tile.x,y:Math.min(TOWN_SQUARE_HEIGHT-1,tile.y+5)};
      resting=true;
      button("Stand up",cancel);
      const carts=MARKET.filter(s=>s.y>=COAST_START && s.art==="juice");
      const drink=carts.sort((a,b)=>Math.abs(a.x-tile.x)-Math.abs(b.x-tile.x))[0];
      if(drink) button("Find a coconut cooler",()=>{cancel();walk(drink);});
      return;
    }
    const deliveries:Record<string,number> = {mart:6,bakery:4,florist:7,dessert:9,parasol:1};
    if (sprite in deliveries) return walk(MARKET[deliveries[sprite]]);
    close();
    town.celebrate(v);
    if (["office","hotel","tower","wheel"].includes(sprite)) zoom=.63;
    if (verb.startsWith("Watch the ")) { zoom=2;show(title,detail);button("Back to trail",()=>{zoom=1;close();});return; }
    if (sprite==="zooGate" || sprite==="fairGate") {
      show(title,detail);
      for (const s of (sprite==="zooGate"?["panda","giraffe","flamingo","penguin","elephant","zebra"]:["wheel","carousel","arcade","playground"])) {
        const target=town.targets.find(t=>t.sprite===s && t.tile.y>93 && t.tile.y<112 && t.tile.x<47);
        if(target) button(landmarks[s][0],()=>{close();visit(target);});
      }
      return;
    }
    if (sprite==="bench") resting=true;
    if (sprite==="lamp") return notify(town.light(v)?"Lamp lit.":"Lamp switched off.");
    if (sprite==="bridge") return walk({x:59,y:36});
    if (sprite==="boat") return walk({x:53,y:36});
    if (sprite==="clock") return notify(climateAt(frame?.clock??0).time);
    if (sprite==="mall" || sprite==="apartment") {
      show(title,detail);
      ["Coral scarf","Sky scarf","Mint hat","Plum cap"].forEach((name,i)=>button(name,()=>{
        change("avatar"+i);
        close();
      }));
      return;
    }
    if (sprite==="arcade" || sprite==="playground") {
      const star = Math.floor(Math.random()*3);
      show(title,detail);
      for (let i=0;i<3;i++) button("Door "+(i+1),()=>{
        show(title,star===i?"★ You found the star!":"The star was behind door "+(star+1)+".");
        button("Play again",()=>activate(v));
      });
      return;
    }
    if (["carousel","gate","stage","gazebo"].includes(sprite)) {
      if (!town.light(v)) return notify("Lights off.");
    }
    if (sprite==="cinema") {
      show(title,"Last boat home · 1 / 3");
      let i=0;
      button("Next frame",()=>{
        const scene=["A boat slips under Liwasan Bridge.","A blossom lands on deck.","A sparrow flies home with the petal."];
        message.textContent=scene[i];
        town.celebrate({sprite:["boat","pink","birds"][i],tile});
        if (++i===scene.length) choices.replaceChildren();
      });
      return;
    }
    notify(detail || verb);
  }
  function visit(v:Visit) {
    if(enterBuilding(v)) return;
    const {tile,sprite}=v;
    if (sprite==="station") {
      const line=LINES.find(l=>l.mode==="train" && l.from.x===tile.x && l.from.y===tile.y);
      if (line) travel(line);
      return;
    }
    if (sprite==="train") return lines("train");
    if (sprite==="taxiStand") return lines("taxi","park");
    if (sprite==="shelter") return lines("bus","terminal");
    const stall = stallAt(tile);
    if (stall) return walk(stall);
    if (sprite==="kape") return walk(TOWN_SQUARE_CAFE_DOOR);
    const info=landmarks[sprite];
    if (!info) return walk(tile);
    if (sprite==="boat") return activate(v);
    walk({x:Math.round(tile.x),y:Math.max(0,Math.min(TOWN_SQUARE_HEIGHT-1,Math.round(tile.y)))});
    arrival=v;
  }
  function nearby(p:Point) {
    const line=LINES.find(l=>nearStop(p,l.from));
    if (line) return line.mode==="train"?travel(line):planner();
    const distance=(v:Point)=>Math.hypot(v.x-p.x,v.y-p.y);
    const hit = people.hits.filter(h=>distance(h.pose)<1.5).sort((a,b)=>distance(a.pose)-distance(b.pose))[0];
    if (hit) return examine({id:hit.pose.id,home:hit.pose.home,role:hit.pose.sprite,call:hit.call,state:hit.pose.action,z:hit.root.zIndex});
    const target = town.targets.filter(t=>distance(t.tile)<3).sort((a,b)=>distance(a.tile)-distance(b.tile))[0];
    if (target) visit(target);
    else notify("Move closer to a person or landmark.");
  }

  function update(p:Point, walking:boolean, inTown:boolean, city?:CityFrame) {
    outside=inTown;
    if (!inTown) riding=undefined;
    service(p,walking,city);
    if (el("mapTools").hidden===outside) el("mapTools").hidden=!outside;
    if(shore) {
      if(walking || !inTown || riding) close();
      else return shore;
    }
    if(driver!==undefined && city) {
      const [x,y,state,,,,,destination,ramp]=city.cars[driver];
      const place=DISTRICTS[districtIndex({x,y})];
      const label=state==="depot"?"Parked":ramp!=null?"At the garage":state==="yield"?"Giving way":
        state==="service"?"Parking":destination==="Home"?"Going home":"Going to work";
      const caption=place+" · "+label;
      if(message.textContent!==caption) message.textContent=caption;
      return {x,y};
    }
    if (watch) {
      const id=watch.id;
      watch=city?.calls.find(c=>c.id===id) ?? {...watch,stage:"complete"};
      if (report) report.hidden=watch.stage!=="incident";
      const label=watch.reason+" · "+callStatus(watch);
      if (message.textContent!==label) message.textContent=label;
      return {x:watch.x,y:watch.y};
    }
    if (arrival && !walking && Math.hypot(p.x-arrival.tile.x,p.y-arrival.tile.y)<3.4) {
      const target=arrival;
      const [title,verb]=sunshade(target)?["Pearl Beach","Watch the waves"]:landmarks[target.sprite];
      show(title,visits.has(target.sprite)?"Welcome back.":visits.size+" places explored this visit");
      button(verb,()=>activate(target));
    }
  }
  function interact() {
    if (panel.hidden) return false;
    choices.querySelector("button")?.click();
    return true;
  }
  return {visit,nearby,examine,cancel,update,interact,failed,hail,nextCall,rail:()=>lines("train"),
    get booked(){return !!riding || requested;},
    get zoom(){return driver!==undefined?Math.max(zoom,1.75):watch?Math.max(zoom,1.45):zoom;},
    get resting(){return resting;}};
}
