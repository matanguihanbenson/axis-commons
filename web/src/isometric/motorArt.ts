import { windowLight } from "./facades.js";
import type { VehicleKind } from "../../../src/world/city/trafficRoutes.js";
import { models } from "../../../src/world/city/parking.js";

export function paintFor(model:number) {
  const style=model%models.length;
  return ["#e65044","#288ace","#d6d7ca","#68b083","#c37ecb","#e98638","#58708e","#37c1b9","#a53547","#507752"][(style*3+Math.floor(model/8))%10];
}

export function axes(yaw:number) {
  return {along:Math.cos(yaw)-Math.sin(yaw),across:Math.cos(yaw)+Math.sin(yaw)};
}

// Build a little orthographic model in longitudinal, lateral and vertical
// coordinates. Both views have the same wheelbase and cabin position.
export function motorArt(model:number,back:boolean,yaw=0,service?:VehicleKind,door=0) {
  const canvas=document.createElement("canvas");
  const bus=service==="bus",van=service==="ambulance",cab=service==="taxi",patrol=service==="police";
  const tall=bus||van;
  canvas.width=tall?144:80; canvas.height=tall?108:64;
  const ctx=canvas.getContext("2d",{willReadFrequently:true})!;
  const ink="#221f39",sign=back?-1:1;
  const style=model%models.length;
  const [rear,nose,high,length]=bus?[-43,41,33,44]:van?[-30,21,31,31]:service?[-16,9,21,23]:[
    [-19,9,22,22],[-14,10,21,24],[-21,11,23,25],[-20,10,26,24],
    [-12,10,19,23],[-22,14,27,25],[-4,10,24,25],[-15,9,22,19]
  ][style];
  const paint=bus?"#2582cb":cab?"#ffb51b":patrol?"#39394e":van?"#faf0e1":paintFor(model);
  // Rotate about the axles before projecting. A wheel follows a circle in
  // the street plane while all vertical edges stay vertical on screen.
  const {along,across}=axes(yaw);
  const point=(x:number,y:number,z:number):[number,number]=>[
    Math.round(canvas.width/2+sign*x*along-y*across),Math.round(canvas.height*.7+(sign*x*across+y*along)*.5-z)
  ];
  const face=(fill:string,...corners:number[][])=>{
    ctx.beginPath();
    for(const [x,y,z] of corners) ctx.lineTo(...point(x,y,z));
    ctx.closePath();ctx.fillStyle=fill;ctx.fill();
    ctx.strokeStyle=ink;ctx.lineWidth=.85;ctx.stroke();
  };
  const side=(x:number,z:number,w:number,h:number,c:string)=>face(c,[x,10,z],[x+w,10,z],[x+w,10,z+h],[x,10,z+h]);
  const front=(y:number,z:number,w:number,h:number,c:string)=>face(c,[sign*length,y,z],[sign*length,y+w,z],[sign*length,y+w,z+h],[sign*length,y,z+h]);
  const top=(x:number,w:number,z:number,c:string)=>face(c,[x,-10,z],[x+w,-10,z],[x+w,10,z],[x,10,z]);
  side(-length,4,2*length,10,paint);
  side(-length,3,2*length,2,"#62596a");
  front(-10,4,20,10,paint);
  front(-10,4,20,8,"#00000033");
  front(-10,3,20,2,"#655c63");
  top(-length,2*length,14,paint);
  top(-length,2*length,14,"#fff4d649");
  if(tall) {
    side(-length,13,2*length,high-13,van?"#fff7e4":"#3687c1");
    side(-length,10,2*length,4,van?"#e63a3d":"#ffd358");
    side(-length,14,2*length,2,"#fff7de");
    front(-10,12,20,high-12,paint);
    if(!back) {
      front(-10,15,20,high-16,ink);
      front(-9,16,18,high-21,"#38536b");
      front(-8,17,6,high-23,"#81b8c6");
      front(-7,high-4,14,3,bus?"#f6b843":"#f36843");
      front(-8,14,16,1,paint);
      for(const side of [-1,1]) front(side<0?-12:10,high-12,2,6,ink);
    } else if(bus) {
      // A small rear window above the engine hatch, never a second cab.
      front(-9,21,18,9,ink);
      front(-8,22,16,7,"#33556a");
      front(-4,30,8,2,"#ec4539");
      front(-10,13,20,2,"#ffd358");
      for(const z of [8,11,16,18]) front(-5,z,10,1,"#28425d");
      for(const y of [-9,6]) front(y,6,3,7,"#e53f35");
    } else {
      for(const y of [-10,0]) {
        front(y,12,10,18,"#fff7e4");
        front(y+1,21,8,7,"#33556a");
        front(y+1,15,8,3,"#e63a3d");
      }
    }
    side(-length,high-3,2*length,3,paint);
    if(bus) {
      for(let i=0;i<8;i++) {
        const x=-43+i*10.8;
        side(x,16,10.7,14,ink);
        side(x+.75,17,9.2,12,"#5782a2");
        side(x+1,18,2,10,"#81b8c6");
      }
    } else {
      side(15,15,15,13,"#5782a2");
      side(23,16,5,11,"#81b8c6");
      if(door) {
        side(-18,5,19,26,ink);
        side(-17,7,17,21,"#855652");
        side(-17,6,17,3,"#ffe599");
        side(-18-13*door,5,19,26,paint);
      }
      side(-11-13*door,17,5,13,"#d53539");side(-15-13*door,21,13,5,"#d53539");
    }
    top(-length,2*length,high,"#fff6d9");
    top(-length+3,2*length-6,high+1,bus?"#75bfe9":"#ece8de");
    for(const x of bus?[-31,5]:[-19]) {
      top(x,15,high+2,"#abc1cb");
      for(let k=1;k<7;k++) top(x+2*k,1,high+2,"#839bb2");
    }
    if(bus) for(const x of [-19,25]) {
      side(x,5,13,25,ink);
      side(x+1,6,11,22,"#855444");side(x+1,6,11,2,"#ffcc58");
      for(const dir of [-1,1]) {
        const start=x+6.5+dir*(.35+5.6*door)-(dir<0?5.7:0);
        side(start,6,5.7,23,"#165381");
        side(start+.6,11,4.5,17,"#5782a2");
        side(start+1,23,3.8,4,"#81b8c6");
      }
    }
  } else {
    if(!service && style===6) top(-length+3,15,14,"#625762");
    face(paint,[rear-2,10,14],[rear,8,high+2],[nose-2,8,high+2],[nose+6,10,14]);
    const glass="#5782a2";
    face(glass,[rear,10,15],[rear+2,8,high+1],[nose-3,8,high+1],[nose+3,10,15]);
    const split=Math.round((nose+rear)/2);
    if(style!==6) side(split,15,1,high-15,paint);
    const a=back?rear-2:nose+6,b=back?rear:nose-2;
    face("#38536b",[a,-10,14],[b,-8,high+2],[b,8,high+2],[a,10,14]);
    face("#81b8c6",[a,-9,15],[b,-7,high+1],[b,-1,high+1],[a,-3,15]);
    face(paint,[rear,-8,high+2],[nose-2,-8,high+2],[nose-2,8,high+2],[rear,8,high+2]);
    if(style===3 || style===2) for(const y of [-6,6]) face(ink,[rear+1,y,high+3],[nose-4,y,high+3],[nose-4,y+1,high+3],[rear+1,y+1,high+3]);
    side(nose+2,13,3,3,paint);
    if(cab || patrol) {
      side(-13,5,25,9,cab?"#ffcc32":"#fff7dd");
      side(-2,5,1,10,ink);
      if(cab) for(let i=0;i<12;i++) side(-13+i*2,8+i%2*2,2,2,ink);
      else side(3,8,5,4,"#ffbf3a");
      if(door>0) {
        side(-13,5,11,16,ink);side(-12,6,9,6,"#81554a");
        const x=-2-11*Math.cos(door*1.1),y=10+11*Math.sin(door*1.1);
        face(cab?"#ffc13c":"#fff6df",[-2,10,5],[x,y,5],[x,y,14],[-2,10,14]);
        face(glass,[-2,10,14],[x,y,14],[x+1,y-2,21],[-2,8,21]);
      }
      if(cab) {
        face("#fff6ad",[-6,-5,24],[-6,5,24],[-6,5,28],[-6,-5,28]);
        face("#fff084",[-6,5,24],[0,5,24],[0,5,28],[-6,5,28]);
        face("#fff5bd",[-6,-5,28],[0,-5,28],[0,5,28],[-6,5,28]);
      }
    }
  }
  if(patrol || van) {
    const z=high+(van?3:4),x=van?18:-5;
    for(const y of [-7,0]) face(y?"#f44b40":"#528bf9",[x,y,z],[x+5,y,z],[x+5,y+7,z],[x,y+7,z]);
  }
  for(const y of [-9,4]) front(y,9,5,3,back?"#ff4834":"#fffbd9");
  front(-4,6,8,3,back?"#fffad4":ink);
  for(const x of bus?[-29,19]:[6-length,length-6]) {
    const [u,v]=point(x,10,5);
    for(const [radius,color] of [[4.6,ink],[2.8,"#aab6bf"],[1.3,"#535572"]] as const) {
      ctx.fillStyle=color;ctx.beginPath();ctx.ellipse(u,v,radius*Math.max(.25,.82*along),radius,.3*across,0,Math.PI*2);ctx.fill();
    }
  }
  return canvas;
}

// Paint the windows and roof trim in the existing sprite grid. No light
// can spill into the transparent part of a building or onto a passerby.
export function exposurePixels(source:ImageData, snow:boolean, motor:boolean,name="") {
  const {width:w,height:h,data}=source;
  const mask=new ImageData(w,h),out=mask.data;
  if(!motor && !snow) windowLight(source,name,out);
  else for(let x=0;x<w;x++) {
    let top=h;
    for(let y=0;y<h;y++) {
      const i=(y*w+x)*4;
      if(!data[i+3]) continue;
      top=Math.min(y,top);
      const r=data[i],g=data[i+1],b=data[i+2];
      if(snow) {
        const lip=y-top<2+Math.cos(x*.32) || y<h*.74 && r+g+b>510 && data[i-w*4]<r-50;
        if(!lip && (y-top>h*.17 || y>h*.5 || g+r+b<210)) continue;
        out.set([216,240,255,lip?255:162],i);
      } else {
        const glass=r===87 && g===130 && b===162 || r===56 && g===83 && b===107 || r===129 && g===184 && b===198;
        if(glass && y>h*.12 && y<h*.65) out.set([255,199,110,Math.round(Math.min(1,.59+g/415)*187)],i);
      }
    }
  }
  return mask;
}

export function exposure(source:ImageData,snow:boolean,name="") {
  const canvas=document.createElement("canvas");
  canvas.width=source.width;canvas.height=source.height;
  canvas.getContext("2d")!.putImageData(exposurePixels(source,snow,false,name),0,0);
  return canvas;
}
