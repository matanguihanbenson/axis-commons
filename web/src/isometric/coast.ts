import { Container, Matrix, Texture, TilingSprite } from "pixi.js";
import { TOWN_SQUARE_HEIGHT, TOWN_SQUARE_WIDTH } from "../../../src/world/townSquareLayout.js";
import { projectWorldPoint } from "./projection.js";

const cycle=Math.PI*2;
function board(width:number,height:number,paint:(ctx:CanvasRenderingContext2D)=>void) {
  const c=document.createElement("canvas");
  c.width=width;c.height=height;
  paint(c.getContext("2d")!);
  const texture=Texture.from(c);
  texture.source.scaleMode="nearest";
  return texture;
}

export function sand(variant:number) {
  return board(66,33,ctx=>{
    ctx.beginPath();ctx.moveTo(0,16.5);ctx.lineTo(33,0);ctx.lineTo(66,16.5);ctx.lineTo(33,33);ctx.closePath();
    ctx.clip();ctx.fillStyle="#fff1cf";ctx.fillRect(0,0,66,33);
    let seed=177+variant*61;
    const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
    for(let i=0;i<185;i++) {
      ctx.fillStyle=["#ffe7bb","#d092463b","#fff9e7","#fffff9","#eabd7355"][i%5];
      const x=Math.floor(random()*66),y=Math.floor(random()*33);
      ctx.fillRect(x,y,i%4===0?2:1,1);
      if(i%12===1) ctx.fillRect(x+2,y+1,3,1);
    }
    if(variant===2 || variant===5) {
      ctx.fillStyle="#d89774";ctx.fillRect(24,15,3,2);ctx.fillRect(23,16,5,1);
      ctx.fillStyle="#fffaf5";ctx.fillRect(24,14,2,2);ctx.fillStyle="#ecae7e";ctx.fillRect(25,15,1,1);
    }
  });
}

// Tile periodic fields so the water has depth and sparkle without re-drawing
// paths or spawning particles for every patch of ocean.
export function ocean(ground:Container) {
  const basin=new Container();
  ground.addChildAt(basin,0);
  const surface=(texture:Texture)=>{
    const s=basin.addChild(new TilingSprite({texture,width:60000,height:36000}));
    s.position.set(-5000,-5000);s.tileScale.set(3);
    return s;
  };
  const water=surface(board(256,128,ctx=>{
    for(let y=0;y<128;y++) for(let x=0;x<256;x++) {
      const a=x*cycle/256,b=y*cycle/128;
      const swell=Math.sin(3*a+2*b)+.65*Math.cos(5*b-2*a)+.55*Math.sin(7*b+4*a);
      const chop=Math.sin(16*b+2*a+2*Math.sin(a*5+3*b))+.6*Math.cos(11*b+7*a);
      const depth=Math.round(2*swell+chop);
      ctx.fillStyle="rgb("+(18+depth)+","+(139+depth*4)+","+(173+depth*3)+")";
      ctx.fillRect(x,y,1,1);
    }
  }));
  const sparkle=surface(board(256,128,ctx=>{
    for(let i=0;i<235;i++) {
      const x=i*109%256,y=(i*i*17+i*23)%127;
      ctx.fillStyle=i%6?"#8ee9e96b":"#fffbd8ca";
      ctx.fillRect(x,y,1+i%5,1);
      if(i%3===1) ctx.fillRect(x+4,y-1,3,1);
      if(i%17===3) ctx.fillRect(x+2,y-1,1,3);
    }
  }));
  // The local horizontal axis follows the shore. The other points offshore.
  // Separate foam can advance over the wet sand independently of the tide.
  const start=projectWorldPoint({x:-.5,y:TOWN_SQUARE_HEIGHT-.5},TOWN_SQUARE_HEIGHT);
  function band(foam:boolean) {
    const texture=board(512,184,ctx=>{
      for(let x=0;x<512;x++) {
        const a=x*cycle/512;
        const lip=Math.round(28+7*Math.sin(3*a)+4*Math.cos(a*5)+2*Math.sin(a*13));
        if(!foam) {
          const wash=ctx.createLinearGradient(0,lip-15,0,184);
          for(const [d,c] of [[0,"#fff2cf00"],[.07,"#eed5a8"],[.12,"#a7ebd3"],[.25,"#43d5c5"],
            [.48,"#16b6bf"],[.74,"#179fbd99"],[0.88,"#1579ae00"]] as const) wash.addColorStop(d,c);
          ctx.fillStyle=wash;ctx.fillRect(x,0,1,184);
        } else {
          const crest=lip+Math.round(Math.sin(56*a)+Math.cos(31*a));
          ctx.fillStyle="#fffde8";ctx.fillRect(x,crest,1,2+x%3);
          ctx.fillStyle="#d9fff3bd";ctx.fillRect(x,crest+2,1,4+(x*13%7));
          for(let j=1;j<=5;j++) {
            const depth=crest+5*j+Math.floor(5*Math.sin(11*a+j));
            if((x*7+j*31)%11<4) ctx.fillRect(x,depth,2,1);
            if(Math.sin(10*a+j*3)>.38) ctx.fillRect(x,depth+15,1,1);
          }
        }
      }
    });
    const s=ground.addChild(new TilingSprite({texture,width:TOWN_SQUARE_WIDTH*32,height:160}));
    s.setFromMatrix(new Matrix(2,1,-2,1,start.x+96,start.y-48));
    return s;
  }
  const edge=band(false),foam=band(true);
  return (time:number,focus:{x:number;y:number},width:number,view:number,inlandWater:boolean)=>{
    const focusY=focus.y;
    const dx=(focus.x-TOWN_SQUARE_HEIGHT*64)/64,dy=focusY/32-1;
    const margin=width/128+view/64+2;
    const x=(dx+dy)/2,y=(dy-dx)/2;
    basin.visible=inlandWater || x<margin || y<margin || x>TOWN_SQUARE_WIDTH-margin || y>TOWN_SQUARE_HEIGHT-margin;
    const t=time/1000;
    water.tilePosition.x=4*t;
    sparkle.tilePosition.set(-7*t,1.5*t);
    sparkle.alpha=.68+.2*Math.sin(t*1.5);
    edge.visible=foam.visible=focusY+view>start.y-400;
    if(!edge.visible) return;
    const tide=6*Math.sin(t*.87)+2*Math.sin(t*1.74);
    // Fade the offshore end of each band back into the moving ocean.
    edge.tilePosition.y=tide;
    foam.tilePosition.set(3*Math.sin(t*.92),tide*1.45);
    foam.alpha=.78-.17*Math.cos(t*.87);
  };
}
