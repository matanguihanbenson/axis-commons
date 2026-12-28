import type {Texture} from "pixi.js";
import {spriteFrame} from "./spritePages.js";
import {companies} from "../../../src/world/city/archipelago.js";
import {truckProjection} from "../../../src/world/city/vehicleScale.js";
import {vehicleInk,vehicleStep,type VehicleInk,type Vertex} from "./vehicleInk.js";

type Body=typeof companies[number]["body"];
const ink="#182338",chrome="#aec3ca",ivory="#fff4d9",amber="#ffb43e";
const glass="#193750",sky="#68b5ce";
const cache=new Map<number,Texture>();
const axle=truckProjection.bumperLength/2;

function chassis({poly,port,box,line,dot}:VehicleInk,body:Body) {
  poly("rgba(21,24,43,.33)",[[-74,-20,0],[72,-20,0],[74,19,0],[-74,20,0]],"");
  box(-72,72,0,16,8,17,"#24354a","#627989",ink);
  box(-15,20,0,17,7,16,"#647586",chrome);
  line(chrome,2,[-13,17*port,11],[19,17*port,11]);
  for(const x of [-10,13]) line(ink,2,[x,17*port,8],[x,17*port,15]);
  // Wheel faces narrow as the truck turns toward the viewer.
  const wheels=body==="bakery"?[-42,51]:body==="barrels"?[-50,-26,56]:[-54,-31,52];
  for(const x of wheels) {
    const rim=(r:number,y:number,color:string)=>{
      const points:Vertex[]=[];
      for(let i=0;i<18;i++) {
        const a=i*Math.PI/9;
        points.push([x+r*Math.cos(a),y*port,10+r*Math.sin(a)]);
      }
      poly(color,points,"");
    };
    line(ink,17,[x,10*port,10],[x,18*port,10]);
    rim(10,19,ink);rim(7,19,"#465268");rim(5.2,19,chrome);rim(2.6,19,ink);
    dot(ivory,x-2,19*port,13,1.2);
  }
}

function cab(b:VehicleInk,body:Body,paint:string) {
  const {port,front,box,poly,line,dot}=b;
  const hood=body==="barrels",bakery=body==="bakery";
  const roof=hood?ivory:bakery?"#ffc976":body==="curtains"?"#4784af":"#91e6b9";
  const h=hood?47:bakery?50:55,top=hood?49:63,base=hood?53:70;
  const y=port*17,start=bakery?22:26;
  box(start,72,0,17,16,30,paint,roof,paint);
  box(start,top,0,17,29,h,paint,roof);
  if(hood) box(base,71,0,14,27,34,paint,"#cb8151");
  poly(glass,[[start+5,y,32],[base-2,y,32],[top-3,y,h-4],[start+5,y,h-4]]);
  line(sky,2,[start+7,y,h-6],[top-4,y,h-6]);
  line("#40829f",2,[start+9,y,34],[start+14,y,h-7]);
  line(ink,2,[start+4,y,19],[start+4,y,h-3]);
  line(chrome,2,[start+8,y,27],[start+14,y,27]);
  line(bakery?amber:ivory,3,[start+1,y,20],[70,y,20]);
  line(ink,3,[top-1,y,h-9],[top+2,22*port,h-7],[top+2,22*port,h-16]);
  line(chrome,1.5,[top+2,22*port,h-8],[top+2,22*port,h-14]);
  box(start-1,top+2,0,18,h-2,h+1,paint,roof);
  if(hood) {
    for(const side of [-1,1]) {
      line(ink,4,[23,side*16,21],[23,side*16,52]);
      line(chrome,2,[23,side*16,24],[23,side*16,53]);
    }
  }
  if(front<0) return;
  poly(glass,[[base,-16,31],[base,16,31],[top,16,h-3],[top,-16,h-3]]);
  poly("#346986",[[base-1,-15,33],[base-1,-6,33],[top,3,h-4],[top,-10,h-4]],"");
  line(sky,2,[top,-15,h-5],[top,15,h-5]);
  line(ink,1.6,[base,0,31],[top,0,h-3]);
  box(71,73,0,10,17,hood?32:28,ink,chrome,ink);
  for(let z=19;z<=(hood?31:27);z+=3) line(chrome,1,[73,-9,z],[73,9,z]);
  box(70,axle,0,18,10,15,ink,chrome,"#97abbb");
  line(ivory,3,[axle,-4,13],[axle,4,13]);
  for(const s of [-1,1]) {
    line(ink,7,[72,s*11,21],[72,s*15,21]);
    line("#fff6bd",4,[72,s*11,21],[72,s*15,21]);
    dot(amber,72,s*15,26,2);
    for(const t of [6,14]) dot(amber,top+2,s*t,h,1.5);
  }
}

function doors({front,box,line,dot}:VehicleInk,height:number,paint:string) {
  if(front>0) return;
  box(-72,-70,0,18,18,height,paint,chrome,paint);
  line(ink,1.6,[-72,0,18],[-72,0,height]);
  for(const s of [-1,1]) {
    line(chrome,2,[-72,s*5,19],[-72,s*5,height-1]);
    line(ink,2,[-72,s*4,31],[-72,s*10,31]);
    for(const z of [23,height-5]) line(chrome,2,[-72,s*12,z],[-72,s*17,z]);
    dot(amber,-72,s*15,height-2,1.5);
  }
}

function bumper({front,box,line}:VehicleInk) {
  if(front>0) return;
  box(-axle,-70,0,19,9,16,ink,chrome,ink);
  line(ivory,3,[-axle,-5,12],[-axle,5,12]);
  for(const s of [-1,1]) {
    line("#fa5346",4,[-axle,10*s,13],[-axle,16*s,13]);
    line(amber,2,[-axle,16*s,14],[-axle,18*s,14]);
  }
}

// Lettering is projected on the visible wall. Always write left to right,
// even when the cargo and cab reverse their screen order.
function sign(b:VehicleInk,body:Body,name:string,brand:string) {
  const {c,cs,sn,k,xy,port}=b;
  const span=Math.abs(cs-sn);
  if(span<.18) return;
  c.save();
  const z=body==="barrels"?26:body==="bakery"?35:41;
  c.setTransform(span*k,(cs+sn)*port*.5*k,0,k,...xy(-23,port*19,z));
  const text=(word:string,x:number,y:number,size:number,max:number,color:string)=>{
    c.font="900 "+size+"px system-ui";c.fillStyle=color;c.textAlign="center";c.fillText(word,x,y,max);
  };
  const disk=(x:number,y:number,r:number,color:string)=>{
    c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=color;c.fill();
  };
  if(body==="chiller") {
    disk(-29,0,13,ivory);disk(-29,2,8,"#ef7828");disk(-31,1,6,"#ffb537");
    disk(-24,-6,3.5,brand);
    text("GROVE",13,2,16,52,ivory);
    text("PRODUCE",13,11,8,46,"#fbe27d");
  } else if(body==="bakery") {
    disk(-30,0,12,"#fff3c2");disk(-30,0,9,"#e48e28");
    c.fillStyle="#90361f";c.fillRect(-40,-1,20,3);
    for(const x of [-35,-30,-25]) disk(x,x===-30?-6:-4,1.4,ivory);
    text(name,12,6,17,55,ivory);
  } else if(body==="barrels") {
    text(name.toUpperCase(),0,5,14,80,"#ffdb8d");
  } else {
    disk(-30,0,12,"#173e64");
    c.fillStyle=amber;c.fillRect(-31,-8,2,17);
    for(const j of [-5,0,5]) for(const s of [-1,1]) disk(-30+s*3,j-1,2.5,"#ffd878");
    text(name.toUpperCase(),12,4,14,60,ivory);
  }
  c.restore();
}

function chiller(b:VehicleInk,brand:string) {
  const {box,line,port,dot}=b;
  const y=port*19;
  box(-71,22,0,19,17,65,"#ddede4","#effbf3","#b5cfc9");
  box(-71,22,0,19,25,56,brand,"#83ce97","#356b52");
  for(const z of [21,59,63]) line("#9abdb5",1.4,[-70,y,z],[21,y,z]);
  line(amber,3,[-71,y,25],[22,y,25]);
  for(const x of [-69,20]) line(ivory,2,[x,y,18],[x,y,63]);
  for(let x=-65;x<-17;x+=8) line("#c3dbd5",1.5,[x,-16,66],[x,16,66]);
  box(-12,23,0,15,66,73,"#9fbec2","#e6f2e6",chrome);
  for(const x of [-3,13]) {
    dot(ink,x,0,74,9,4.8);
    dot("#496578",x,0,74,7,3.5);
    for(const r of [-4,0,4]) line(ink,1,[x-4,r,75],[x+4,r,75]);
    dot(chrome,x,0,75,2);
  }
  doors(b,63,"#d3e9e2");
}

function bakery(b:VehicleInk) {
  const {port,box,poly,line}=b;
  const cherry="#be3a38",y=19*port;
  box(-71,24,0,19,17,51,cherry,ivory,"#9a2b32");
  line("#ffcd72",3,[-70,y,19],[23,y,19]);
  line(ivory,2,[-70,y,49],[23,y,49]);
  // The arched bakery roof is built from a striped curved shell.
  const arc=(x:number,i:number):Vertex=>{
    const a=i*Math.PI/10;
    return [x,-port*19*Math.cos(a),51+14*Math.sin(a)];
  };
  const end=b.front>0?24:-71;
  poly("#f8ce8f",Array.from({length:11},(_,i)=>arc(end,i)));
  for(let i=0;i<10;i++) {
    for(let j=0;j<9;j++) {
      const a=-71+j*95/9,d=a+95/9;
      const color=j%2?i>7?"#cc3a38":"#f45e4a":i>7?"#eab87b":ivory;
      poly(color,[arc(a,i),arc(d,i),arc(d,i+1),arc(a,i+1)],color);
    }
  }
  line(ink,1.5,...Array.from({length:11},(_,i)=>arc(end,i)));
  line(ink,1.5,arc(-71,10),arc(24,10));
  doors(b,50,"#bd3436");
}

function barrels(b:VehicleInk,brand:string) {
  const {box,port,front,line,dot}=b;
  box(-71,20,0,19,15,20,"#763c28","#cc8950");
  // Stagger the rows so both steel hoops and wooden lids remain visible.
  for(const x of (front>0?[-55,-25,5]:[5,-25,-55])) {
    for(const [z,r,color] of [[20,17,"#5e332a"],[25,18,"#ad6735"],[35,19,"#dc8646"],
      [44,18,"#b16c39"],[49,17,"#874225"]] as const) {
      line(color,r*2,[x,0,z],[x,0,z+4]);
    }
    for(const z of [34,47]) {
      dot(ink,x,0,z,20,10);
      dot("#c58a4c",x,0,z+3,19,9);
    }
    dot("#4e3031",x,0,54,18,9);dot("#e2a15d",x,0,56,16,8);
    dot("#ad6237",x,0,57,13,6);dot("#66382c",x,0,57,5,3);
  }
  for(const x of [-70,-40,-10,20]) line("#513233",3,[x,port*19,16],[x,port*19,38]);
  b.poly(brand,[[-71,port*19,18],[20,port*19,18],[20,port*19,34],[-71,port*19,34]]);
  if(front<0) b.poly("#663e2b",[[-71,-19,18],[-71,19,18],[-71,19,34],[-71,-19,34]]);
  line("#eaa55a",2,[-71,port*19,34],[20,port*19,34]);
}

function curtains(b:VehicleInk,brand:string) {
  const {port,box,line}=b;
  const y=port*19;
  box(-71,22,0,19,16,63,"#d88225","#ffc759","#9f5725");
  for(let x=-68;x<22;x+=10) {
    line("#ab5d2a",2,[x,y,20],[x,y,62]);
    line("#ffd173",2,[x+3,y,20],[x+3,y,62]);
    line(ink,2,[x,y,17],[x,y,23]);
    line(chrome,2,[x,y,19],[x+3,y,19]);
  }
  box(-71,22,0,19,29,53,brand,"#5094bc");
  box(-72,23,0,20,60,65,"#234b71","#427aa0");
  for(let x=-68;x<=20;x+=14) {
    line("#153551",3,[x,-20,60],[x,-18,67],[x,18,67],[x,20,60]);
    line("#83adbf",1.5,[x+1,-18,67],[x+1,18,67]);
  }
  doors(b,60,"#345b78");
}

export function deliveryTruck(model:number,heading:number) {
  const supplier=model%companies.length,step=vehicleStep(heading);
  const key=supplier*64+step;
  const cached=cache.get(key);
  if(cached) return cached;
  const {body,brand:color,supplier:name}=companies[supplier];
  const brand="#"+color.toString(16).padStart(6,"0");
  const canvas=document.createElement("canvas");
  canvas.width=200;canvas.height=192;
  const ink=vehicleInk(canvas,step,canvas.width/truckProjection.span);
  const cargo=()=>{
    switch(body) {
      case "chiller": chiller(ink,brand);break;
      case "bakery": bakery(ink);break;
      case "barrels": barrels(ink,brand);break;
      case "curtains": curtains(ink,brand);break;
    }
    sign(ink,body,name,brand);
    bumper(ink);
  };
  const cockpit=()=>cab(ink,body,body==="barrels"?"#904329":body==="bakery"?"#e04134":brand);
  chassis(ink,body);
  if(ink.front>0) {cargo();cockpit();}
  else {cockpit();cargo();}
  const texture=spriteFrame(canvas);
  cache.set(key,texture);
  return texture;
}
