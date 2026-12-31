import { poseCanvas } from "./spritePages.js";
import {decorate} from "../pixelGoods.js";
import type { loadDolls } from "./dolls.js";
import {Sprite,Texture} from "pixi.js";
import {fixtures,threshold,units,type Interior} from "../../../src/world/city/properties.js";

// Paint at half resolution so the door, furniture and floor share a pixel grid.
export function suiteArt(state:Interior,key:number|undefined,dim:boolean,night:boolean,dolls:Awaited<ReturnType<typeof loadDolls>>,layout:(string|null)[]=[]) {
  const {b,floor,unit}=state;
  const inn=b.kind==="hotel",hall=floor>0 && !unit;
  const canvas=document.createElement("canvas");
  canvas.width=360;canvas.height=264;
  const c=canvas.getContext("2d")!;
  const ink="#231d36",wood="#834334",edge="#522f32",honey="#e09250",gold="#ffcb6a",cream="#fff1c4";
  const schemes=[
    ["#511f42","#9b3652","#db6370"],["#173746","#196361","#45ab92"],
    ["#362951","#5b498e","#a57dd1"],["#263152","#275282","#61a6d0"]
  ];
  const [dark,cloth,trim]=schemes[unit?(unit%4+(inn?2:3))%4:inn?0:1];
  function box(x:number,y:number,w:number,h:number,color:string) {
    c.fillStyle=color;c.fillRect(x,y,w,h);
  }
  function panel(x:number,y:number,w:number,h:number,color:string,border=ink) {
    box(x,y,w,h,border);box(x+1,y+1,w-2,h-2,color);
  }
  function text(s:string,x:number,y:number,size=8,color=cream) {
    c.font="bold "+size+"px monospace";c.textAlign="center";c.fillStyle=color;c.fillText(s,x,y);
  }
  function glow(x:number,y:number,size:number,color="#ffb64685") {
    const g=c.createRadialGradient(x,y,0,x,y,size);
    g.addColorStop(0,color);g.addColorStop(1,"#ff913400");c.fillStyle=g;
    c.fillRect(x-size,y-size,size*2,size*2);
  }
  function rug(x:number,y:number,w:number,h:number) {
    panel(x,y,w,h,cloth,edge);panel(x+3,y+3,w-6,h-6,dark,gold);
    panel(x+6,y+6,w-12,h-12,cloth,trim);
    for(let u=x+12;u<x+w-8;u+=12) for(let v=y+12;v<y+h-7;v+=12) {
      box(u,v-1,1,3,trim);box(u-1,v,3,1,trim);
    }
  }
  function lamp(x:number,y:number) {
    box(x-1,y-2,3,6,honey);panel(x-5,y-8,11,9,cream,wood);box(x-3,y-7,5,6,"#fffedf");
    if(!dim) glow(x,y,28);
  }
  function windowAt(x:number) {
    panel(x,4,54,24,night?"#234277":"#82cfe9",edge);
    for(let i=0;i<8;i++) {
      const height=5+((i*71+x)%11);
      box(x+i*6+2,25-height,6,height,night?"#161f45":"#598da4");
      for(let h=3;h<height;h+=4) box(x+i*6+4,24-h,2,2,night?gold:"#acd8de");
    }
    for(const u of [0,25,51]) box(x+u,4,3,22,honey);
    box(x-2,26,58,3,cream);
    for(const u of [-3,48]) {box(x+u,2,9,24,cloth);box(x+u+2,3,2,23,trim);box(x+u,15,9,2,gold);}
  }
  function door(x:number,y:number,num:number) {
    const mine=num===key;
    box(x-18,y-47,37,48,ink);
    panel(x-16,y-46,33,46,honey,wood);panel(x-13,y-43,27,43,wood);
    panel(x-10,y-40,21,17,edge,honey);panel(x-10,y-20,21,16,wood,edge);
    text(String(num),x,y-28,9,mine?"#94ffcc":gold);
    box(x+8,y-20,2,5,gold);
    box(x-15,y,30,4,mine?"#77edc1":honey);
    lamp(x-25,y-19);
    if(mine) {panel(x-21,y+6,43,12,ink,"#83edbb");text("YOUR KEY",x,y+15,7,"#90ffca");}
  }
  box(0,0,360,264,ink);
  const top=hall?72:24;
  for(let y=top;y<240;y+=12) for(let x=24;x<336;x+=12) {
    const pattern=(x/12+y/12)%2;
    if(unit || !inn) {
      box(x,y,12,12,pattern?"#cf885b":"#da9460");
      box(x,y,12,1,"#b57350");box(x,y+1,12,1,"#e8a875");
      box(x+2,y+5,6,1,"#c98459");if((x/12+y/6)%3===0) box(x,y,1,12,"#aa674b");
    } else {
      box(x,y,12,12,pattern?"#d8b68f":"#eaccaa");
      box(x,y,12,1,"#fce1c3");box(x,y,1,12,"#caa384");
      box(x+1,y+1,2,2,"#c08e6c");
    }
  }
  for(const x of [4,336]) {
    panel(x,4,20,253,wood);box(x+2,7,4,248,honey);
    for(let y=12;y<=234;y+=21) panel(x+7,y,11,17,edge,honey);
  }
  panel(6,2,348,top+2,dark,ink);
  for(let x=9;x<349;x+=6) box(x,5,1,top-4,cloth);
  box(7,top-3,346,3,gold);box(24,top,312,4,"#451f322b");
  panel(8,240,344,21,dark,ink);box(9,241,342,2,honey);
  if(hall) {
    rug(26,107,308,49);
    for(const n of units(floor)) door(threshold(n).x*24+12,72,n);
    panel(14,27,50,23,ink,gold);text("F"+floor,39,44,14);
    panel(51,48,23,17,edge,gold);box(54,51,17,11,"#53989c");box(58,54,5,4,cream);
    text(inn?"B A Y   H O T E L":"G A R D E N   F L A T S",180,255,9);
  } else {
    windowAt(46);windowAt(259);
    if(unit) {
      rug(164,99,111,69);rug(34,133,98,23);
      panel(196,5,45,15,dark,gold);text(String(unit),218,16,9);
    } else {
      rug(133,96,94,143);rug(38,141,92,81);rug(232,141,92,81);
      panel(114,4,132,18,ink,gold);
      text(inn?"B A Y   H O T E L":"G A R D E N   F L A T S",180,16,9);
    }
    panel(149,236,62,25,ink,gold);text(unit?"HALL ↓":"STREET ↓",180,252,9);
    for(const x of [145,212]) lamp(x,244);
  }
  if(!unit) {
    panel(1,101,25,61,ink,honey);
    for(const y of [105,132]) {
      panel(3,y,20,27,"#7e8b9c",ink);box(6,y+1,4,25,"#cfdecd");box(18,y+1,3,25,"#4f5371");
    }
    panel(5,90,33,13,ink,gold);text("LIFT",21,100,8);
    for(const y of [112,148]) box(23,y,3,4,"#66ffc1");
  }
  if(unit && !inn) decorate(c,layout,true);
  for(const item of fixtures(state)) {
    if(unit && !inn && item.kind==="sofa" && layout[5]) continue;
    const x=item.x*24,y=item.y*24,w=item.w*24,h=item.h*24;
    box(x+3,y+h-7,w-3,9,"#461d3750");
    switch(item.kind) {
      case "pot":
        panel(x+5,y+9,14,14,wood);box(x+6,y+11,12,3,gold);
        for(let i=0;i<9;i++) {
          const u=x+1+(i*13)%15,v=y-5+(i*5)%14;
          panel(u,v,8,9,i%2?"#5fba70":"#318365","#224546");box(u+1,v+1,4,2,"#a9df6a");
        }
        break;
      case "lamp": panel(x+6,y+12,13,8,wood);box(x+11,y,3,17,edge);lamp(x+12,y+3);break;
      case "sofa":
        panel(x+1,y-6,w-2,28,dark);box(x+3,y-4,w-6,9,trim);
        for(let u=6;u<w-8;u+=20) panel(x+u,y+5,20,12,cloth,dark);
        for(const u of [2,w-7]) panel(x+u,y,6,19,trim,dark);
        for(const u of [8,w-17]) panel(x+u,y-2,9,9,gold,edge);
        break;
      case "table": case "work":
        panel(x+1,y+1,w-2,19,edge);panel(x+1,y-2,w-2,18,honey,wood);
        panel(x+5,y+2,10,9,cream,wood);box(x+7,y+5,6,2,cloth);
        panel(x+w-10,y+3,6,7,cream);box(x+w-9,y+4,4,3,wood);break;
      case "counter":
        panel(x,y+16,w,30,wood);box(x+3,y+33,w-6,3,honey);
        panel(x-2,y+14,w+4,16,inn?cream:honey,edge);
        panel(x+7,y+9,22,14,ink);box(x+9,y+11,18,9,"#47819b");
        panel(x+80,y+17,16,10,cream,wood);lamp(x+108,y+18);
        {
          const clerk=dolls("desk/"+b.id,inn?"waiter":"cashier",0,0);
          const frame=clerk.frame;
          c.imageSmoothingEnabled=false;
          c.drawImage(poseCanvas(clerk),0,0,frame.width,26,x+40,y-12,40,26);
        }
        panel(x+33,y+30,54,15,dark,gold);text(inn?"CHECK IN":"LEASING",x+60,y+41,8);break;
      case "bed":
        panel(x,y-8,w,h+6,wood);panel(x+3,y-5,w-6,h-2,cream,edge);
        for(const u of [6,39]) panel(x+u,y,26,15,"#fff7da","#d4a87a");
        panel(x+3,y+19,w-6,h-27,cloth,dark);box(x+4,y+22,w-8,4,trim);
        box(x+4,y+50,w-8,5,gold);
        for(let i=0;i<5;i++) for(let j=0;j<2;j++) {
          const u=x+11+i*12,v=y+32+j*10;
          box(u-1,v,3,1,trim);box(u,v-1,1,3,trim);
        }
        break;
      case "wardrobe":case "shelf":
        panel(x,y-7,w,h+5,wood);box(x+2,y-6,w-4,4,honey);
        if(item.kind==="wardrobe") {
          for(const i of [2,12]) {panel(x+i,y,10,41,edge,honey);box(x+i+4,y+19,2,4,gold);}
        } else for(let u=4;u<w-5;u+=5) box(x+u,y+3,4,13,[gold,trim,cream,"#c85a4c"][u%4]);
        break;
      case "tv":panel(x,y,w,18,wood);panel(x+3,y-10,w-6,24,ink);box(x+5,y-8,w-10,20,"#334565");box(x+9,y-4,22,2,"#567b99");break;
      case "kitchen":
        panel(x,y,w,h,wood);panel(x,y,w,22,cream);
        panel(x+6,y+4,25,14,"#779aa3");
        for(const u of [43,55]) for(const v of [4,12]) panel(x+u,y+v,8,7,"#6d5260");
        for(let u=3;u<w;u+=23) panel(x+u,y+24,20,19,honey,edge);
        break;
      case "bags":
        for(const u of [4,25]) {panel(x+u+5,y-6,9,10,honey);panel(x+u,y,19,20,u===4?cloth:wood);box(x+u+4,y+1,3,18,gold);}
    }
  }
  if(unit && !inn) decorate(c,layout,false);
  if(dim || night) {
    box(0,0,360,264,dim?"#101339a8":"#30173321");
    if(!dim) for(const p of fixtures(state)) if(p.kind==="lamp") glow(p.x*24+12,p.y*24,43);
  }
  const texture=Texture.from(canvas);
  texture.source.scaleMode="nearest";
  const sprite=new Sprite(texture);
  sprite.scale.set(2);
  return sprite;
}
