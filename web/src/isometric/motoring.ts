import type {Point} from "../../../src/protocol.js";
import {bays,beside,connections,deckAt,garageName,lift,near,publicGarages,
  type GarageView,type MotorIntent,type CarCommand} from "../../../src/world/city/decks.js";
import {models,type Garage} from "../../../src/world/city/parking.js";
import {deckArt} from "./deckArt.js";
import {motorArt} from "./motorArt.js";
import {garagePoint} from "./garages.js";

const distance=(a:Point,b:Point)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y);
const garage=(id?:string)=>publicGarages.find(g=>g.id===id);
const nearest=(p:Point)=>[...publicGarages].sort((a,b)=>distance(a,p)-distance(b,p));
const keys:Record<string,CarCommand>={
  w:"faster",arrowup:"faster",s:"slower",arrowdown:"slower"," ":"brake",
  a:"left",arrowleft:"left",d:"right",arrowright:"right"
};
export function motoring(member:string,canvas:HTMLCanvasElement,walk:(p:Point)=>void,
    send:(i:MotorIntent)=>boolean,here:()=>Point,close:()=>void,toast:(message:string)=>void,elevator:()=>void) {
  const deck=deckArt(member);
  const panel=document.getElementById("motoring")!;
  const menu=document.getElementById("myCar")!;
  let current:Garage|undefined,view:GarageView={vehicles:[]},delta=0;
  let pending:{at:Point;action:()=>void}|undefined;
  let previous="",opened=false;
  const seated=()=>!!view.car && view.car.phase!=="parked";
  function command(command:CarCommand,target?:string,value?:number) {
    pending=undefined;
    canvas.focus({preventScroll:true});
    send({kind:"motor",command,target,value});
  }
  function approach(at:Point,action:()=>void) {
    pending=undefined;
    if(near(here(),at)) return action();
    walk(at);
    pending={at,action};
  }
  function enter(g:Garage) {
    close();opened=false;panel.hidden=true;
    const p=here();
    approach(distance(p,g.door)<distance(p,g)?g.door:g,()=>command("enter",g.id));
  }
  const heading=(text:string)=>{
    const el=document.createElement("strong");el.textContent=text;panel.append(el);
  };
  const button=(text:string,run:()=>void,id?:string)=>{
    const el=document.createElement("button");el.textContent=text;el.onclick=run;
    if(id) el.id=id;
    panel.append(el);return el;
  };
  function select(title:string,options:string[]) {
    const el=document.createElement("select");el.setAttribute("aria-label",title);
    options.forEach((label,i)=>el.add(new Option(label,String(i))));panel.append(el);return el;
  }
  function show() {
    const car=view.car,own=garage(car?.garage);
    panel.replaceChildren();
    panel.hidden=!current && !opened && !seated();
    if(panel.hidden) return;
    const title=car?models[car.model%8]+" · Bay 0"+(car.bay+1):"Choose your first car";
    if(!current && !seated()) {
      heading(own?title+" · "+garageName(own):"Underground parking · Your first car is free");
      const options=nearest(here());
      if(own) button("Find my car",()=>enter(own),"findCar");
      const list=select("Parking entrance",options.map(garageName));
      button("Enter B1",()=>enter(options[list.selectedIndex]),"enterParking");
      button("Close",()=>{opened=false;show();canvas.focus();});
    } else if(!car || current && current!==own) {
      heading("B1 · "+garageName(current!));
      if(!car) {
        const preview=document.createElement("span");preview.id="preview";panel.append(preview);
        const model=select("Car model",models);
        const color=select("Paint",["Paint 1","Paint 2","Paint 3","Paint 4","Paint 5"]);
        const choice=()=>model.selectedIndex+8*color.selectedIndex;
        const paint=()=>preview.replaceChildren(motorArt(choice(),false));
        model.onchange=color.onchange=paint;paint();
        button("Claim free car",()=>{const n=choice();approach(lift,()=>command("register",undefined,n));},"claimCar");
      } else heading("Your car is at "+garageName(own!));
      exits();
    } else if(car.phase==="parked") {
      heading("B1 · "+title);
      button("Get in",board,"boardCar");
      exits();
    } else if(car.phase==="seated") {
      heading("B1 · "+title+" · Choose where to drive");
      const options=connections(own!);
      const list=select("Drive to",options.map(garageName));
      button("Drive",()=>command("drive",options[list.selectedIndex].id),"driveCar");
      button("Get out",()=>command("out"),"getOut");
    } else if(car.phase==="exiting") {
      heading("Leaving B1 · Waiting for a safe gap");
      button("Cancel",()=>command("cancel"));
    } else if(car.phase==="street") {
      heading("Gear "+(car.gear+1)+" · "+garageName(garage(car.destination)!));
      for(const [label,cmd] of [["A Left","left"],["S Slower","slower"],["Brake","brake"],["W Faster","faster"],["D Right","right"]] as const)
        button(label,()=>command(cmd));
      const hint=document.createElement("small");
      hint.textContent="Lane assist is on. A or D reroutes to parking via the next legal turn. Space brakes.";
      panel.append(hint);
    } else if(car.phase==="arrived") {
      heading("B1 · Select a free bay to park");
      bays.forEach((_,i)=>{
        const occupied=view.reserved?.includes(i)??false;
        button("0"+(i+1),()=>command("park",undefined,i),"park"+i).disabled=occupied;
      });
    } else heading("Parking in bay 0"+(car.bay+1));
  }
  function exits() {
    button("Elevator",elevator,"useLift");
    button("Street exit",()=>approach(lift,()=>command("street","ramp")));
  }
  function board() {
    approach(beside(view.car!.bay),()=>command("board"));
  }
  function open() {
    close();opened=true;show();
    panel.querySelector<HTMLElement>("button,select")?.focus({preventScroll:true});
  }
  panel.addEventListener("keydown",e=>{
    if(e.key!=="Escape") return;
    opened=false;show();canvas.focus();
  });
  menu.onclick=open;
  return {
    root:deck.root,approach,
    get seated(){return seated();},
    cancel(){pending=undefined;opened=false;if(!current && !seated()) panel.hidden=true;},
    sync(place:string,data?:GarageView,clock=0) {
      const g=deckAt(place);
      if(current!==g) {pending=undefined;opened=false;}
      current=g;view=data??{vehicles:[]};
      delta=performance.now()-clock;
      deck.root.visible=!!current;
      const state=JSON.stringify([place,view]);
      if(state!==previous) {previous=state;show();}
    },
    update(p:Point,moving:boolean,guests:GarageView["vehicles"]=[],clock?:number) {
      if(current) deck.update({...view,vehicles:[...view.vehicles,...guests]},clock??performance.now()-delta);
      if(pending && !moving && near(p,pending.at)) {
        const run=pending.action;pending=undefined;run();
      }
    },
    aboard(id:string) {
      return view.vehicles.some(v=>v.owner===id && v.phase!=="parked");
    },
    click(p:Point) {
      const car=view.car;
      if(current) {
        const tile={x:Math.floor(p.x/48),y:Math.floor(p.y/48)};
        const i=bays.findIndex(b=>b.x===tile.x && Math.abs(b.y-tile.y)<=2);
        if(car?.phase==="arrived" && i>=0) command("park",undefined,i);
        else if(!seated()) {
          if(car && car.garage===current.id && i===car.bay) board();
          else if(tile.x<=1 && Math.abs(tile.y-lift.y)<=1) elevator();
          else walk(tile);
        }
        return true;
      }
      if(seated()) return true;
      const g=publicGarages.find(g=>{
        const at=garagePoint(g);
        return Math.abs(p.x-at.x+13)<36 && Math.abs(p.y-at.y+95)<25;
      });
      if(g) {enter(g);return true;}
      return false;
    },
    key(key:string,repeat:boolean) {
      if(seated()) {
        if(!repeat && view.car?.phase==="street" && keys[key]) command(keys[key]);
        if(!repeat && key==="e" && view.car?.phase==="seated") command("out");
        return key==="e" || !!keys[key];
      }
      if(key==="Escape" && opened) {opened=false;show();return true;}
      if(key!=="e" || repeat) return false;
      if(current) {
        if(view.car?.garage===current.id && near(here(),beside(view.car.bay))) board();
        else if(near(here(),lift)) elevator();
        else toast("Walk to your car or the lift, or use the controls below.");
        return true;
      }
      const p=here();
      const g=publicGarages.find(g=>near(p,g) || near(p,g.door));
      if(g) {enter(g);return true;}
      return false;
    }
  };
}
