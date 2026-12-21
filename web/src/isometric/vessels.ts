import {Texture} from "pixi.js";

const cache=new Map<string,Texture>();
const ink="#17283e",white="#fff4dc",glass="#66baca";
export function vesselTexture(kind:string,side=1,paint=0x206489,name="") {
  const key=[kind,side,paint,name].join("/");
  const existing=cache.get(key);
  if(existing) return existing;
  const canvas=document.createElement("canvas");
  canvas.width=144;canvas.height=kind==="label"?38:112;
  if(kind==="airport") {canvas.width=300;canvas.height=250;}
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
  const wheel=(x:number,y:number,r:number)=>{
    for(const [d,c] of [[r,ink],[r*.54,"#b0bac0"],[r*.28,ink]] as const) {
      ctx.fillStyle=c;ctx.beginPath();ctx.ellipse(x,y,d*.8,d,.3,0,Math.PI*2);ctx.fill();
    }
  };
  const box=(x:number,y:number,w:number,h:number,c:string,roof:string)=>{
    poly(c,x,y,x+w,y+w/2,x+w,y+w/2-h,x,y-h);
    poly(roof,x,y-h,x+21,y-h-11,x+21+w,y-h-11+w/2,x+w,y-h+w/2);
    poly(c,x+w,y+w/2,x+w+21,y+w/2-11,x+w+21,y+w/2-h-11,x+w,y+w/2-h);
  };
  const strip=(x:number,y:number,w:number,h:number,c:string)=>{
    poly(c,x,y,x+w,y+w/2,x+w,y+w/2+h,x,y+h);
  };
  if(kind==="airport") {
    const roof=(x:number,y:number,r:number,paint:string)=>poly(paint,x-r,y,x,y-r/2,x+r,y,x,y+r/2);
    roof(150,96,146,"#bad3df");
    roof(150,92,135,white);
    for(let side of [-1,1]) {
      ctx.save();
      ctx.setTransform(1,-side*.5,0,1,150,244);
      const x=side===1?0:-146;
      rect(ink,x,-76,147,76);rect("#518394",x+3,-72,141,68);
      for(let i=0;i<10;i++) {
        rect("#81dadd",x+5+i*14,-66,11,46);
        rect("#fff0b1",x+5+i*14,-44,11,8);
        rect("#e2fafa",x+6+i*14,-62,2,16);
      }
      rect(ink,x+53,-35,42,35);
      for(const dx of [55,75]) rect(glass,x+dx,-31,17,28);
      rect("#1a527d",x,-68,146,21);rect("#f0ad48",x,-47,146,4);
      type(side===1?"ISLAND AIR":"DEPARTURES",x+73,-52,15,133);
      ctx.restore();
    }
    for(let i=0;i<5;i++) roof(166+i*15,75+i*7,18,"#559ebc");
    box(70,107,27,63,white,"#b2c4ca");
    strip(74,52,14,44,"#517d9b");
    box(56,46,54,20,ink,"#a2c5cd");
    for(let j=0;j<5;j++) strip(59+j*10,30+j*5,8,12,glass);
    rect(ink,94,3,3,17);rect("#f74b34",92,1,7,5);
  } else if(kind==="label") {
    rect(ink,0,0,144,38);rect(color,2,2,140,34);type(name,72,26,21,131);
  } else if(kind==="crate") box(40,73,45,47,"#bc7143","#f5c974");
  else if(kind==="cycle" || kind==="motorbike") {
    const ped=kind==="cycle";
    wheel(38,60,20);wheel(107,94,20);
    poly(ped?"#f5af39":color,37,58,70,60,93,52,107,93,89,69,65,81);
    poly("#356091",57,52,76,59,74,89,61,83,65,65,52,60);
    poly(ped?"#d95652":"#ef992e",52,54,57,25,75,24,86,48,96,52,92,59,76,51,71,61);
    rect("#e4a570",65,12,21,17);rect(ink,60,3,29,17);
    rect(white,65,4,23,5);rect(glass,80,14,11,5);
    rect("#ffe08a",97,59,9,6);
    if(side<0) rect("#ff4d4d",25,36,9,5);
  } else if(kind==="truck" || kind==="metro") {
    const rail=kind==="metro",back=side<0;
    box(8,49,103,10,ink,"#96a7ac");
    for(const u of [17,36,94]) wheel(u,49+(u-8)/2,8);
    if(rail) {
      box(7,48,108,33,white,"#ccdae2");
      strip(9,31,103,8,"#337d99");
      for(let i=0;i<9;i++) strip(10+i*11,20+i*5.5,8,13,glass);
      poly("#2e4967",116,74,134,65,134,78,116,87);
    } else {
      const cargo=back?37:7,cab=back?5:84;
      box(cargo,44+(cargo-7)/2,73,36,color,"#d9e6e4");
      strip(cargo+2,39+(cargo-7)/2,69,3,"#ffbc46");
      ctx.save();ctx.translate(cargo+37,28+(cargo-7)/2+18);ctx.transform(1,.5,0,1,0,0);
      type(name,0,0,12,66);ctx.restore();
      const top=43+(cab-7)/2;
      box(cab,top,28,25,white,color);
      strip(cab+4,top-23,20,11,glass);
      if(!back) poly(ink,113,58,132,48,132,59,113,69);
    }
    for(const n of [0,14]) rect(back?"#f53c42":"#ffe078",114+n,90-n*.5,6,4);
  } else if(["jet","flight","helicopter"].includes(kind)) {
    const heli=kind==="helicopter";
    poly(color,8,29,3,3,17,6,40,34,107,64,114,87);
    if(!heli) poly("#e5f3f7",52,49,110,22,124,29,83,65);
    poly(white,11,26,24,17,116,63,136,83,127,95,108,92,27,51);
    strip(23,39,89,4,kind==="jet"?"#bd8634":"#297ab4");
    poly(glass,99,59,114,64,127,79,111,76);
    for(let i=0;i<(heli?4:kind==="jet"?6:9);i++) rect(ink,28+i*8,34+i*4,4,5);
    strip(87,53,9,15,"#b7cfdb");
    strip(88,54,7,13,white);
    rect("#ffd449",119,83,5,3);
    if(heli) {
      rect(ink,72,17,5,32);
      poly(ink,13,34,139,5,135,11,11,38);
      poly(ink,34,2,116,42,112,46,31,6);
      strip(39,69,70,4,ink);
    } else {
      poly("#97baca",56,55,80,70,21,96,8,89);
      poly("#e4edf4",57,53,76,66,21,93,8,87);
      poly(color,11,85,25,91,21,94,8,89);
      poly(color,85,26,96,21,105,25,95,31);
      for(const [x,y] of [[43,71],[92,36]]) {
        poly("#e3eff4",x,y,x+8,y-4,x+20,y+2,x+19,y+12,x+11,y+13,x-2,y+7);
        wheel(x+16,y+7,5);rect(ink,x+14,y+6,4,4);
      }
    }
  } else {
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
