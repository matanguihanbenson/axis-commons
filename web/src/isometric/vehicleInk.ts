export type Vertex=[number,number,number];
export const vehicleStep=(angle:number)=>(Math.round(angle*64/(2*Math.PI))%64+64)%64;
const edge="#192b42",tau=2*Math.PI;

// Model space is nose, starboard, height. Project the rotating footprint
// around a fixed road contact point so the body stays upright on bends.
export function vehicleInk(canvas:HTMLCanvasElement,step:number,k:number) {
  const c=canvas.getContext("2d",{willReadFrequently:true})!,{width:W,height:H}=canvas;
  const cs=Math.cos(step*tau/64),sn=Math.sin(step*tau/64);
  function xy(x:number,y:number,z:number) {
    const X=cs*x-sn*y,Y=sn*x+cs*y;
    return [Math.round(W*.5+k*(X-Y)),Math.round(H*.63+k*((X+Y)*.5-z))] as const;
  }
  const port=cs-sn>=0?1:-1;
  const front=cs+sn>=0?1:-1;
  function poly(col:string,points:Vertex[],line=edge){
    c.beginPath();for(const p of points)c.lineTo(...xy(...p));
    c.closePath();c.fillStyle=col;c.fill();if(line){c.strokeStyle=line;c.lineWidth=1.2;c.stroke();}
  }
  function dot(col:string,x:number,y:number,z:number,r:number,h=r){
    c.beginPath();c.ellipse(...xy(x,y,z),r*k,h*k,0,0,tau);c.fillStyle=col;c.fill();
  }
  function line(col:string,w:number,...points:Vertex[]) {
    c.beginPath();for(const p of points)c.lineTo(...xy(...p));c.strokeStyle=col;c.lineWidth=w*k;c.stroke();
  }
  function box(a:number,b:number,y:number,w:number,z:number,h:number,side:string,roof:string,end=side) {
    const near=y+port*w,far=y-port*w,x=front>0?b:a;
    poly(side,[[a,near,z],[b,near,z],[b,near,h],[a,near,h]]);
    poly(end,[[x,near,z],[x,far,z],[x,far,h],[x,near,h]]);
    poly(roof,[[a,near,h],[b,near,h],[b,far,h],[a,far,h]]);
  }
  return {c,cs,sn,k,xy,port,front,poly,dot,line,box};
}
export type VehicleInk=ReturnType<typeof vehicleInk>;
