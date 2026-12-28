import { Container, Graphics, Texture, TilingSprite } from "pixi.js";
import { climateAt } from "../../../src/world/city/climate.js";

// Periodic screens of droplets give two fall speeds without tessellating
// hundreds of little paths every frame. Mirror the seams at texture edges.
function shower(stage:Container,count:number) {
  const sheet=document.createElement("canvas");
  sheet.width=sheet.height=512;
  const ctx=sheet.getContext("2d")!;
  let seed=count;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296;
  ctx.lineWidth=1.3;ctx.strokeStyle="#dcefff";
  for(let i=0;i<count;i++) {
    const x=random()*512,y=random()*512;
    for(const u of [x,x+512]) for(const v of [y,y-512]) {
      ctx.moveTo(u,v);ctx.lineTo(u-2,v+9);
    }
  }
  ctx.stroke();
  return stage.addChild(new TilingSprite({texture:Texture.from(sheet)}));
}

export function atmosphere(stage:Container,world:Container,reduced:boolean) {
  const sky=stage.addChild(new Graphics());
  const streaks:TilingSprite[]=[];
  const caption=document.getElementById("almanac")!;
  let last=-1,particles=false;
  return (clock:number|undefined,w:number,h:number,date?:string,surface?:import("../../../src/world/city/climate.js").Surface)=>{
    sky.visible=clock!==undefined;
    if(clock===undefined) {
      world.tint=0xffffff;
      if(caption.textContent!=="Axis Commons") caption.textContent="Axis Commons";
      for(const drops of streaks) drops.visible=false;
      last=-1;
      return;
    }
    const skyState=climateAt(clock,date,surface);
    const {season,weather,phase,time,tint}=skyState;
    world.tint=tint;
    const label=[time,phase,date??skyState.month.slice(0,3),season,weather].join(" · ");
    if(caption.textContent!==label) caption.textContent=label;
    if(reduced) return skyState;
    const rain=weather==="Rain" || weather==="Drizzle";
    if(rain && !streaks.length) streaks.push(shower(stage,47),shower(stage,38));
    for(const [i,drops] of streaks.entries()) {
      drops.visible=rain && (!i || weather==="Rain");
      if(!drops.visible) continue;
      drops.width=w;drops.height=h;drops.alpha=i?.63:.49;
      const t=clock*(i?.115:.083);
      drops.tilePosition.set(-t%512,(t*4.5)%512);
    }
    const frame=Math.floor(clock/50);
    if(last===frame) return skyState;
    last=frame;
    const snow=weather==="Snow";
    if(rain || !snow && (season==="Summer" || season==="Winter")) {
      if(particles) sky.clear();
      particles=false;
      return skyState;
    }
    sky.clear();particles=true;
    const count=Math.min(450,Math.floor(w*h/(snow?4400:34000)));
    for(let i=0;i<count;i++) {
      const speed=1+(i%7)*.09;
      const x=Math.round((i*193.71+frame*1.2*speed+14*Math.sin(i+frame*.07))%(w+30))-14;
      const y=Math.round((i*83.49+frame*1.6*speed)%(h+20))-10;
      if(snow) sky.rect(x,y,i%3+1,i%3+1).fill({color:0xffffff,alpha:.86});
      else sky.rect(x,y,4,2).rect(x+1,y-1,2,4).fill(season==="Spring"?0xffcdda:0xf59a37);
    }
    return skyState;
  };
}
