import {STATIONS,TOWN_SQUARE_WIDTH as width,TOWN_SQUARE_HEIGHT as height} from "../../../src/world/townSquareLayout.js";
import {routeById} from "../../../src/world/city/transit.js";
import {mapArt} from "./cityMap.js";

export function railPicker(routes:HTMLSelectElement) {
  const dialog=document.createElement("dialog");
  dialog.className="journey";
  dialog.innerHTML='<h2>Skyline rail</h2><p>Choose a stop on the map</p><div class="lineMap"><canvas width="850" height="850"></canvas></div><button>Back to gates</button>';
  document.body.append(dialog);
  const map=dialog.querySelector("canvas")!,panel=map.parentElement!;
  const info=dialog.querySelector("p")!;
  dialog.querySelector("button")!.onclick=()=>dialog.close();
  let atlas:ReturnType<typeof mapArt>|undefined;
  document.getElementById("stationMap")!.onclick=()=>{
    const origin=routeById.get(routes.value)?.from;
    if(!origin) return;
    atlas??=mapArt();
    atlas.paint(map,{me:origin},"city");
    panel.replaceChildren(map);
    for(const station of STATIONS) {
      const option=Array.from(routes.options).find(o=>routeById.get(o.value)?.to.id===station.id);
      if(!option) continue;
      const stop=document.createElement("button");
      stop.style.left=(station.x+(height-width)/2)*100/height+"%";
      stop.style.top=station.y*100/height+"%";
      stop.title=station.name;
      stop.setAttribute("aria-label",station.name);
      stop.onfocus=stop.onmouseenter=()=>{info.textContent=origin.name+" to "+station.name;};
      stop.onclick=()=>{routes.value=option.value;dialog.close();routes.focus();};
      panel.append(stop);
    }
    info.textContent=origin.name+" · Choose a stop";
    dialog.showModal();
  };
}
