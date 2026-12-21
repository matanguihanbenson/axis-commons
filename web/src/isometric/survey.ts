import {pickTile,projectWorldPoint} from "./projection.js";
import {TOWN_SQUARE_HEIGHT} from "../../../src/world/townSquareLayout.js";
import type {Point} from "../../../src/protocol.js";

export function survey(canvas:HTMLCanvasElement,button:HTMLButtonElement) {
  type Bounds=Point & {minX?:number;minY?:number};
  let camera:(Point & {scale:number;anchor:number})|undefined;
  let extent:Bounds|undefined,target:Point|undefined;
  let grab:(Point & {id:number;origin:Point})|undefined;
  let dragged=false;
  function reset() {
    grab=target=undefined;
    button.hidden=true;
    canvas.style.cursor="";
  }
  button.onclick=()=>{reset();canvas.focus({preventScroll:true});};
  canvas.addEventListener("pointerdown",e=>{
    dragged=false;
    if(!camera || !extent || !e.isPrimary || e.button!==0) return;
    grab={id:e.pointerId,x:e.clientX,y:e.clientY,origin:{x:camera.x,y:camera.y}};
  });
  canvas.addEventListener("pointermove",e=>{
    if(!grab || !camera || !extent || e.pointerId!==grab.id) return;
    const dx=e.clientX-grab.x,dy=e.clientY-grab.y;
    if(!dragged && Math.hypot(dx,dy)<7) return;
    if(!dragged) canvas.setPointerCapture(e.pointerId);
    dragged=true;button.hidden=false;
    canvas.style.cursor="grabbing";
    const p={x:grab.origin.x-dx/camera.scale,y:grab.origin.y-dy/camera.scale};
    const tile=pickTile(p,TOWN_SQUARE_HEIGHT);
    target=tile.x<(extent.minX??0) || tile.y<(extent.minY??0) || tile.x>=extent.x || tile.y>=extent.y ?
      projectWorldPoint({x:Math.max(extent.minX??0,Math.min(extent.x-1,tile.x)),y:Math.max(extent.minY??0,Math.min(extent.y-1,tile.y))},TOWN_SQUARE_HEIGHT):p;
  });
  function end(e:PointerEvent) {
    if(e.pointerId!==grab?.id) return;
    grab=undefined;
    canvas.style.cursor=target?"grab":"";
  }
  canvas.addEventListener("pointerup",end);
  canvas.addEventListener("pointercancel",end);
  canvas.addEventListener("click",e=>{
    if(!dragged) return;
    e.stopImmediatePropagation();
    dragged=false;
  },true);
  window.addEventListener("keydown",e=>{
    if(target && (e.key==="Home" || e.key==="Escape" || /^(Arrow|[wasd]$)/i.test(e.key)) &&
      !document.querySelector("dialog[open]")) reset();
  });
  return {reset,focus:(view:typeof camera,bounds?:Bounds)=>{
    camera=view;extent=bounds;
    if(!bounds && target) reset();
    return target;
  }};
}
