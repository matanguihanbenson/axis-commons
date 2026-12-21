import {STATIONS,TOWN_SQUARE_WIDTH as width,TOWN_SQUARE_HEIGHT as height} from "../../../src/world/townSquareLayout.js";
import {LINES,routeById,departure,type Line} from "../../../src/world/city/transit.js";
import {mapArt} from "./cityMap.js";

let dialog:HTMLDialogElement|undefined,atlas:ReturnType<typeof mapArt>|undefined;
export function pickRail(origin:Line["from"],select:(line:Line)=>void,clock:number,inside=false) {
  if(!dialog) {
    dialog=document.createElement("dialog");
    dialog.className="journey";
    dialog.innerHTML='<h2>Skyline rail</h2><select aria-label="Departure station"></select><p></p><div class="lineMap"><canvas width="850" height="850" aria-label="Rail stations"></canvas></div><button>Back</button>';
    document.body.append(dialog);
    dialog.querySelector("button")!.onclick=()=>dialog!.close();
  }
  const map=dialog.querySelector("canvas")!,panel=map.parentElement!;
  const info=dialog.querySelector("p")!,from=dialog.querySelector("select")!;
  from.replaceChildren();
  for(const s of STATIONS) from.add(new Option("From "+s.name,s.id,false,s.id===origin.id));
  from.disabled=inside;
  from.onchange=()=>pickRail(STATIONS.find(s=>s.id===from.value)!,select,clock);
  atlas??=mapArt();
  atlas.paint(map,{me:origin},"city");
  panel.replaceChildren(map);
  const lines=LINES.filter(l=>l.mode==="train" && l.from.id===origin.id);
  for(const line of lines) {
    const station=line.to;
    const stop=document.createElement("button");
    stop.style.left=(station.x+(height-width)/2)*100/height+"%";
    stop.style.top=station.y*100/height+"%";
    stop.title=station.name;
    stop.setAttribute("aria-label",station.name);
    stop.onfocus=stop.onmouseenter=()=>{
      const eta=departure(clock/1000,origin,station);
      info.textContent=origin.name+" to "+station.name+(eta?" · "+eta+" s":" · Boarding");
    };
    stop.onclick=()=>{dialog!.close();select(line);};
    panel.append(stop);
  }
  info.textContent="Choose a destination · 24 hour service";
  if(!dialog.open) dialog.showModal();
}

export function railPicker(routes:HTMLSelectElement,clock:()=>number) {
  document.getElementById("stationMap")!.onclick=()=>{
    const origin=routeById.get(routes.value)?.from;
    if(origin) pickRail(origin,line=>{routes.value=line.id;routes.focus();},clock(),true);
  };
}
