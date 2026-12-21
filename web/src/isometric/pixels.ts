// WebGL blends premultiplied sprites. Never change the painter's source
// pixels, also used to identify illuminated vehicle windows.
export function copyPremultiplied(src:Uint8ClampedArray,dst:Uint8Array,offset:number) {
  dst.set(src,offset);
  for(let i=0;i<src.length;i+=4) {
    const a=src[i+3];
    if(a===255) continue;
    const j=offset+i;
    dst[j]=Math.round(src[i]*a/255);
    dst[j+1]=Math.round(src[i+1]*a/255);
    dst[j+2]=Math.round(src[i+2]*a/255);
  }
}
