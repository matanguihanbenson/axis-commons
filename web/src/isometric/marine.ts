import type {Texture} from "pixi.js";
import {spriteFrame} from "./spritePages.js";

export type Species="ray"|"turtle"|"tang"|"butterfly"|"clown";
const frames=new Map<string,Texture>();
const outline="#102b41";
const tau=Math.PI*2;

// Paint at native sprite resolution. Tail flicks, ray wingbeats and
// alternating flipper strokes have independent silhouettes in each frame.
export function marineFrame(species:Species,phase:number) {
  const frame=Math.floor(phase*12)%12,key=species+frame;
  const existing=frames.get(key);
  if(existing) return existing;
  const canvas=document.createElement("canvas");
  canvas.width=112;canvas.height=76;
  const c=canvas.getContext("2d",{willReadFrequently:true})!;
  c.translate(56,38);
  const wave=Math.sin(frame*tau/12),sweep=Math.cos(frame*tau/12);
  function path(color:string,points:number[],stroke="") {
    c.beginPath();
    for(let i=0;i<points.length;i+=2) c.lineTo(Math.round(points[i]),Math.round(points[i+1]));
    c.closePath(); c.fillStyle=color;c.fill();
    if(stroke) {c.strokeStyle=stroke;c.lineWidth=1.6;c.stroke();}
  }
  function oval(x:number,y:number,w:number,h:number,color:string,angle=0) {
    c.beginPath();c.ellipse(x,y,w,h,angle,0,tau);c.fillStyle=color;c.fill();
  }
  function dot(x:number,y:number,color:string,size=2) {
    c.fillStyle=color;c.fillRect(Math.round(x),Math.round(y),size,size);
  }
  if(species==="ray") {
    const back=-20+sweep*5,wing=29+wave*6;
    c.beginPath();c.moveTo(-7,0);c.bezierCurveTo(-25,2,-37,wave*14,-55,wave*6);
    c.lineWidth=2;c.strokeStyle=outline;c.stroke();
    for(const d of [-1,1]) {
      path("#41688a",[-15,0,back,wing*d,-4,22*d,13,13*d,24,9*d,32,11*d,25,3*d,23,0],outline);
      path("#72adbd",[back+1,wing*d,-4,22*d,14,12*d,2,15*d]);
      path("#284465",[-14,0,back+3,(wing-7)*d,-4,10*d,16,8*d,21,0]);
      path("#94d6d9",[18,8*d,28,10*d,25,6*d,19,5*d]);
      for(let j=0;j<20;j++) dot(-13+(j*11)%28,d*(3+(j*13)%7),"#80acba",j%3?1:2);
      dot(18,6*d,outline,3);dot(19,6*d,"#f2eed5",1);
    }
    path("#4d7696",[-19,0,6,-3,14,0,8,3]);
  } else if(species==="turtle") {
    for(const d of [-1,1]) {
      const tip=9+wave*16;
      path("#438c81",[5,7*d,20,8*d,21,17*d,tip+4,28*d,tip-4,31*d,14,16*d],outline);
      path("#97c688",[15,10*d,20,14*d,tip,29*d,16,17*d]);
      path("#639e74",[-12,d*8,-21,16*d,-29,15*d,-21,6*d],outline);
      for(let j=0;j<4;j++) dot(16+(tip-16)*j/4,d*(14+4*j),"#346956");
    }
    oval(21,0,11,7,outline);oval(21,0,10,5.5,"#a3bc79");
    for(const d of [-1,1]) {dot(25,4*d-1,outline,3);dot(26,4*d,"#fff4ad",1);}
    oval(-2,0,24,16,outline);oval(-2,0,22,15,"#e7cb78");oval(-2,0,20,13,"#365f48");
    for(const d of [-1,1]) for(const x of [-13,-4,5]) {
      path("#7a9846",[x,6*d,x+5,4*d,x+9,7*d,x+6,11*d,x+1,10*d]);
    }
    for(const x of [-16,-6,4]) {
      path("#b4ac49",[x,0,x+4,-5,x+9,-3,x+10,2,x+4,5]);
      path("#658644",[x,0,x+9,-2,x+9,2,x+4,4]);
    }
  } else {
    const blue=species==="tang",stripe=species==="clown";
    const mid=blue?"#258bce":stripe?"#fe8232":"#ffd33e";
    const high=blue?"#67ccff":stripe?"#ffbf51":"#fff69a";
    const low=blue?"#255593":stripe?"#be4526":"#db8723";
    const y=wave*6,x=-36+sweep*4,h=stripe?12:17;
    path(blue?"#ffd245":mid,[-15,-3,x,y-12,x+4,y,x,y+13,-15,4],outline);
    path(high,[-21,0,x+2,y-8,x+7,y]);
    path(low,[-16,-7,-14,-h-4,4,-h-6,16,-9,10,-6],outline);
    path(low,[-15,6,-13,h+4,5,h-2,10,7],outline);
    oval(1,0,24,h+1,outline);oval(1,0,22,h,mid);
    oval(2,-5,18,h*.52,high);
    path(low,[-18,4,-11,10,3,h-1,16,8,0,10]);
    path("#ffedba",[-8,h-4,8,h-4,17,7,5,h-1]);
    if(blue) {
      path("#152e59",[-21,-3,-10,-13,6,-15,15,-11,2,-9,-10,-4,2,1,-12,5,-19,3]);
      oval(-4,-6,8,4,"#307de2");
    } else for(const n of (stripe?[-15,-4,11]:[-12,10])) {
      const k=Math.round(h*Math.sqrt(1-(n/23)**2));
      for(const width of [5,3]) {
        const w=width;
        path(width===5?outline:stripe?"#fff6df":"#394051",
          [n-w,-k+2,n+w,-k+1,n+w-3,0,n+w+1,k-2,n-w+1,k-1,n-w-3,0]);
      }
    }
    path(mid,[4,2,-8,3,-10,7+wave*3,1,8],outline);
    path(high,[2,3,-6,4,-6,6+wave*2]);
    oval(15,-4,4,4,"#ffe5ae");oval(16,-4,3,3,outline);dot(16,-6,"#ffffff",2);
    dot(20,3,outline,2);dot(22,2,outline,2);
  }
  const texture=spriteFrame(canvas);
  frames.set(key,texture);
  return texture;
}
