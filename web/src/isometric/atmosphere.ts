import { Container, Graphics } from "pixi.js";
import { climateAt } from "../../../src/world/city/climate.js";

export function atmosphere(stage:Container,world:Container,reduced:boolean) {
  const sky=stage.addChild(new Graphics());
  const caption=document.getElementById("almanac")!;
  let last=-1;
  return (clock:number|undefined,w:number,h:number)=>{
    sky.visible=clock!==undefined;
    if(clock===undefined) {
      world.tint=0xffffff;
      if(caption.textContent!=="Axis Commons") caption.textContent="Axis Commons";
      return;
    }
    const skyState=climateAt(clock);
    const {season,weather,phase,time,tint}=skyState;
    world.tint=tint;
    const label=[time,phase,skyState.month.slice(0,3),season,weather].join(" · ");
    if(caption.textContent!==label) caption.textContent=label;
    const frame=Math.floor(clock/50);
    if(last===frame || reduced) return skyState;
    last=frame;
    sky.clear();
    const rain=weather==="Rain" || weather==="Drizzle";
    const snow=weather==="Snow";
    if(!rain && !snow && (season==="Summer" || season==="Winter")) return skyState;
    const count=Math.min(450,Math.floor(w*h/(snow?4400:rain?weather==="Rain"?3100:5500:34000)));
    for(let i=0;i<count;i++) {
      const speed=1+(i%7)*.09;
      const x=Math.round((i*193.71+frame*(rain?4:1.2)*speed+14*Math.sin(i+frame*.07))%(w+30))-14;
      const y=Math.round((i*83.49+frame*(rain?18:1.6)*speed)%(h+20))-10;
      if(rain) sky.moveTo(x,y).lineTo(x-2,y+9).stroke({width:1.2,color:0xdcefff,alpha:.55});
      else if(snow) sky.rect(x,y,i%3+1,i%3+1).fill({color:0xffffff,alpha:.86});
      else sky.rect(x,y,4,2).rect(x+1,y-1,2,4).fill(season==="Spring"?0xffcdda:0xf59a37);
    }
    return skyState;
  };
}
