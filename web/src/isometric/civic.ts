// Draw each shop on two pixel-aligned facades. Reuse the same projection
// for the lit glass so it never floats away from the underlying building.
export function facade(name:string,palette:string,levels:number,lit=false) {
  const canvas=document.createElement("canvas");
  canvas.width=320;canvas.height=252+levels*50;
  const c=canvas.getContext("2d")!;
  const edge="#25293e",ivory="#fff1cc",gold="#f5bd53";
  const cx=160,cy=canvas.height-5;
  const box=(x:number,y:number,w:number,h:number,color:string)=>{
    c.fillStyle=color;c.fillRect(x,y,w,h);
  };
  const civic=name.includes("Police") || name.includes("Precinct");
  const market=name==="11 Seven",restaurant=name==="Wc Donalds",coffee=name==="Beanline",bakery=name==="Sunpan";
  const shop=market || restaurant || coffee || bakery;
  const base=84+levels*50;
  if(!lit) {
    const roof=(w:number,y:number,color:string)=>{
      c.beginPath();c.moveTo(cx,y);c.lineTo(cx+w,y-w/2);c.lineTo(cx,y-w);c.lineTo(cx-w,y-w/2);
      c.closePath();c.fillStyle=color;c.fill();c.strokeStyle=edge;c.lineWidth=2;c.stroke();
    };
    roof(155,cy-base,edge);roof(150,cy-base-4,ivory);roof(139,cy-base-10,"#9c8476");
    roof(119,cy-base-21,"#b8a89a");
    if(restaurant || bakery) {
      roof(127,cy-base-24,palette);
      roof(105,cy-base-43,restaurant?"#d45536":"#6da3c7");
      roof(79,cy-base-62,restaurant?"#ffab3c":"#f9ca70");
    } else for(let i=0;i<4;i++) {
      const x=88+i*33,y=cy-base-73+i*14;
      box(x,y,31,17,edge);box(x+2,y+2,27,13,"#365b82");
      for(let j=0;j<3;j++) box(x+3+9*j,y+3,1,10,"#93cde2");
    }
    for(let i=0;i<11;i++) {
      const x=179+i*7,y=cy-base-67-i*3;
      box(x,y,14,10,edge);box(x+1,y,10,8,i%2?"#598743":"#799935");box(x+4,y,3,2,"#ffbd8c");
    }
  }
  for(const side of [-1,1]) {
    c.save();
    c.setTransform(1,-side*.5,0,1,cx,cy);
    const x=side===1?0:-153;
    if(!lit) {
      box(x,-base,154,base,edge);box(x+3,3-base,147,base-7,coffee?"#985342":market?"#e2f1cb":restaurant?"#f5be6f":side===1?"#e9ce98":"#f9e4bc");
      box(x+3,-base+5,148,8,palette);
      box(x+3,-base+10,148,2,ivory);
    }
    for(let level=0;level<levels;level++) {
      const y=-base+17+level*50;
      for(let k=0;k<4;k++) {
        const a=x+9+35*k;
        if(!lit) {
          box(a,y,31,36,edge);box(a+2,y+2,27,33,side>0?"#316081":"#487c94");
          box(a+5,y+3,23,27,"#74baba");box(a+6,y+4,4,24,"#c8eee0");
          box(a+15,y+2,2,30,edge);box(a+2,y+24,26,2,edge);
          box(a-2,y+36,34,3,palette);
        } else if((k+level+(side>0?1:2))%3) {
          box(a+3,y+3,12,21,"#ffdd88");box(a+17,y+3,10,21,"#fff3bb");
        }
      }
    }
    if(!lit) {
      box(x+7,-53,139,46,edge);
      for(let k=0;k<5;k++) {
        const a=x+11+27*k;
        box(a,-49,23,39,k===2?"#225472":"#438492");
        box(a+3,-47,5,29,"#a6d2ce");box(a,-21,23,2,ivory);
        if(k===2) box(a+18,-34,3,12,gold);
      }
      box(x+1,-86,151,35,edge);box(x+3,-84,147,30,palette);
      box(x+4,-55,146,3,gold);
      c.fillStyle=ivory;c.font="900 17px system-ui";c.textAlign="center";
      c.fillText(name,x+87,-63,116);
      box(x+8,-78,18,19,ivory);box(x+11,-75,12,13,gold);
      if(civic) {box(x+15,-74,4,12,palette);box(x+12,-70,10,3,palette);}
      else if(market) {
        for(const d of [12,18]) box(x+d,-74,3,11,palette);
        box(x+3,-56,147,3,"#ec532a");
      } else if(restaurant) {
        box(x+10,-69,14,3,edge);box(x+12,-72,10,2,ivory);
      } else if(coffee) {
        box(x+10,-71,12,7,palette);box(x+13,-75,2,4,ivory);
        box(x+18,-75,2,4,ivory);box(x+22,-70,2,4,ivory);
      } else {box(x+12,-72,11,3,palette);box(x+17,-71,3,9,palette);}
      if(shop && !market) for(let i=0;i<14;i++) box(x+4+i*10,-52,10,10,i%2?ivory:palette);
      if(!civic && !shop && side===-1) {
        box(x+7,-54,78,48,edge);
        for(let n=0;n<7;n++) box(x+10,-51+n*6,72,5,n===0?gold:"#8194a4");
        box(x+44,-17,6,4,edge);
      }
    } else {
      for(let k=!civic && !shop && side===-1?3:0;k<5;k++) box(x+13+27*k,-42,19,20,"#ffdf9f");
      box(x+6,-55,141,2,"#fff2c2");
    }
    c.restore();
  }
  return canvas;
}
