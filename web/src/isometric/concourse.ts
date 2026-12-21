import { railPicker } from "./railPicker.js";
import { Container, Graphics, Sprite, Text, type Texture } from "pixi.js";
import type { Point } from "../../../src/protocol.js";
import { COUNTER, EXIT, FARE, GATE, LOAD, stationFor } from "../../../src/world/city/station.js";
import { platformSide } from "../../../src/world/city/railPath.js";
import { railSign, departure, LINES, nearStop, type Line } from "../../../src/world/city/transit.js";
import type { loadDolls } from "./dolls.js";

export function concourse(textures:Map<string,Texture>,dolls:Awaited<ReturnType<typeof loadDolls>>,
  walk:(p:Point)=>void,send:(i:Record<string,unknown>)=>boolean,notify:(s:string)=>void) {
  const root=new Container(), g=root.addChild(new Graphics());
  const ink=0x182e42, pine=0x17645f, mint=0x65c7ae, gold=0xffc259, paper=0xffedc6;
  const box=(x:number,y:number,w:number,h:number,color:number)=>g.rect(x,y,w,h).fill(color);
  function sign(text:string,x:number,y:number,size:number,color=paper) {
    const label=root.addChild(new Text({text,style:{fontFamily:"monospace",fontWeight:"bold",fontSize:size,fill:color}}));
    label.anchor.set(.5);
    label.position.set(x,y);
    return label;
  }
  box(0,0,480,390,ink);
  box(6,6,468,368,0x275369);
  for(let i=0;i<19;i++) box(12+i*24,12,21,127,0x38657a);
  for(let j=3;j<8;j++) for(let i=0;i<10;i++){
    box(i*48,j*48,47,47,(i+j)%2?0xc3bfae:0xd4cfb8);
    box(i*48,j*48,46,2,paper);
  }
  box(0,144,48,240,ink);box(432,144,48,240,ink);
  box(8,7,464,44,ink);box(8,51,464,4,gold);
  const title=sign("SKYLINE",240,29,18);
  for (const x of [40,440]) {box(x-12,17,24,24,mint);sign("S",x,29,18,ink);}
  box(44,67,152,82,ink);box(50,74,140,66,0x87cec9);
  box(54,78,38,59,0xb5e1cd);box(157,78,29,59,0xb5e1cd);
  const clerk=root.addChild(new Sprite(dolls("fare-agent","cashier",0,0)));
  clerk.anchor.set(.5,1);clerk.position.set(121,126);clerk.setSize(43,43);
  box(42,121,156,28,ink);box(46,124,148,20,0xc87141);box(44,122,152,5,gold);
  sign("LOAD CARD",120,135,12);
  box(273,66,159,75,ink);box(276,68,153,19,pine);
  for(const [i,x] of [284,360].entries()) {
    sign("↑ LIFT "+(i+1),x+28,77,11);
    for(const dx of [0,29]) {
      box(x+dx,90,27,48,0x79929e);
      box(x+dx+3,91,19,45,0xabc7ca);
      box(x+dx+6,93,4,39,0xdde9dd);
    }
    box(x+59,98,4,6,gold);
  }
  for (const x of [273,327,381,422]) {
    box(x-10,106,21,43,ink);box(x-7,109,15,35,0x7697a1);
    box(x-7,111,15,6,mint);box(x-7,134,15,4,gold);
    if(x<420) box(x+10,125,30,4,paper);
  }
  for(let x=54;x<430;x+=14) box(x,192,11,6,gold);
  for(const x of [120,360]) {
    box(x-36,200,72,19,pine);
    sign(x===120?"COUNTER":"TAP IN",x,209,11);
  }
  for (let y=229;y<320;y+=15) box(213,y,6,10,gold);
  box(186,327,60,55,ink);box(190,331,52,48,pine);sign("EXIT ↓",216,351,12);
  for (const x of [63,411]) {
    const plant=root.addChild(new Sprite(textures.get("plant")));
    plant.anchor.set(.5,1);plant.position.set(x,362);plant.setSize(34,48);
  }
  const ui=document.getElementById("concourse")!;
  const card=document.getElementById("balance")!;
  const load=document.getElementById("loadCard") as HTMLButtonElement;
  const gate=document.getElementById("tapCard") as HTMLButtonElement;
  const routes=document.getElementById("departures") as HTMLSelectElement;
  const wait=document.getElementById("railWait")!;
  let hall:ReturnType<typeof stationFor>,balance=0,offset=0;
  let pending:"loadCard"|"ride"|undefined;
  let selected:Line|undefined;
  const choose=(line:Line)=>{selected=line;};
  railPicker(routes,()=>Math.max(0,performance.now()-offset));
  function sync(place:string,credits:number,clock:number) {
    const next=stationFor(place);
    if (next!==hall) {
      pending=undefined;
      routes.replaceChildren();
      if (next) {
        title.text=next.name.toUpperCase()+"  /  SKYLINE";
        for (const l of LINES.filter(l=>l.mode==="train" && l.from.id===next.id)) {
          routes.add(new Option("To "+l.to.name,l.id,false,l===selected));
        }
        selected=undefined;
      }
    }
    hall=next;
    ui.hidden=!hall;
    root.visible=!!hall;
    balance=credits;
    offset=performance.now()-clock;
    if (!hall) return;
    card.textContent="Skycard · "+balance+" credits";
    load.textContent="Load +"+LOAD+" free";
    load.disabled=balance>=LOAD;
    gate.textContent="Tap card · "+FARE+" credit";
    gate.disabled=balance<FARE;
  }
  function go(action:"loadCard"|"ride") {
    if (action==="ride" && balance<FARE) return notify("Load your Skycard at the counter first.");
    walk(action==="ride"?GATE:COUNTER);
    pending=action;
  }
  load.onclick=()=>go("loadCard");
  gate.onclick=()=>go("ride");
  document.getElementById("leaveRail")!.onclick=()=>walk(EXIT);
  function update(p:Point,moving:boolean) {
    if (!hall) return;
    const line=LINES.find(l=>l.id===routes.value)!;
    const eta=departure(Math.max(0,performance.now()-offset)/1000,line.from,line.to);
    const lift=platformSide(line.from,railSign(line.from,line.to))>0?1:2;
    const label=pending ? pending==="ride"?"Walking to gate":"Walking to counter":
      !balance?"Load your card first":"Lift "+lift+" · "+(eta?"Train in "+eta+"s":"Boarding now");
    if (label!==wait.textContent) wait.textContent=label;
    if (moving || !pending) return;
    const kind=pending;
    pending=undefined;
    if (!nearStop(p,kind==="ride"?GATE:COUNTER)) return notify("That spot is busy. Try again in a moment.");
    send(kind==="ride"?{kind,line:line.id}:{kind});
  }
  function click(p:Point) {
    if (p.y<155) {
      if (p.x<204) go("loadCard");
      else if (p.x>265) go("ride");
    } else if (p.y>320 && p.x>180 && p.x<280) walk(EXIT);
    else walk({x:Math.floor(p.x/48),y:Math.floor(p.y/48)});
  }
  return {root,choose,sync,click,update,cancel:()=>{pending=undefined;},
    interact:(p:Point)=>nearStop(p,EXIT)?walk(EXIT):go(!balance || nearStop(p,COUNTER)&&balance<LOAD?"loadCard":"ride")};
}
