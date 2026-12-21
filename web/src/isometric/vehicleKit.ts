import {Texture} from "pixi.js";
import {turnFrame} from "./atlas.js";

type Vertex=[number,number,number];
const cache=new Map<string,Texture>();
const edge="#192b42",silver="#aec1cf",white="#fff7e7",glass="#245368",lemon="#ffca48";
const tau=2*Math.PI;
export function motorPose(textures:Map<string,Texture>,heading:number,model:number,kind?:import("../../../src/world/city/trafficRoutes.js").VehicleKind,door=0) {
  const x=Math.cos(heading),y=Math.sin(heading),vertical=Math.abs(y)>Math.abs(x);
  const dir=(vertical?y:x)<0?-1:1;
  const step=Math.PI/48;
  const angle=Math.round(Math.atan2(dir*(vertical?x:y),dir*(vertical?y:x))/step)*step;
  const key=turnFrame(textures,model,dir<0,angle,kind,Math.round(door*6)/6);
  return {vertical,texture:textures.get(key)!,lit:textures.get(key+"Lit")};
}

// Model space is nose, starboard, height. Keep the vertical axis upright
// and rotate the footprint before projecting it, including the near wheel.
export function transportArt(kind:string,heading:number,paint=0x2173ad,name="") {
  const step=Math.round(heading*64/tau+64)%64;
  const key=[kind,step,paint,name].join(",");
  const hit=cache.get(key);
  if(hit) return hit;
  const bike=kind==="motorbike"||kind==="cycle",rail=kind==="metro",lorry=kind==="truck";
  const jet=kind==="jet",heli=kind==="helicopter",plane=jet||heli||kind==="flight";
  const W=bike?120:plane?368:216,H=Math.round(W*.8);
  const canvas=document.createElement("canvas");canvas.width=W;canvas.height=H;
  const c=canvas.getContext("2d")!,color="#"+paint.toString(16).padStart(6,"0");
  const cs=Math.cos(step*tau/64),sn=Math.sin(step*tau/64);
  const k=W/(plane?390:bike?170:237);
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
  if(bike){
    const pedal=kind==="cycle";
    for(const x of [-39,39]){
      for(const [radius,fill] of [[17,edge],[12,silver],[9,pedal?"#b7d3cb":"#405065"],[4,edge]] as const) {
        const p:Vertex[]=[];
        for(let n=0;n<20;n++) p.push([x+radius*Math.cos(tau*n/20),port*3,17+radius*Math.sin(tau*n/20)]);
        poly(fill,p,"");
      }
    }
    line(edge,7,[-39,0,17],[-15,0,39],[23,0,36],[39,0,17]);
    line(color,4,[-39,0,17],[0,0,14],[23,0,36],[26,0,47]);
    if(!pedal) {
      box(-30,19,0,9,19,35,color,silver);
      box(-45,-27,0,11,32,46,edge,color);
      box(22,32,0,8,28,46,color,glass);
    }
    line(edge,8,[-23,0,38],[2,0,38]);
    line("#34486e",11,[-10,port*8,38],[10,port*12,24],[1,port*15,10]);
    line(edge,7,[0,port*15,9],[12,port*15,9]);
    box(-17,3,0,10,38,64,pedal?"#e25c3a":color,white);
    line(white,5,[-16,port*10,51],[3,port*10,51]);
    line(edge,8,[0,port*9,58],[10,port*14,45],[25,port*8,46]);
    dot("#cb835c",25,port*9,46,4);dot(edge,0,0,73,17,16);
    dot(pedal?lemon:white,0,0,75,15,13);dot(glass,7,0,73,10,7);
    dot(front>0?"#fff893":"#ea4342",front>0?33:-45,0,38,4);
  } else if(plane) {
    const nose=heli?65:121,tail=heli?-53:-113;
    function wing(s:number) {
      const span=jet?89:113;
      poly("#c1d7df",[[42,0,24],[-29,s*span,29],[-52,s*span,29],[-25,0,22]]);
      line(white,3,[38,0,25],[-32,s*span,30]);
      line(color,5,[-31,s*span,29],[-48,s*span,29],[-55,s*span,40]);
      for(let k=0;k<10;k++) {
        const ring=(x:number,j:number,r=10):Vertex=>[x,s*53+port*r*Math.cos(j*.46-1.56),18+r*Math.sin(j*.46-1.56)];
        poly([edge,silver,silver,color,color,color,"#5697bc",white,white,silver][k],
          [ring(-3,k,7),ring(36,k),ring(36,k+1),ring(-3,k+1,7)],"");
        line(silver,2,ring(36,k),ring(36,k+1));
      }
      const inlet=front>0?36:-3;
      dot(edge,inlet,s*53,18,7,9);dot("#496172",inlet,s*53,18,5,6);dot(silver,inlet,s*53,18,2);
      line("#94adb9",1,[-26,0,29],[-52,s*span,31]);
      dot(s>0?"#59f59d":"#ff5a53",-33,s*span,31,3);
    }
    if(!heli) wing(-port);
    if(!heli) for(const s of [-1,1]) poly("#cddde3",[[-76,0,38],[-115,s*42,40],[-128,s*44,42],[-111,0,40]]);
    if(heli) box(-124,-37,0,4,27,36,color,silver);
    const contour=[tail,tail+24,-4,nose-30,nose-11,nose];
    const radius=heli?[5,22,28,25,17,3]:[3,14,17,17,12,2];
    const z=(i:number)=>i===0?40:31;
    for(let i=1;i<contour.length;i++){
      const vertex=(j:number,t:number):Vertex=>[contour[j],port*radius[j]*Math.cos(t),z(j)+radius[j]*Math.sin(t)];
      const bands=[-1.57,-.56,-.34,.42,1.58,2.22];
      for(let n=1;n<bands.length;n++){
        const a=bands[n-1],b=bands[n];
        poly([silver,color,white,"#fffef7","#dae4ec"][n-1],[vertex(i-1,a),vertex(i,a),vertex(i,b),vertex(i-1,b)],"");
      }
      line(edge,1.2,vertex(i-1,-1.57),vertex(i,-1.57));
    }
    for(let x=tail+41;x<nose-32;x+=jet?15:10)dot(glass,x,port*(heli?24:16),34,3,4);
    poly(glass,[[nose-33,port*14,42],[nose-18,port*11,43],[nose-5,0,36],[nose-14,port*12,34],[nose-32,port*16,35]]);
    poly(color,[[tail,0,38],[tail-12,0,82],[tail+7,0,79],[tail+39,0,41]]);
    line(lemon,5,[tail-6,0,66],[tail+10,0,60],[tail,0,52]);
    if(!heli) {
      for(const x of [tail+34,nose-40]) {
        const b=port*16;
        line(silver,1.5,[x,b,22],[x,b,42],[x+6,b,42],[x+6,b,22],[x,b,22]);
        dot(lemon,x+3,b,32,1.7);
      }
      line("#7695a9",1,[nose-23,port*13,41],[nose-20,port*13,34]);
      wing(port);
    }
    else {
      line(edge,6,[0,0,50],[0,0,79]);
      line(edge,4,[-110,10,80],[110,-10,80]);line(edge,4,[-10,-110,80],[10,110,80]);
      for(const s of [-1,1]) line(edge,4,[-36,15*s,10],[38,15*s,10],[45,15*s,18]);
    }
    dot("#ff5741",0,0,49,3);
  } else {
    const half=rail?87:73,w=rail?18:17;
    box(-half,half,0,w,7,15,edge,silver);
    for(const x of [-half+13,-half+30,half-14]) {
      dot(edge,x,port*w,9,9,11);dot(silver,x,port*w,9,5);dot(edge,x,port*w,9,2);
    }
    if(rail) {
      box(-half,half,0,w,15,54,white,"#d9e1e8",color);
      box(-58,58,0,12,55,59,silver,"#b5c1cb");
      for(let i=0;i<14;i++) {
        const a=-82+i*12,y=port*w;
        poly(glass,[[a,y,35],[a+10,y,35],[a+10,y,49],[a,y,49]]);
        if(i%4===1) line(edge,1,[a,y,17],[a,y,49]);
      }
      line(color,7,[-half,port*w,27],[half,port*w,27]);
    } else {
      box(-half,28,0,w,15,64,color,white,white);
      line(lemon,5,[-half,port*w,22],[28,port*w,22]);
      for(const x of [-70,23])line(white,2,[x,port*w,17],[x,port*w,63]);
      const base=xy(-20,port*w,40);
      c.save();c.setTransform(Math.abs(cs-sn)*k,(cs+sn)*port*k*.5,0,k,...base);
      c.font="900 14px system-ui";c.fillStyle=white;c.textAlign="center";c.fillText(name,0,1,85);
      c.restore();
      box(30,72,0,w-1,14,47,white,color);
      box(43,69,0,w,31,44,glass,silver);
      dot(white,53,port*w,24,4);
    }
    for(const side of [-1,1]) dot(front>0?"#fff4b2":"#ff533f",front*half,side*11,20,3);
  }
  const texture=Texture.from(canvas,true);
  texture.source.scaleMode="nearest";cache.set(key,texture);return texture;
}
