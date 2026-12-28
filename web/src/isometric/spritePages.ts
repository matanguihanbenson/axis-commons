import { BufferImageSource, Rectangle, Texture } from "pixi.js";
import { copyPremultiplied } from "./pixels.js";

// Append complete rows. A later facing must never replace a texture that a
// visible actor still references, even after the pose cache has evicted it.
export function spritePages() {
  let source:BufferImageSource|undefined;
  let y=0;
  return ({width,height,data}:ImageData,count=1)=>{
    if(!source || source.width!==width || y+height>source.height) {
      y=0;
      const rows=Math.floor(1536/height)*height;
      source=new BufferImageSource({width,height:rows,format:"rgba8unorm",
        resource:new Uint8Array(width*rows*4),alphaMode:"premultiplied-alpha"});
      source.scaleMode="nearest";
    }
    const offset=y*width;
    copyPremultiplied(data,source.resource as Uint8Array,offset*4);
    source.update(offset,offset+width*height);
    const w=width/count;
    const page=source,top=y;
    y+=height;
    return Array.from({length:count},(_,i)=>new Texture({source:page,frame:new Rectangle(i*w,top,w,height)}));
  };
}

// Keep small procedurally drawn orientations in the same GPU pages as
// other sprites. Holding a backing canvas for every turn or tail beat
// forces the browser to retain hundreds of separate drawing surfaces.
const pages=new Map<number,ReturnType<typeof spritePages>>();
export function spriteFrame(canvas:HTMLCanvasElement) {
  const {width,height}=canvas;
  const key=width*65536+height;
  let append=pages.get(key);
  if(!append) pages.set(key,append=spritePages());
  return append(canvas.getContext("2d")!.getImageData(0,0,width,height))[0];
}

// The portrait and reception desk are 2D canvases. Read just the selected
// pose from CPU memory, without asking WebGL to read back a rendered frame.
export function poseCanvas(t:Texture) {
  const {x,y,width,height}=t.frame, stride=t.source.width;
  const canvas=document.createElement("canvas");
  canvas.width=width;canvas.height=height;
  const ctx=canvas.getContext("2d")!,image=ctx.createImageData(width,height);
  const pixels=t.source.resource as Uint8Array;
  for(let row=0;row<height;row++) {
    const start=((y+row)*stride+x)*4;
    image.data.set(pixels.subarray(start,start+width*4),row*width*4);
  }
  for(let i=0;i<image.data.length;i+=4) {
    const a=image.data[i+3];
    if(a && a<255) for(let k=0;k<3;k++) image.data[i+k]*=255/a;
  }
  ctx.putImageData(image,0,0);
  return canvas;
}
