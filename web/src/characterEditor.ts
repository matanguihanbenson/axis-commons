import {features,firstLook,readLook} from "../../src/world/character.js";
import {previewStrip} from "./isometric/dolls.js";

// Original, low-resolution waterfront for the sign-in card and dressing room.
export function harbor(canvas:HTMLCanvasElement) {
  canvas.width=212;canvas.height=70;
  const c=canvas.getContext("2d")!;
  const box=(color:string,x:number,y:number,w:number,h:number)=>{
    c.fillStyle=color;c.fillRect(x,y,w,h);
  };
  ["#5869a8","#927fb6","#d98b99","#ffac7d","#ffd48c","#386a84","#255870"].forEach((col,i)=>box(col,0,i*10,212,10));
  for(let y=-12;y<=12;y++) {
    const w=Math.floor(Math.sqrt(150-y*y));
    box("#fff5be",147-w,28+y,w*2+1,1);
  }
  for(const [x,y] of [[22,12],[182,17],[116,26],[67,7],[9,30]]) {
    box("#ffbd9d",x,y,23,2);box("#ffcfa7",x+5,y-2,11,3);box("#ffdcab",x+8,y-3,6,1);
  }
  for(let i=0;i<38;i++) {
    const x=i*6,y=32+i*13%10;
    box("#9f6985",x,y,7,18);box("#be7880",x+2,y-2,3,2);
  }
  for(const [x,y,w] of [[1,23,16],[17,32,12],[28,18,13],[39,29,16],[54,10,17],[70,25,12],[83,33,16],
    [100,28,9],[113,36,12],[167,29,12],[180,17,15],[195,26,19]]) {
    box("#253653",x,y,w,50-y);box("#38476a",x+1,y+1,w-2,49-y);
    box("#f68d70",x+w-3,y,3,50-y);box("#f8b37d",x,y,w,1);
    box("#293853",x+3,y-3,w-6,3);box("#293853",x+5,y-6,1,4);
    for(let j=x+2;j<x+w-4;j+=4) for(let k=y+3;k<48;k+=4)
      box((j+k*3)%7<4?"#ffdc91":"#6790ae",j,k,2,2);
  }
  for(let i=0;i<40;i++) box(i%3?"#6faabb":"#f9b888",i*37%211,50+(i*7%17),3+i%9,1);
  for(let i=0;i<8;i++) box("#ffc778",133+i*7%12,50+i*2,15-i,1);
  for(let x=0;x<212;x+=24) {
    box("#182f47",x,46,4,11);box("#182f47",x-2,46,8,3);
  }
  box("#152d42",0,44,212,3);box("#ffe499",0,43,212,1);
  for(let i=0;i<3;i++) {
    const x=76+i*24;
    box("#202943",x-1,36,25,7);box("#fff0c3",x,35,23,7);box("#e3624b",x,40,23,2);
    for(let j=1;j<21;j+=4) box("#365268",x+j,36,3,3);
  }
  for(const x of [0,9,21,190,201,210]) for(let i=0;i<6;i++){
    const y=46+i*7%15;
    box("#153847",x-9,y,20,15);box("#226054",x-7,y-4,15,9);box("#598455",x-5,y-6,9,3);
  }
  box("#112e3c",0,63,212,7);
  for(let i=0;i<16;i++) box("#264855",i*14,63,10,2);
  for(const x of [31,177]) {
    box("#112e3c",x,43,2,20);box("#112e3c",x-2,38,6,7);box("#ffe78f",x-1,39,4,5);
    box("#112e3c",x-3,37,8,2);box("#112e3c",x,35,2,2);
  }
}

export function characterEditor(host:HTMLElement,initial?:string) {
  host.innerHTML=`<div class="fitting"><canvas aria-label="Character preview" role="img"></canvas>
    <div><button type="button" data-spin="-1" aria-label="Turn left">◀</button>
      <select aria-label="Preview action"><option>Idle</option><option>Walk</option><option>Sit</option><option>Wave</option><option>Drink</option></select>
      <button type="button" data-spin="1" aria-label="Turn right">▶</button></div></div>
    <div class="palette"></div><button class="mix" type="button">Randomize look</button>`;
  const canvas=host.querySelector("canvas")!,ctx=canvas.getContext("2d")!;
  canvas.width=92;canvas.height=60;
  const scene=document.createElement("canvas");
  harbor(scene);
  const action=host.querySelector("select")!;
  const reduced=matchMedia("(prefers-reduced-motion: reduce)").matches;
  const selected=readLook(initial)??readLook(firstLook)!;
  const options=features.map(([title,values],i)=>{
    const label=document.createElement("label"),select=document.createElement("select");
    label.textContent=title;
    select.dataset.feature=String(i);
    for(const v of values) select.add(new Option(v));
    select.selectedIndex=selected[i];
    label.append(select);host.querySelector(".palette")!.append(label);
    return select;
  });
  const value=()=>"look1:"+options.map(s=>s.selectedIndex).join("");
  let row=0,step=0,strip:HTMLCanvasElement,timer:number|undefined;
  function draw() {
    ctx.imageSmoothingEnabled=false;
    ctx.drawImage(scene,96,7,92,56,0,0,92,56);
    ctx.fillStyle="#153747";ctx.fillRect(0,47,92,14);
    ctx.fillStyle="#265364";ctx.fillRect(0,50,92,1);
    ctx.fillStyle="#112737";ctx.fillRect(29,54,34,3);
    const sit=action.value==="Sit";
    if(sit) {
      ctx.fillStyle="#523547";ctx.fillRect(29,39,34,16);
      ctx.fillStyle="#db8759";ctx.fillRect(29,39,34,4);ctx.fillRect(28,46,36,3);
    }
    const col=action.value==="Walk"?step%6:0;
    ctx.drawImage(strip,col*40,0,40,40,26,sit?19:15,40,40);
    if(action.value==="Wave") {
      ctx.fillStyle="#fff2cb";ctx.fillRect(54,33,3,8);ctx.fillRect(54+step%3,29,4,5);
    } else if(action.value==="Drink") {
      const y=step%6<3?34:39;
      ctx.fillStyle="#fff2cb";ctx.fillRect(49,y,7,6);
      ctx.fillStyle="#8e4035";ctx.fillRect(49,y,7,1);ctx.fillRect(49,y+3,7,2);
    }
  }
  function refresh() {
    window.clearInterval(timer);
    strip=previewStrip(value(),row);step=0;draw();
    if(!reduced && !["Idle","Sit"].includes(action.value))
      timer=window.setInterval(()=>{step++;draw();},155);
  }
  for(const b of host.querySelectorAll<HTMLButtonElement>("[data-spin]"))
    b.onclick=()=>{row=(row+Number(b.dataset.spin)+8)%8;refresh();};
  host.querySelector<HTMLButtonElement>(".mix")!.onclick=()=>{
    for(const s of options) s.selectedIndex=Math.floor(Math.random()*s.length);
    refresh();
  };
  host.onchange=refresh;
  refresh();
  return {value,dispose(){window.clearInterval(timer);host.onchange=null;host.replaceChildren();}};
}
