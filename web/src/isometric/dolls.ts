import { Rectangle, Texture } from "pixi.js";
import { outfitFor, type Outfit } from "./wardrobe.js";

const size = 40;
const ink = "#352539";
const rgb = (hex:string) => [1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));

async function base(body:string) {
  const image = new Image();
  image.src = "/assets/characters/"+body+"/base/walk/axis-commons-"+body+"-base-walk.png";
  await image.decode();
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d",{willReadFrequently:true})!;
  return Array.from({length:48}, (_,i)=>{
    const w = image.width/6, h = image.height/8;
    ctx.clearRect(0,0,size,size);
    ctx.drawImage(image,(i%6)*w,Math.floor(i/6)*h,w,h,2,2,36,36);
    return ctx.getImageData(0,0,size,size).data;
  });
}

// Build the outfit atlas once, using the base's alpha and shading as a moving mask.
// Each frame keeps the same footprint and foot anchor, including diagonals.
function dress(baseFrames:Uint8ClampedArray[], style:Outfit, outer:string) {
  const canvas = document.createElement("canvas");
  canvas.width = 6*size;
  canvas.height = 8*size;
  const ctx = canvas.getContext("2d",{willReadFrequently:true})!;
  const cold=outer==="winter",rain=outer==="rain";
  const coat=cold?style.shirt:["#e7a223","#ea5940","#2ca8aa","#eef159"][style.skin];
  const shirt = rgb(outer?coat:style.shirt), pants = rgb(style.trousers);
  const hair = rgb(style.hair), trim = rgb(style.accent);
  const skin = [[255,204,159],[229,158,111],[186,119,80],[150,87,67]][style.skin];
  for (let d=0;d<8;d++) for (let f=0;f<6;f++) {
    const x = f*size, y = d*size;
    const pixels = ctx.createImageData(size,size);
    const data = pixels.data;
    data.set(baseFrames[d*6+f]);
    const face = d===0 || d===4 ? 0 : d<4 ? -1 : 1;
    const back = d>=3 && d<=5;
    const front = 20+face*(d===2||d===6?4:2);
    for (let j=0;j<size;j++) for (let i=0;i<size;i++) {
      const k = (j*size+i)*4;
      if (data[k+3]<132) { data[k+3]=0; continue; }
      data[k+3]=255;
      const light = data[k]*.55+data[k+1]*.35+data[k+2]*.1;
      let color = skin;
      if (j<=9 || (back&&j<=15) || (j<=13 && Math.abs(i-20)>5)) color = hair;
      else if (j>=16 && j<=25) {
        const hand = j>=22 && Math.abs(i-20)>5 && data[k]-data[k+2]>25;
        if (!hand) {
          color = shirt;
          if (style.accessory==="apron" && (j>21 || Math.abs(i-front)<3)) color=trim;
          if (style.accessory==="bag" && Math.abs(i-14-(j-15))<2) color=trim;
          if (style.accessory==="coat" && Math.abs(i-front)<2 && !back) color=trim;
          if (style.accessory==="scarf" && j<=18) color=trim;
          if (style.accessory==="cross" && (j===22 || j===23)) color=trim;
        }
      } else if (j>=26) color = j>34 ? [71,47,55] : pants;
      const shade = light<68 ? .35 : light<135 ? .68 : light<186 ? .88 : 1;
      for (let n=0;n<3;n++) data[k+n]=Math.round(color[n]*shade);
    }
    ctx.putImageData(pixels,x,y);
    const rect = (color:string, a:number,b:number,w:number,h:number) => {
      ctx.fillStyle=color;
      ctx.fillRect(x+a,y+b,w,h);
    };
    rect(ink,15,2,10,2);
    rect(style.hair,14,4,12,4);
    rect(style.hair,15,3,10,1);
    rect("#ffffff38",16,4,5,1);
    if (!back) {
      const eyes=d===2 || d===6 ? [front-1] : [front-3,front+1];
      for (const eye of eyes) {
        rect(ink,eye,10,2,3);
        rect("#fff8d6",eye,10,1,1);
      }
      rect("#823735",front-1,14,2,1);
    }
    if (style.body==="female") {
      rect(style.hair,face>0?12:25,7,3,9);
      rect(style.hair,face>0?11:26,13,3,5);
    }
    if (["brim","helmet","cap","toque"].includes(style.accessory)) {
      const hat = style.accessory==="cap" ? style.trousers : style.accessory==="toque" ? "#fffcec" : style.accent;
      rect(ink,13,4,14,4);
      rect(ink,15,1,10,4);
      rect(hat,14,4,12,3);
      rect(hat,16,2,8,3);
      const brim = style.accessory==="brim";
      rect(ink,brim?10:13+face*2,7,brim?20:14,2);
      rect(hat,brim?11:14+face*2,7,brim?18:12,1);
      rect(style.accent,front-1,4,3,2);
    }
    if (style.accessory==="cross") {
      rect(ink,12,4,16,5);
      rect("#fff9de",13,4,14,4);
      rect("#fff9de",15,2,10,4);
      rect("#d93637",front-2,5,5,1);
      rect("#d93637",front,3,1,5);
    }
    if (outer) {
      const bob=[0,1,0,0,1,0][f];
      // The same facing and stride drive the hood and the coat hem.
      rect(ink,12,6+bob,16,3);
      rect(ink,14,2+bob,12,5);
      rect(coat,15,3+bob,10,4);
      rect(coat,13,6+bob,14,2);
      if(cold) {
        rect("#fff5cc",18,bob,4,3);
        rect("#fff5cc",13,6+bob,14,2);
        rect(ink,13,17,14,11);
        rect(coat,14,17,12,10);
        rect(style.accent,13,16,14,3);
        rect(style.accent,face<0?14:23,18,2,6);
        for(const h of [21,25]) rect("#33192955",14,h,12,1);
      } else if(rain) {
        rect(coat,12,7+bob,2,9);
        rect(coat,26,7+bob,2,9);
        if(back) rect(coat,14,6+bob,12,10);
        rect(ink,12,24,16,4);
        rect(coat,13,22,14,5);
        rect("#fff8af",13,25,14,1);
      }
      if(!back) rect("#fcdfb0",front,18,1,9);
      if(style.accessory==="cross") {
        rect("#ef4548",18,4+bob,5,1);
        rect("#ef4548",20,2+bob,1,5);
      }
    }
  }
  const source = Texture.from(canvas).source;
  source.scaleMode="nearest";
  return Array.from({length:48},(_,i)=>new Texture({
    source,frame:new Rectangle((i%6)*size,Math.floor(i/6)*size,size,size)
  }));
}

export async function loadDolls() {
  const [female,male] = await Promise.all([base("female"),base("male")]);
  const bases = {female,male};
  const cache = new Map<string,Texture[]>();
  return (id:string,role:string,row:number,frame:number,outer='') => {
    const style=outfitFor(id,role);
    const key=JSON.stringify([style,outer]);
    let atlas = cache.get(key);
    if (!atlas) {
      atlas = dress(bases[style.body],style,outer);
      cache.set(key,atlas);
    }
    return atlas[row*6+frame];
  };
}
