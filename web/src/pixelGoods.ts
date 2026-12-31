// The same original sprites appear on the toolbar, in the store and in the room.
export function drawIcon(c:CanvasRenderingContext2D,id:string) {
  const ink="#291e35",paper="#fff5ce",gold="#ffbe40",light="#ffdf83",dark="#7b3940",
    red="#df5345",leaf="#218975",mint="#5fe3aa",blue="#39a2be",navy="#294770";
  const r=(x:number,y:number,w:number,h:number,col:string)=>{c.fillStyle=col;c.fillRect(x,y,w,h);};
  const panel=(x:number,y:number,w:number,h:number,col:string,edge=ink)=>{
    r(x,y,w,h,edge);r(x+1,y+1,w-2,h-2,col);
  };
  if(id==="jobs") {
    panel(8,8,8,11,navy);r(9,9,6,10,blue);r(10,9,2,10,mint);
    panel(4,6,16,4,red);r(6,7,12,1,"#ffad72");
    panel(2,9,20,12,gold);r(3,11,18,3,"#ffde79");r(3,18,18,2,"#de7b36");
    r(3,14,18,1,dark);for(const x of [6,15]) panel(x,13,3,5,paper);
    r(4,10,3,1,paper);r(4,11,1,2,paper);
  } else if(id==="bag") {
    panel(8,2,8,7,red);r(10,4,4,2,ink);panel(3,8,18,13,red);panel(5,5,14,17,"#ed7544");
    panel(6,6,12,6,red,dark);r(7,6,9,1,"#ffb16a");
    panel(7,14,10,6,gold);r(8,15,8,1,light);r(11,10,2,3,paper);
    r(4,16,1,3,gold);r(19,16,1,3,gold);
  } else if(id==="shop") {
    panel(3,7,18,14,"#e79956");panel(5,12,7,7,blue);panel(13,12,6,9,navy);
    r(6,13,2,3,paper);r(14,16,1,1,gold);
    panel(4,3,16,5,gold);r(1,7,22,4,ink);r(2,10,20,2,ink);
    for(let i=0;i<5;i++){
      r(2+i*4,7,4,3,i%2?paper:mint);r(3+i*4,10,2,1,i%2?light:leaf);
      r(5+i*3,4,3,3,i%2?paper:leaf);
    }
  } else if(id==="coin") {
    for(const [a,b,col] of [[4,3,ink],[3,5,ink],[5,4,"#e88028"],[4,6,"#e88028"],[6,5,light],[5,7,gold]] as const)
      r(a,b,24-2*a,24-2*b,col);
    r(10,7,4,10,"#cf6b29");r(9,8,2,8,paper);r(6,7,3,2,paper);
  } else if(id==="fern") {
    for(const [x,y,f] of [[5,7,-1],[14,3,1],[10,4,-1],[18,8,1],[6,12,-1],[15,11,1]]) {
      r(11,y+3,2,13-y,leaf);r(x-f*2,y+3,4,2,leaf);
      panel(x-2,y,6,5,leaf);r(x-1,y,4,2,mint);r(x-1,y+1,2,1,light);
    }
    panel(7,14,10,9,red);panel(5,13,14,4,"#ffb255");r(9,17,2,4,"#f89352");
  } else if(id==="lamp") {
    panel(5,19,14,4,red);panel(10,9,4,11,gold);panel(6,4,12,6,red);
    panel(4,8,16,5,"#ff9846");panel(2,11,20,4,gold);
    r(8,6,2,4,light);r(6,10,2,3,paper);r(16,15,1,3,dark);r(16,18,2,2,gold);
  } else if(id==="tank") {
    panel(1,5,22,16,navy);r(2,7,20,12,blue);r(2,7,20,2,mint);
    for(const x of [3,5,18]) r(x,14-x%3,2,5+x%3,leaf);
    r(10,11,6,4,red);r(8,10,2,5,gold);r(11,11,2,3,light);r(15,12,1,1,ink);
    r(17,10,2,1,paper);r(3,9,2,4,paper);r(2,18,20,1,gold);
  } else if(id==="brew" || id==="cup") {
    if(id==="brew") {panel(3,2,18,20,red);panel(5,4,14,6,"#ff9954");panel(5,10,14,10,ink);r(7,6,3,2,mint);r(14,6,2,2,paper);}
    else for(const x of [8,12,16]) {r(x,3,1,5,paper);r(x-1,6,1,2,paper);}
    panel(15,12,6,6,paper);r(17,14,2,2,dark);
    panel(5,10,12,10,paper);r(6,11,10,2,"#984625");r(6,17,10,2,light);panel(3,19,17,3,leaf);
  } else if(id==="mango" || id==="mint") {
    const mango=id==="mango",tone=mango?gold:mint,shade=mango?"#df742c":leaf;
    panel(2,5,20,14,shade);r(4,6,16,6,tone);r(11,6,1,6,shade);
    panel(1,12,22,8,tone);r(2,16,20,3,shade);
    for(const x of [1,19]) {panel(x,10,4,8,tone);r(x+1,20,2,2,ink);}
    panel(5,9,5,5,paper,shade);panel(14,9,5,5,paper,shade);
  } else if(id==="ocean" || id==="rose") {
    const ocean=id==="ocean",shade=ocean?navy:dark,tone=ocean?blue:red;
    for(let i=1;i<23;i+=2) r(i,4,1,16,light);
    panel(1,5,22,14,shade);panel(3,7,18,10,tone,light);
    for(const x of [6,12,18]) for(let i=-2;i<=2;i++) r(x-2+Math.abs(i),12+i,5-2*Math.abs(i),1,i?light:paper);
  }
}
const art=new Map<string,string>();
export function icon(id:string) {
  if(!art.has(id)) {
    const c=document.createElement("canvas");
    c.width=c.height=24;drawIcon(c.getContext("2d")!,id);
    art.set(id,c.toDataURL());
  }
  return '<img alt="" class="pixel" src="'+art.get(id)+'">';
}

export function decorate(c:CanvasRenderingContext2D,layout:(string|null)[],under:boolean) {
  const places=[[203,104,26,26],[83,175,26,26],[155,0,26,22],[176,77,104,98],[53,130,100,70],[180,42,96,66]];
  layout.forEach((id,i)=>{
    if(!id || (i===3 || i===4)!==under) return;
    const [x,y,w,h]=places[i];
    const art=document.createElement("canvas");
    art.width=art.height=24;drawIcon(art.getContext("2d")!,id);
    c.imageSmoothingEnabled=false;
    c.drawImage(art,x,y,w,h);
  });
}
