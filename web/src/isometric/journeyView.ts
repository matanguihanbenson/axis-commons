import {islands,outer,type Trip} from "../../../src/world/city/archipelago.js";
import {vesselTexture} from "./vessels.js";
import {motorArt} from "./motorArt.js";

export function journeyView() {
  const view=document.createElement("section");
  view.id="voyage";view.hidden=true;
  view.innerHTML='<canvas width="960" height="540"></canvas><div><strong></strong><progress max="1" aria-label="Trip progress"></progress></div>';
  document.body.append(view);
  const c=view.querySelector("canvas")!.getContext("2d")!;
  const caption=view.querySelector("strong")!,bar=view.querySelector("progress")!;
  const art=new Map<string,HTMLCanvasElement>();
  function sprite(kind:string,x:number,y:number,w:number) {
    let src=art.get(kind);
    if(!src) {
      src=kind==="taxi" || kind==="bus"?motorArt(0,false,0,kind):vesselTexture(kind).source.resource as HTMLCanvasElement;
      art.set(kind,src);
    }
    c.imageSmoothingEnabled=false;
    c.drawImage(src,x-w/2,y-w*.44,w,w*src.height/src.width);
  }
  const rect=(x:number,y:number,w:number,h:number,color:string)=>{c.fillStyle=color;c.fillRect(x,y,w,h);};
  function oval(x:number,y:number,w:number,h:number,color:string) {
    c.fillStyle=color;c.beginPath();c.ellipse(x,y,w,h,0,0,Math.PI*2);c.fill();
  }
  function sea(time:number,deep:boolean) {
    const g=c.createLinearGradient(0,0,0,540);
    g.addColorStop(0,deep?"#52e4db":"#3dc0ca");g.addColorStop(1,deep?"#102c58":"#106796");
    c.fillStyle=g;c.fillRect(0,0,960,540);
    for(let i=0;i<145;i++) {
      const x=(i*79+1200-time*(i%4+1)*11%1200)%1200-100,y=i*39%535;
      rect(x,y+Math.sin(time*2+i)*5,deep?3:i%27+15,2,"#ccfff951");
    }
    if(!deep) return;
    for(let j=0;j<8;j++) {
      c.fillStyle="#cdf3ff18";c.beginPath();c.moveTo(j*151,0);c.lineTo(j*151+70,0);c.lineTo(j*151-219,408);c.fill();
    }
    for(let i=0;i<62;i++) {
      const x=(i*61+5600-time*49)%1220-95;
      const y=227+.47*x+Math.sin(i*5)*12;
      oval(x,y,33,12,"#19667b");
      for(let j=-1;j<=1;j++) {
        c.strokeStyle=i%6?"#268785":"#d77b73";c.lineWidth=4;
        c.beginPath();c.moveTo(x,y);
        c.quadraticCurveTo(x+8*j,y-18,x+18*j+Math.sin(time+i)*4,y-27-i%23);c.stroke();
      }
    }
    for(let i=0;i<35;i++) {
      const dir=i%3===0?-1:1;
      const x=(i*77+21000+time*(dir*29-i%7*6))%1400-240;
      const y=45+i*67%265+15*Math.sin(time+i);
      const k=i===3?4.8:.45+i%6*.18;
      const col=i===3?"#27516c":["#ffbe49","#ff815c","#a1ecdd"][i%3];
      c.save();c.translate(x,y);c.scale(k*dir,k);
      c.fillStyle=col;c.beginPath();c.moveTo(-8,0);c.lineTo(-22,-8);c.lineTo(-22,7);c.fill();
      oval(0,0,i===3?26:15,7,col);oval(8,-2,2,2,"#142c45");rect(-5,-6,3,12,"#fff2cf");
      c.restore();
    }
  }
  function island(x:number,y:number,k:number) {
    c.save();c.translate(x,y);c.scale(k,k);
    oval(0,0,334,213,"#89e3ca");oval(0,-4,323,204,"#ffe8b5");oval(0,-5,309,192,"#74b15c");
    for(let j=-2;j<=2;j++) {
      rect(-245,j*52-5,490,11,"#475062");rect(j*78-7,-148,15,296,"#58636f");
      rect(-245,j*52,490,1,"#ebcf94");rect(j*78,-148,1,296,"#ebcf94");
    }
    for(let i=0;i<165;i++) {
      const a=(i*91)%560-280,b=(i*129)%346-173;
      if((a/300)**2+(b/185)**2>.96 || Math.abs(a)<160 && Math.abs(b)<85) continue;
      oval(a+2,b+3,6,4,"#417051");oval(a,b,5,4,i%4?"#559750":"#de98a5");
    }
    rect(-228,-99,12,202,"#405365");
    for(let n=-93;n<=98;n+=12) rect(-223,n,2,6,"#f9e8b6");
    for(let j=0;j<72;j++) {
      const a=(j%12-6)*25+5,b=(Math.floor(j/12)-3)*26+7;
      if(Math.abs(a%78)<14 || Math.abs(b%52)<14) continue;
      const h=(j*43)%28+7;
      rect(a,b-h,20,h,"#47697f");rect(a,b-h-5,20,10,j%2?"#e39768":"#e5dbbd");
      for(let z=0;z<h-9;z+=5) rect(a+2,b-z,14,2,"#9fdadb");
    }
    c.restore();
  }
  return (trip:Trip|undefined,clock:number)=>{
    view.hidden=!trip;
    if(!trip) return;
    const {mode,from,to}=trip,t=Math.min(1,Math.max(0,(clock-trip.start)/trip.duration)),s=t*trip.duration/1000;
    const air=["flight","jet","helicopter"].includes(mode),boat=mode==="ferry" || mode==="yacht";
    const tunnel=!air && !boat && from!==to && t>.13 && t<.76;
    const label=islands.find(i=>i.id===to)!.name;
    const stage=air?t<.2?"Takeoff":t>.79?"Final approach":"Above the islands":
      boat?"Open water":tunnel?"Glass passage":t<.13?"Departure":"Approach";
    const waiting=Math.max(0,(trip.departAt??0)-clock);
    const title=mode==="metro"?(waiting?"Metro departs in "+Math.ceil(waiting/1000)+"s":"Central Line")+" · "+label:stage+" · "+label;
    if(caption.textContent!==title) caption.textContent=title;
    bar.value=t;
    sea(s,tunnel);
    if(air || boat) {
      const elevation=air?Math.min(1,Math.sin(t*Math.PI)*1.85):1;
      if(air) {
        const k=3.45-2.32*elevation;
        island(455-1400*t,270-620*t,k);island(455+1400*(1-t),270+620*(1-t),k);
        island(1280-1520*t,20-250*t,.49);island(1240-1630*t,680-300*t,.47);
        for(let i=0;i<13;i++) {
          const x=(i*271+4400-180*t*21)%1250-80,y=i*83%540;
          oval(x,y,67,20,"#fff9ec64");oval(x+19,y-17,31,19,"#fff9ec66");
        }
      } else {
        island(-970*t,48-820*t,1);island(1200-440*t,1610-947*t,1);
        sprite("fishing",840-s*43,138+Math.sin(s)*4,127);
        for(let i=0;i<40;i++) oval(409-i*9,235-i*4+Math.sin(i+s)*8,6,3,"#e1fffca4");
      }
      oval(485+24*elevation,311+72*elevation,106,19,"#13294555");
      sprite(mode,480,272+Math.sin(s*2)*4,air?272-80*elevation:268);
    } else {
      if(!tunnel) {
        rect(0,0,960,540,"#9adada");rect(0,233,960,307,"#82ac65");
        const dense=(!outer(from) && t<.12) || t>.9 || from===to;
        if(dense) for(let i=0;i<16;i++) {
          const x=(i*89+4400-s*143)%1280-110,h=55+(i*71)%166;
          rect(x,260-h,76,h,"#33647b");rect(x+4,261-h,65,h-3,i%2?"#80b2bf":"#f1b380");
          for(let y=279-h;y<250;y+=18) rect(x+9,y,52,9,"#31516a");
        }
      }
      c.save();c.translate(0,-66);c.transform(1,.5,0,1,0,-40);
      if(mode==="metro") {
        const scroll=Math.max(0,clock-trip.departAt!)*.25;
        rect(0,55,960,245,"#274258");rect(0,66,960,221,"#7c858d");
        for(let i=0;i<35;i++) rect(i*30-scroll%30,101,10,107,"#6a514d");
        for(const y of [111,188]) rect(0,y,960,6,"#d2e0dd");
        if(waiting) {
          rect(0,222,960,65,"#f3d7a1");rect(0,226,960,6,"#ffab31");
        }
        c.restore();
        for(let i=-1;i<=1;i++) {
          const x=496+i*249-Math.max(0,waiting-5000)*.24;
          sprite("metro",x,x*.5+6,286);
        }
        return;
      }
      rect(0,48,960,306,"#18334a");rect(0,65,960,267,"#465468");
      for(let j=1;j<6;j++) for(let i=0;i<25;i++)
        rect(i*50-s*202%50,66+j*44,j===3?50:26,3,j===3?"#ffc859":"#ebf1df");
      c.restore();
      const truck=s*85%1260-140;
      sprite("truck",truck,106+truck*.5,159);
      sprite(mode,478,392+Math.sin(s*11),mode==="taxi"?138:214);
      if(tunnel) for(let i=0;i<7;i++) {
        const x=i*275-s*202%275-285;
        c.beginPath();c.moveTo(x,540);c.bezierCurveTo(x+92,198+x*.17,x+78,-29,x-86,-72);
        c.lineWidth=17;c.strokeStyle="#173653";c.stroke();c.lineWidth=4;c.strokeStyle="#82dae0";c.stroke();
      }
    }
  };
}
