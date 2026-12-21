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
export function motorArt(model:number,back:boolean,yaw=0) {
  const canvas=document.createElement("canvas");
  canvas.width=80; canvas.height=64;
  const ctx=canvas.getContext("2d")!;
  const ink="#221f39",sign=back?-1:1;
  const style=model%models.length;
  const [rear,nose,high,length]=[
    [-19,9,22,22],[-14,10,21,24],[-21,11,23,25],[-20,10,26,24],
    [-12,10,19,23],[-22,14,27,25],[-4,10,24,25],[-15,9,22,19]
  ][style];
  const paint=paintFor(model);
  // Rotate about the axles before projecting. A wheel follows a circle in
  // the street plane while all vertical edges stay vertical on screen.
  const {along,across}=axes(yaw);
  const point=(x:number,y:number,z:number):[number,number]=>[
    Math.round(40+sign*x*along-y*across),Math.round(45+(sign*x*across+y*along)*.5-z)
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
  if(style===6) top(-length+3,15,14,"#625762");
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
  for(const y of [-9,4]) front(y,9,5,3,back?"#ff4834":"#fffbd9");
  front(-4,6,8,3,back?"#fffad4":ink);
  for(const x of [5-length,length-6]) {
    const [u,v]=point(x,10,5);
    for(const [radius,color] of [[4.6,ink],[2.8,"#aab6bf"],[1.3,"#535572"]] as const) {
      ctx.fillStyle=color;ctx.beginPath();ctx.ellipse(u,v,radius*Math.max(.25,.82*along),radius,.3*across,0,Math.PI*2);ctx.fill();
    }
  }
  return canvas;
}

// Paint the windows and roof trim in the existing sprite grid. No light
// can spill into the transparent part of a building or onto a passerby.
export function exposure(source:ImageData, snow:boolean, motor:boolean,name="",pattern=0) {
  const {width:w,height:h,data}=source;
  const canvas=document.createElement("canvas");
  canvas.width=w; canvas.height=h;
  const ctx=canvas.getContext("2d")!;
  const mask=ctx.createImageData(w,h),out=mask.data;
  const rooms=["apartment","hotel","house","hospital","office","mall"].includes(name);
  const shop=["books","clinic","mart","dessert","arcade","florist","post","bakery","kape","cinema"].includes(name);
  for(let x=0;x<w;x++) {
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
        const glass=b>=r+14 && g>=r+9 && g>=56 && b>=75 && g>b*.59;
        const pane=glass && y>h*(motor?.12:rooms?.18:.24) && y<h*(motor?.65:.92);
        const sign=shop && y>h*.26 && y<h*.7 && Math.max(r,g,b)>168 && Math.max(r,g,b)-Math.min(r,g,b)>74;
        const warm=!motor && r>148 && g>85 && r-b>65 && y>h*.49;
        if(!pane && !warm && !sign) continue;
        if(pane) {
          const floor=Math.floor((y+Math.abs(x-w*.5)*.4)/14);
          const index=(Math.floor(x/10)*11+floor*7+pattern*3)%13;
          if(rooms && name!=="apartment" && index<(name==="office"?3:2)) continue;
          const cool=(rooms && index%4===0) || name==="clinic" || name==="hospital";
          const intensity=Math.min(1,.42+g/385);
          out.set(cool?[147,226,255,220]:[255*intensity,(index%3?194:225)*intensity,
            (index%3?94:142)*intensity,motor?230:224],i);
        } else if(sign) {
          out.set([1.22*r+14,1.22*g+10,1.22*b+12,176],i);
        } else out.set([255,Math.min(245,g*1.26),b+29,shop?155:111],i);
      }
    }
  }
  ctx.putImageData(mask,0,0);
  return canvas;
}
