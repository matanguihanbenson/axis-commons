import { spritePages } from "./spritePages.js";
import type { Texture } from "pixi.js";
import { outfitFor, type Outfit } from "./wardrobe.js";

const size=40,ink="#302339",ivory="#fff6d9";
const skinTones=[
  ["#ffcea1","#e69471","#c26d56"],["#efaa7b","#c57555","#954638"],
  ["#c67f54","#a35440","#813937"],["#955842","#713a36","#512c32"]
];
function shade(color:string,amount:number) {
  return "rgb("+[1,3,5].map(i=>Math.round(parseInt(color.slice(i,i+2),16)*amount)).join(",")+")";
}

// One six-step strip per visible facing. Every layer shares a foot anchor,
// including the profile view, winter coat and the rear of a walking pose.
function strip(ctx:CanvasRenderingContext2D,style:Outfit,d:number,outer:string) {
  ctx.clearRect(0,0,size*6,size);
  ctx.imageSmoothingEnabled=false;
  const {accessory:item,hair,accent,body,trousers}=style;
  const [skin,cheek,lip]=skinTones[style.skin];
  const profile=d===2 || d===6,back=d>=3 && d<=5;
  const side=d!==0 && d!==4;
  const rain=outer==="rain",cold=outer==="winter";
  const shirt=rain?["#f4ad29","#f46648","#38b6af","#fabb36"][style.skin]:style.shirt;
  const shadeHair=shade(hair,.67),fold=shade(shirt,.66),denim=shade(trousers,.62);
  const r=(color:string,x:number,y:number,w:number,h:number)=>{
    ctx.fillStyle=color;ctx.fillRect(x,y,w,h);
  };
  // Stepped corners preserve hard pixels even on the smallest accessories.
  const box=(c:string,x:number,y:number,w:number,h:number)=>{
    r(c,x+1,y,w-2,h);r(c,x,y+1,w,h-2);
  };
  for(let frame=0;frame<6;frame++) {
    ctx.save();
    const mirror=d>0 && d<4;
    ctx.translate(size*(frame+Number(mirror)),0);
    if(mirror) ctx.scale(-1,1);
    const stride=[0,2,2,0,-2,-2][frame],bob=stride?1:0;
    const chest=profile?23:side?22:20;
    for(const sign of [1,-1]) {
      const x=20+sign*((profile?1:3)+(side?stride:0));
      const y=(stride*sign<0?(profile?2:1):0);
      box(ink,x-3,28,6,11-y);
      r(sign===1?denim:trousers,x-2,30,4,6-y);
      r("#ffffff33",x-2,31,1,3);
      const toe=x+(side?1:sign);
      box(ink,toe-4,35-y,8,5);
      r(style.shoes??"#784044",toe-3,36-y,6,2);r(ivory,toe-3,38-y,6,1);
      r("#ffc273",toe,36-y,2,1);
    }
    ctx.translate(0,bob);
    const arm=(sign:number)=>{
      const x=20+sign*((profile?1:7)-(side?stride:0));
      const y=22-Math.max(0,sign*stride);
      box(ink,x-3,y,6,10);
      box(shirt,x-2,y+1,4,6);r(fold,x-2,y+5,4,2);
      r(cold?accent:cheek,x-2,y+7,4,2);r(cold?ivory:skin,x-2,y+7,3,1);
    };
    arm(1);
    const apron=item==="apron" && !outer,coat=item==="coat";
    const wide=profile?5:6;
    box(ink,19-wide,19,2*wide+2,coat || outer?15:13);
    r(shirt,20-wide,21,2*wide,coat || outer?12:9);
    r(fold,20-wide,22,2,8);r(fold,20-wide,29,wide*2,2);
    r("#ffffff55",21-wide,22,1,6);
    r("#ffffff40",chest-1,24,1,5);
    if(!back) {
      r(cheek,chest-2,20,4,3);
      r(ivory,chest-3,22,2,2);r(ivory,chest+1,22,2,2);
      if(coat) {r(accent,chest-1,23,3,8);r(ink,chest-3,24,1,4);r(ink,chest-3,27,2,1);}
      if(apron) {
        r(accent,chest-3,22,6,8);r(accent,15,26,11,6);
        r(ivory,chest-2,27,4,1);r("#36284255",chest-2,28,4,2);
      } else for(const y of [25,28]) r(ink,chest,y,1,1);
      if(item==="cap" || item==="cross") r(accent,chest-4,24,3,2);
    } else if(apron) r(accent,14,26,12,1);
    if(item==="bag") {
      for(let i=0;i<9;i++) r(ink,16+i,21+i,2,2);
      box(ink,21,26,8,7);r(accent,22,27,6,5);r(ivory,24,28,2,2);
    }
    if(outer) {
      for(const y of [25,29]) r(fold,15,y,10,1);
      if(rain) r(ivory,14,30,12,2);
      if(!back) r(ivory,chest,23,1,9);
    }
    if(item==="scarf" || cold) {
      box(ink,13,19,14,5);r(accent,14,20,12,3);r(accent,15,22,3,6);
      r(ivory,15,26,3,1);
    }
    arm(-1);
    const long=style.style==null?body==="female":style.style===1,face=profile?26:side?22:20;
    if(long) {
      box(ink,9,9,8,15);box(shadeHair,10,9,6,14);
      r(hair,11,12,2,9);r(accent,10,18,5,2);
    }
    // Hair silhouette, ears, cheek planes, eyes and fringe.
    box(ink,11,5,18,15);box(ink,13,3,14,18);r(ink,15,2,10,2);
    box(shadeHair,12,6,16,13);box(hair,13,5,14,11);r(hair,15,3,10,4);
    if(!back) {
      if(!side) {box(ink,10,13,20,5);r(cheek,11,14,18,3);}
      box(ink,profile?18:side?13:12,9,profile?12:16,12);
      r(ink,face-4,19,profile?6:8,3);
      box(cheek,profile?19:side?14:13,10,profile?10:14,10);
      box(skin,profile?21:side?15:14,10,profile?8:13,9);
      r(skin,face-3,18,profile?5:6,2);
      r(cheek,face-3,20,profile?4:6,1);

      r(lip,face-1,18,2,1);
      if(style.expression===1) {r(ink,face-2,17,1,1);r(ink,face+1,17,1,1);r(ink,face-1,18,2,1);}
      if(style.expression===2) {r("#ff7781",face-5,17,3,1);if(!profile) r("#ff7781",face+3,17,3,1);}
      if(profile) r(cheek,29,15,1,2);
      if(side) {box(ink,16,13,5,5);r(skin,17,14,3,3);r(cheek,18,15,1,2);}
      if(body==="female") r("#ffe594",side?17:12,17,2,2);
      r(hair,13,7,15,3);r(shadeHair,14,9,4,2);
      r(hair,side?21:17,9,3,2);
      if(style.style===2) {
        r(hair,14,7,13,4);r(shadeHair,15,10,3,2);r(hair,20,9,2,4);r(shadeHair,24,10,2,2);
      } else if(!long) {r(hair,14,5,3,8);r(shadeHair,13,9,2,6);}
      else {r(hair,12,9,3,8);r(hair,26,9,2,side?2:7);}
    } else {
      r(shadeHair,14,15,12,5);r(hair,15,8,10,9);
      for(const x of [13,17,22,25]) r("#ffffff22",x,10,1,5);

      if(long) {box(ink,15,12,8,10);box(hair,16,13,6,9);r(accent,16,14,6,2);}
    }
    r("#ffdeb54a",14,6,4,2);r("#ffdeb541",19,5,3,1);
    if(outer || ["brim","cap","helmet","toque","cross"].includes(item)) {
      const hat=outer?shirt:item==="cap"?trousers:["toque","cross"].includes(item)?ivory:accent;
      const brim=item==="brim" && !outer;
      box(ink,11,4,18,5);box(ink,13,1,14,7);
      r(hat,14,2,12,5);r(hat,12,5,16,3);
      r("#ffffff60",15,3,5,1);
      if(cold) {box(ivory,17,-bob,6,4);r(ivory,11,7,18,2);}
      else if(rain) {
        r(hat,11,7,3,11);r(hat,26,7,3,back?11:3);
        if(back) box(hat,12,6,16,13);
      } else if(brim || item==="cap" || item==="helmet") {
        const x=brim?7:side?14:11,w=brim?26:18;
        box(ink,x,7,w,3);r(hat,x+1,8,w-2,1);
        if(brim) r("#af5038",12,6,16,2);
        else if(!back) r(accent,chest-1,4,3,3);
      } else if(item==="toque") {
        for(const x of [11,17,23]) {box(ink,x,0,7,6);box(ivory,x+1,1,5,5);}
        r(ivory,12,5,16,2);
      }
      if(item==="cross" && !back) {
        r("#d92d42",chest-3,4,6,2);r("#d92d42",chest-1,2,2,6);
      }
    }
    // Keep the near eye clear of the ear, fringe and weather hood.
    // Only the straight back view hides the face completely.
    if(back && side) {
      box(ink,23,10,7,10);box(cheek,24,11,5,8);
      r(skin,25,11,4,7);r(cheek,23,14,2,3);
    }
    const eyes=d===4?[]:back || profile?[26]:side?[20,26]:[16,23];
    for(const eye of eyes) {
      r(shadeHair,eye-1,11,4,1);
      r(ivory,eye-1,13,4,4);
      r(ink,eye,13,3,4);
      r("#9f6253",eye+1,16,1,1);r("#fffdee",eye,13,1,1);
      if(body==="female") r(ink,eye-1,12,4,1);
      r("#eb715caa",eye-1,17,3,1);
    }
    ctx.restore();
  }
  return ctx.getImageData(0,0,size*6,size);
}

// The editor shares the live six-frame artist but never allocates GPU
// textures for discarded combinations.
export function previewStrip(look:string,row:number,id="") {
  const canvas=document.createElement("canvas");
  canvas.width=size*6;canvas.height=size;
  strip(canvas.getContext("2d")!,outfitFor(id,look),row,"");
  return canvas;
}

export async function loadDolls() {
  const canvas=document.createElement("canvas");
  canvas.width=size*6;canvas.height=size;
  const ctx=canvas.getContext("2d",{willReadFrequently:true})!;
  const append=spritePages();
  const identities=new Map<string,Outfit>();
  const strips=new Map<string,Texture[]>();
  return (id:string,role:string,row:number,frame:number,outer="")=>{
    const identity=id+"/"+role;
    const key=identity+"/"+outer+"/"+row;
    let poses=strips.get(key);
    if(!poses) {
      let look=identities.get(identity);
      if(!look) identities.set(identity,look=outfitFor(id,role));
      poses=append(strip(ctx,look,row,outer),6);
      // Leave texture lifetime to Pixi where a sprite still references a strip.
      if(strips.size>=1024) strips.delete(strips.keys().next().value!);
      strips.set(key,poses);
    }
    return poses[frame];
  };
}
