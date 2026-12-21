import {Texture} from "pixi.js";

const cache=new Map<string,Texture>();
const ink="#17283e",white="#fff4dc",glass="#66baca";
export function vesselTexture(kind:string,side=1,paint=0x206489,name="") {
  const key=[kind,side,paint,name].join("/");
  const existing=cache.get(key);
  if(existing) return existing;
  const canvas=document.createElement("canvas");
  canvas.width=144;canvas.height=kind==="label"?38:112;
  const ctx=canvas.getContext("2d")!,color="#"+paint.toString(16).padStart(6,"0");
  const poly=(c:string,...points:number[])=>{
    ctx.fillStyle=c;ctx.beginPath();
    for(let i=0;i<points.length;i+=2) ctx.lineTo(points[i],points[i+1]);
    ctx.closePath();ctx.fill();ctx.strokeStyle=ink;ctx.lineWidth=1.4;ctx.stroke();
  };
  const rect=(c:string,x:number,y:number,w:number,h:number)=>{ctx.fillStyle=c;ctx.fillRect(x,y,w,h);};
  const type=(t:string,x:number,y:number,n:number,w:number)=>{
    ctx.font="bold "+n+"px system-ui";ctx.textAlign="center";ctx.fillStyle=white;ctx.fillText(t,x,y,w);
  };
  const box=(x:number,y:number,w:number,h:number,c:string,roof:string)=>{
    poly(c,x,y,x+w,y+w/2,x+w,y+w/2-h,x,y-h);
    poly(roof,x,y-h,x+21,y-h-11,x+21+w,y-h-11+w/2,x+w,y-h+w/2);
    poly(c,x+w,y+w/2,x+w+21,y+w/2-11,x+w+21,y+w/2-h-11,x+w,y+w/2-h);
  };
  const strip=(x:number,y:number,w:number,h:number,c:string)=>{
    poly(c,x,y,x+w,y+w/2,x+w,y+w/2+h,x,y+h);
  };
  if(kind==="label") {
    rect(ink,0,0,144,38);rect(color,2,2,140,34);type(name,72,26,21,131);
  } else if(kind==="crate") box(40,73,45,47,"#bc7143","#f5c974");
  else {
    poly("#24556f",5,47,36,28,135,76,134,92,105,106,16,68);
    poly(white,4,45,31,28,138,77,101,91);
    box(24,48,68,17,kind==="fishing"?"#bf7342":white,"#9aede9");
    if(kind!=="fishing") {
      for(let i=0;i<7;i++) strip(27+i*9,36+i*4.5,6,7,glass);
      box(42,39,37,10,white,color);
    } else {
      rect(ink,69,16,3,44);rect("#efa146",66,21,21,10);
      rect("#fad093",48,32,9,11);rect(color,45,40,15,18);
    }
  }
  const t=Texture.from(canvas,true);t.source.scaleMode="nearest";
  cache.set(key,t);
  return t;
}
