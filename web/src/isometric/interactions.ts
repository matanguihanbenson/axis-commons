import type { Point } from "../../../src/protocol.js";
import { MARKET, TOWN_SQUARE_CAFE_DOOR } from "../../../src/world/townSquareLayout.js";
import { callStatus, conversation, landmarks, stallAt, type Visit } from "./visits.js";
import { requestHelp, type StreetCall } from "./serviceJobs.js";
import type { actors } from "./actors.js";
import type { createTown } from "./renderer.js";

type Crowd = ReturnType<typeof actors>;
type Town = ReturnType<typeof createTown>;

export function interactions(town:Town, people:Crowd, canvas:HTMLCanvasElement, walk:(p:Point)=>void,
  notify:(message:string)=>void, change:(avatar:string)=>void) {
  const el = (key:string)=>document.getElementById(key)!;
  const panel = el("visit"), message = el("visitText"), choices = el("choices");
  let zoom = 1;
  let report:HTMLButtonElement|undefined;
  let watch:StreetCall|undefined;
  let lastCall = -1;
  let resting = false;
  let arrival:Visit|undefined;
  const visits = new Set<string>();
  function close() {
    watch = arrival = report = undefined;
    panel.hidden = true;
    choices.replaceChildren();
  }
  function cancel() {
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

  function follow(c:StreetCall) {
    const street = c.road.split("-")[0];
    const title = street[0].toUpperCase()+street.slice(1)+" Avenue · "+c.kind;
    show(title,callStatus(c));
    el("notice").hidden=true;
    watch=c;
    lastCall=people.calls.indexOf(c);
    button("Next call",nextCall);
    button("Walk there",()=>{
      const arrived=c.stage==="unloading"||c.stage==="arrived"||c.stage==="away";
      walk({x:arrived?c.destination:c.at,y:c.curb===23?(arrived?25:22):c.curb});
    });
    report=button("Report now",()=>{
      if (!requestHelp(c)) notify(c.stage==="walking" ? "No request yet." : "This call is already logged.");
    });
  }
  function nextCall() {
    for (let i=1;i<=people.calls.length;i++) {
      const c = people.calls[(lastCall+i)%people.calls.length];
      if (c.stage!=="away") return follow(c);
    }
    show("City calls","All trips are complete. Check back in a moment.");
  }
  el("events").onclick=nextCall;

  function examine(hit:NonNullable<ReturnType<Crowd["pick"]>>) {
    if (hit.call) return follow(hit.call);
    const vehicle = ["ambulance","taxi","bus","police"].includes(hit.role) && hit.id.includes("-avenue-");
    const name = hit.role[0].toUpperCase()+hit.role.slice(1).replace("-"," ");
    show(name,vehicle ? hit.state==="yield"?"Waiting for a clear lane.":"On the road. No active call." :
      conversation(hit.role,hit.state));
    if (vehicle) {
      const call = people.calls.find(c=>c.kind===hit.role && c.stage!=="away");
      if (call) button("Follow a "+hit.role+" call",()=>follow(call));
    } else {
      button("Wave",()=>{
        people.wave(hit.id);
        message.textContent=name+" waves back.";
      });
    }
  }

  function activate(v:Visit) {
    const {sprite,tile}=v;
    const [title,verb,detail]=landmarks[sprite];
    visits.add(sprite);
    const deliveries:Record<string,number> = {mart:6,bakery:4,florist:7,dessert:9,parasol:1};
    if (sprite in deliveries) return walk(MARKET[deliveries[sprite]]);
    close();
    town.celebrate(v);
    if (["office","hotel","tower","wheel"].includes(sprite)) zoom=.63;
    if (sprite==="bench") resting=true;
    if (sprite==="lamp") return notify(town.light(v)?"Lamp lit.":"Lamp switched off.");
    if (sprite==="bridge") return walk({x:59,y:36});
    if (sprite==="boat") return walk({x:53,y:36});
    if (sprite==="train") return walk({x:19,y:33});
    if (sprite==="station") return notify(town.timetable());
    if (sprite==="shelter") return follow(people.calls.find(c=>c.kind==="bus"&&c.curb===23)!);
    if (sprite==="clock") return notify(new Date().toLocaleTimeString([], {hour:"numeric",minute:"2-digit"}));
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
    const {tile,sprite}=v;
    const stall = stallAt(tile);
    if (stall) return walk(stall);
    if (sprite==="kape") return walk(TOWN_SQUARE_CAFE_DOOR);
    const info=landmarks[sprite];
    if (!info) return walk(tile);
    if (sprite==="boat" || sprite==="train") return activate(v);
    walk({x:Math.round(tile.x),y:Math.max(0,Math.min(71,Math.round(tile.y)))});
    arrival=v;
  }
  function nearby(p:Point) {
    const distance=(v:Point)=>Math.hypot(v.x-p.x,v.y-p.y);
    const hit = people.hits.filter(h=>distance(h.pose)<1.5).sort((a,b)=>distance(a.pose)-distance(b.pose))[0];
    if (hit) return examine({id:hit.pose.id,role:hit.pose.sprite,call:hit.call,state:hit.pose.action,z:hit.root.zIndex});
    const target = town.targets.filter(t=>distance(t.tile)<3).sort((a,b)=>distance(a.tile)-distance(b.tile))[0];
    if (target) visit(target);
    else notify("Move closer to a person or landmark.");
  }

  function update(p:Point, walking:boolean, outside:boolean) {
    if (el("mapTools").hidden===outside) el("mapTools").hidden=!outside;
    if (watch) {
      if (report) report.hidden=watch.stage!=="incident";
      const status=callStatus(watch);
      if (message.textContent!==status) message.textContent=status;
      if (watch.passenger) return {x:watch.passenger.x,y:watch.passenger.y};
      if ((watch.stage==="arrived" || watch.stage==="away") && watch.kind!=="police") {
        return {x:watch.destination,y:watch.curb===23?25:watch.curb};
      }
      const car = watch.car;
      return car && Math.abs(car.x-watch.at)<8 ? {x:(car.x+watch.at)/2,y:car.y} : {x:watch.at,y:watch.curb};
    }
    if (arrival && !walking && Math.hypot(p.x-arrival.tile.x,p.y-arrival.tile.y)<3.4) {
      const target=arrival;
      const [title,verb]=landmarks[target.sprite];
      show(title,visits.has(target.sprite)?"Welcome back.":visits.size+" places explored this visit");
      button(verb,()=>activate(target));
    }
  }
  function interact() {
    if (panel.hidden) return false;
    choices.querySelector("button")?.click();
    return true;
  }
  return {visit,nearby,examine,cancel,update,interact,
    get zoom(){return watch?Math.max(zoom,1.45):zoom;},
    get resting(){return resting;}};
}
