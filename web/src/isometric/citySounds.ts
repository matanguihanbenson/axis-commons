import {avenues,type Trip} from "../../../src/world/city/archipelago.js";
import {avenueVehicle} from "../../../src/world/city/outerLoop.js";
import {shuttle} from "../../../src/world/city/islandSchedule.js";
import type {Point} from "../../../src/protocol.js";
import type {CityFrame} from "../../../src/world/city/frame.js";
import {trains,trainAt} from "../../../src/world/city/transit.js";
import {foot} from "./actors.js";

export function citySounds(button:HTMLButtonElement) {
  let context:AudioContext|undefined,master:GainNode|undefined;
  let last=0,hornAt=0,enabled=false;
  const voices=new Map<string,{gain:GainNode;pan:StereoPannerNode;osc:OscillatorNode}>();
  function voice(name:string,type:OscillatorType) {
    if(!voices.has(name)) {
      const ctx=context!,gain=ctx.createGain(),pan=ctx.createStereoPanner(),osc=ctx.createOscillator();
      gain.gain.value=0;osc.type=type;
      osc.connect(gain).connect(pan).connect(master!);osc.start();
      voices.set(name,{gain,pan,osc});
    }
    return voices.get(name)!;
  }
  button.onclick=async()=>{
    if(!context) {
      context=new AudioContext();
      master=context.createGain();master.gain.value=0;master.connect(context.destination);
      document.addEventListener("visibilitychange",()=>{
        master!.gain.setTargetAtTime(enabled && !document.hidden?.55:0,context!.currentTime,.06);
      });
    }
    await context.resume();
    enabled=!enabled;
    master!.gain.setTargetAtTime(enabled?.55:0,context.currentTime,.06);
    button.textContent=enabled?"Sound on":"Sound off";
    button.setAttribute("aria-pressed",String(enabled));
  };
  return (frame:CityFrame|undefined,center:Point,fleet:readonly {kind:string;model?:number}[],rain:boolean,outerClock?:number,trip?:Pick<Trip,"mode">)=>{
    if(!enabled || !context || document.hidden || performance.now()-last<85) return;
    last=performance.now();
    const t=context.currentTime;
    const tones=new Map<string,{gain:number;pan:number;hz:number;type:OscillatorType}>();
    function place(name:string,p:Point,hz:number,level:number,radius:number,type:OscillatorType) {
      const screen=foot(p,true),x=(screen.x-center.x)/64,y=(screen.y-center.y)/32;
      const d=Math.hypot(x,y)/Math.SQRT2;
      if(d>=radius) return;
      const gain=level*(1-d/radius)**2;
      if((tones.get(name)?.gain??0)>=gain) return;
      tones.set(name,{gain,pan:Math.max(-1,Math.min(1,x/12)),hz,type});
    }
    if(trip) {
      const air=trip.mode==="flight" || trip.mode==="jet" || trip.mode==="helicopter";
      tones.set("travel",{gain:.054,pan:0,hz:(air?110:58)+3*Math.sin(t*4),type:"triangle"});
    } else if(outerClock!==undefined) {
      const seconds=outerClock/1000;
      const train=shuttle(seconds);
      place("rail",train,train.doors?69:93,.12,32,"triangle");
      if(!frame?.motors) for(const vertical of [false,true]) for(const side of [-1,1]) for(let i=0;i<6;i++) for(let lane=0;lane<3;lane++) {
        const moving=(seconds+(vertical?10:0)+20-.65*lane)%20<12;
        const pitch=lane===2?53:lane===1 && i%2===0?125:70+i*4;
        for(const road of avenues) {
          const p=avenueVehicle(seconds,vertical,side,road,lane,i);
          if(moving) place("motor"+lane,p,pitch,.054,15,"triangle");
          else if(t>hornAt && i===Math.floor(seconds/9)%6) place("horn",p,pitch*4,.046,9,"square");
        }
      }
    } else if(frame) {
      for(let i=0;i<trains.length;i++) {
        const train=trainAt(frame.clock/1000,i);
        place("rail",train,train.doors?69:93,.12,32,"triangle");
        place("wheels",train,train.doors?481:242+Math.sin(t*7)*14,train.doors?.008:.022,22,"sawtooth");
      }
      frame.cars.forEach(([x,y,state,,,,,,,speed],i)=>{
        if(state==="depot" || !fleet[i]) return;
        const {kind,model}=fleet[i],base=kind==="bus"?48:kind==="taxi"?85:60+(model??i)%6*6;
        if(speed) place(kind,{x,y},base+speed*12,.059,15,"triangle");
        if(state==="yield" && t>hornAt && i%5===Math.floor(frame.clock/4500)%5)
          place("horn",{x,y},base*4+22,.048,11,"square");
      });
    }
    if(!trip) for(const [,x,y,,kind,model,speed] of frame?.motors??[]) {
      if(kind==="cycle" || !speed) continue;
      const pitch=kind==="motorbike"?125:kind==="bus" || kind==="truck"?48:65+model%6*5;
      place(kind,{x,y},pitch+speed*12,.054,15,"triangle");
    }
    if(rain && !trip) tones.set("rain",{gain:.013,pan:0,hz:78+Math.random()*21,type:"sawtooth"});
    for(const [name,v] of tones) {
      const {gain,pan,osc}=voice(name,v.type);
      pan.pan.setTargetAtTime(v.pan,t,.08);
      osc.frequency.setTargetAtTime(v.hz,t,.04);
      gain.gain.setTargetAtTime(v.gain,t,name==="horn"?.012:.08);
      if(name==="horn") {
        gain.gain.setTargetAtTime(0,t+.17,.024);
        hornAt=t+7;
      }
    }
    for(const [name,v] of voices) if(!tones.has(name) && name!=="horn")
      v.gain.gain.setTargetAtTime(0,t,.09);
  };
}
