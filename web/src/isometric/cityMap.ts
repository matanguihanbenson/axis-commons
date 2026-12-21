import {DISTRICTS,DISTRICT_COLUMNS,DISTRICT_SIZE,STATIONS,TOWN_SQUARE_WIDTH as width,TOWN_SQUARE_HEIGHT as size,COAST_START,BOULEVARDS,TOWN_SQUARE_ROADS,
  TOWN_SQUARE_BUILDING_FOOTPRINTS,scenery,townSquareTiles} from "../../../src/world/townSquareLayout.js";
import {trackAt,trackLength} from "../../../src/world/city/railPath.js";
import type {Point} from "../../../src/protocol.js";

const ink="#182d40",cream="#fff5d4";
function streets(detail:boolean) {
  const base=document.createElement("canvas");
  base.width=width*4;base.height=size*4;
  const ctx=base.getContext("2d")!;
  ctx.scale(4,4);
  const colors:Record<string,string>={sand:"#ffebba",water:"#61b8c5",grass:"#96ca82",sidewalk:"#f4ddb5",building:"#e9bd8b",
    crosswalk:"#fcedd2",asphalt:"#faf1d3",boardwalk:"#d29365",road:"#fff1cc",park:"#91c87a"};
  const districts=["#c4dbab","#e2c9ac","#9ec9a1","#ebcdc3","#b0cdd5",
    "#aed29d","#b4cbb0","#e8d2b2","#cbd99d","#add4cf"];
  for(let i=0;i<DISTRICTS.length;i++) {
    ctx.fillStyle=districts[(i+Math.floor(i/10)*3)%districts.length];
    ctx.fillRect(i%5*72,Math.floor(i/5)*72,72,72);
  }
  if(!detail) {
    for(const weight of [4.6,3.2]) {
      ctx.fillStyle=weight>4?"#9a8a7444":"#fff7de";
      for(const x of BOULEVARDS) ctx.fillRect(x+.5-weight/2,0,weight,COAST_START);
      for(const road of TOWN_SQUARE_ROADS) ctx.fillRect(0,road.startY+1.5-weight/2,width,weight);
    }
    ctx.fillStyle="#ffe8aa";ctx.fillRect(0,COAST_START,width,16);
    ctx.fillStyle="#53c2c1";ctx.fillRect(0,size-5,width,5);
    ctx.fillStyle="#358da6";ctx.fillRect(0,size-3,width,3);
  }
  townSquareTiles.forEach((row,y)=>row.forEach((kind,x)=>{
    if(!detail && kind!=="water" && kind!=="plaza") return;
    ctx.fillStyle=colors[kind]??"#e3d2a7";
    ctx.fillRect(x,y,1,1);
  }));
  for(const b of TOWN_SQUARE_BUILDING_FOOTPRINTS) {
    if(!detail) {
      ctx.fillStyle="#6346581c";ctx.fillRect(b.x,b.y,3,3);
      continue;
    }
    ctx.fillStyle="#af876e";ctx.fillRect(b.x,b.y+.5,3,3);
    ctx.fillStyle=b.sprite==="apartment"?"#6398a6":b.sprite==="hotel"?"#997db0":"#d49467";
    ctx.fillRect(b.x,b.y,3,3);
  }
  for(const p of scenery) if(["pink","palm","tree"].includes(p.sprite)) {
    ctx.fillStyle=p.sprite==="pink"?"#eb9588":"#5caa71";
    ctx.fillRect(p.x-.5,p.y-.5,1.5,1.5);
  }
  ctx.beginPath();
  for(let d=0;d<=trackLength;d+=1) {
    const p=trackAt(d);
    ctx.lineTo(p.x,p.y);
  }
  ctx.closePath();
  ctx.lineWidth=detail?1.25:1.6;ctx.strokeStyle="#256c74";ctx.stroke();
  ctx.setLineDash([1,2]);ctx.lineWidth=.6;ctx.strokeStyle=cream;ctx.stroke();
  for(const p of STATIONS) {
    ctx.fillStyle="#2c5c71";ctx.fillRect(p.x-4,p.y-2,4,4);
    ctx.fillStyle=cream;ctx.fillRect(p.x-3,p.y-1,2,2);
  }
  return base;
}

export type Markers={me:Point;driver?:Point;path?:Point[];curb?:Point;pin?:Point};
export function mapArt() {
  const overview=streets(false);
  let local:HTMLCanvasElement|undefined;
  function paint(canvas:HTMLCanvasElement,points:Markers,mode:"mini"|"city"|"near") {
    const {me,driver,curb,pin}=points;
    const ctx=canvas.getContext("2d")!,w=canvas.width,h=canvas.height;
    let scale=w/size,left=(width-size)*scale/2,top=0;
    const targets=[me,driver,curb,driver && curb?undefined:pin].filter((p):p is Point=>!!p);
    if(mode==="near") {
      const xs=targets.map(p=>p.x),ys=targets.map(p=>p.y);
      const x=Math.min(...xs),y=Math.min(...ys),dx=Math.max(...xs)-x,dy=Math.max(...ys)-y;
      scale=Math.min(w/(dx*1.26+20),h/(dy*1.36+20),h/28);
      left=(x+dx/2)*scale-w/2;
      top=(y+dy/2)*scale-h/2;
    }
    ctx.fillStyle="#358da6";ctx.fillRect(0,0,w,h);
    ctx.drawImage(mode==="near"?(local??=streets(true)):overview,-left,-top,width*scale,size*scale);
    const pos=(p:Point)=>({x:(p.x+.5)*scale-left,y:(p.y+.5)*scale-top});
    if(mode==="city") {
      ctx.font="800 17px system-ui";ctx.textAlign="center";ctx.textBaseline="middle";
      ctx.lineJoin="round";ctx.lineWidth=5;
      for(const [i,label] of DISTRICTS.entries()) {
        const x=(i%DISTRICT_COLUMNS+.5)*DISTRICT_SIZE*scale-left,y=(Math.floor(i/DISTRICT_COLUMNS)+.73)*DISTRICT_SIZE*scale;
        const w=Math.min(ctx.measureText(label).width+14,145);
        ctx.fillStyle="#fff6deed";
        ctx.beginPath();ctx.roundRect(x-w/2,y-12,w,25,8);ctx.fill();
        ctx.fillStyle=ink;ctx.fillText(label,x,y,w-9);
      }
      ctx.fillStyle="#824733";ctx.fillText("P E A R L    B E A C H",w/2,(COAST_START+6)*scale);
      for(const stop of STATIONS) {
        const {x,y}=pos({x:stop.x-2,y:stop.y});
        ctx.fillStyle="#154956";ctx.beginPath();ctx.roundRect(x-9,y-9,18,18,4);ctx.fill();
        ctx.fillStyle=cream;ctx.fillRect(x-5,y-5,10,7);ctx.fillRect(x-4,y+3,3,2);ctx.fillRect(x+1,y+3,3,2);
        ctx.fillStyle=ink;ctx.fillRect(x-4,y-4,8,3);
      }
    }
    const route=points.path;
    if(route?.length && mode!=="mini") {
      const start=pos(driver??me);
      ctx.beginPath();ctx.moveTo(start.x,start.y);
      for(const point of route) {
        const {x,y}=pos(point);ctx.lineTo(x,y);
      }
      ctx.lineCap=ctx.lineJoin="round";
      ctx.strokeStyle=cream;ctx.lineWidth=12;ctx.stroke();
      ctx.strokeStyle="#205689";ctx.lineWidth=7;ctx.stroke();
    }
    const r=mode==="mini"?9:mode==="near"?15:12;
    function dot(p:Point,color:string,character:string) {
      const {x,y}=pos(p);
      ctx.fillStyle=ink;ctx.beginPath();ctx.arc(x,y+2,r+5,0,Math.PI*2);ctx.fill();
      ctx.fillStyle=color;ctx.strokeStyle=cream;ctx.lineWidth=3;ctx.beginPath();ctx.arc(x,y,r+1,0,Math.PI*2);ctx.fill();ctx.stroke();
      ctx.fillStyle=character==="D"?ink:"white";ctx.font="900 "+Math.round(r*1.3)+"px system-ui";ctx.textAlign="center";ctx.textBaseline="middle";
      ctx.fillText(character,x,y);
    }
    if(pin) dot(pin,"#df4b51","⚑");
    if(curb && mode==="near") dot(curb,"#245748","P");
    dot(me,"#146cdd","◆");
    if(driver) dot(driver,"#ffc448","D");
  }
  return {paint};
}
