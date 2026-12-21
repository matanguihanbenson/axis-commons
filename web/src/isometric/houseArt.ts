// Render on the same fixed grid as the shops, with shingled eaves,
// recessed sash windows and a little porch opening onto the sidewalk.
export function houseArt() {
  const canvas=document.createElement("canvas");
  canvas.width=200;
  canvas.height=212;
  const ctx=canvas.getContext("2d")!;
  ctx.scale(2,2);
  const ink="#412e3b";
  function face(color:string,points:number[],outline=true) {
    ctx.beginPath();
    for(let i=0;i<points.length;i+=2) ctx.lineTo(points[i],points[i+1]);
    ctx.closePath();
    ctx.fillStyle=color;ctx.fill();
    if(outline) {ctx.strokeStyle=ink;ctx.stroke();}
  }
  for(const side of [1,-1]) {
    const panel=(x:number,y:number,w:number,h:number,color:string,outline=true)=>{
      const a=50+side*x,b=a+side*w,top=100-y-x*.5;
      face(color,[a,top,b,top-w*.5,b,top-w*.5-h,a,top-h],outline);
    };
    panel(0,0,41,52,side===1?"#ffe3a7":"#d38f62");
    panel(0,0,41,5,"#90625e");
    panel(0,26,41,3,"#965347");
    for(const x of [1,37]) panel(x,5,3,45,"#fff4cf");
    for(const y of [9,33]) for(const x of [7,23]) {
      if(side===1 && y===9 && x===7) continue;
      panel(x-1,y-1,13,16,"#fff3cd");
      panel(x,y,11,13,"#43718a");
      panel(x+1,y+6,9,6,"#73bac6",false);
      panel(x+5,y,1,13,"#ffedcd",false);
      panel(x,y+6,11,1,"#ffedcd",false);
      panel(x-2,y-3,15,3,"#8b4d43");
      panel(x-1,y-1,12,2,"#638439",false);
    }
    panel(0,49,41,4,"#684333");
  }
  face("#7b4143",[1,30,49,5,99,30,50,55]);
  face("#ad4b3a",[2,29,48,5,50,50]);
  face("#dc7342",[48,5,98,29,50,50]);
  for(let i=1;i<8;i++){
    face("#ffd579",[48+i*6,8+i*2.8,50+i*5,49-i*2.1,52+i*5,48-i*2.1],false);
    face("#763f3d",[48-i*6,7+i*2.8,50-i*5,49-i*2.1,48-i*5,48-i*2.1],false);
  }
  face("#fcb567",[2,29,50,50,98,29,98,32,50,55,2,32]);
  face("#476245",[57,96,69,90,69,69,57,75]);
  face("#8acacc",[59,85,67,81,67,72,59,76]);
  face("#ffe9ab",[54,96,69,88,77,91,60,100]);
  face("#c89065",[60,100,77,91,77,94,60,103]);
  face("#924139",[54,74,70,65,80,68,62,78]);
  ctx.fillStyle="#ffe699";ctx.fillRect(66,83,2,2);
  const pixels=ctx.getImageData(0,0,canvas.width,canvas.height);
  for(let i=3;i<pixels.data.length;i+=4) pixels.data[i]=pixels.data[i]>128?255:0;
  ctx.putImageData(pixels,0,0);
  return canvas;
}
