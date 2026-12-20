import { HABITATS } from "../../../src/world/townSquareLayout.js";

// Original low-resolution frames. Keep the fence and shadows fixed as the
// animal changes pose so visitors can see it move inside the same exhibit.
export function parkFrames(register:(name:string,canvas:HTMLCanvasElement)=>void) {
  const ink="#30243a",white="#fff7d6";
  for (const kind of [...HABITATS.map(h=>h.sprite),"zooGate","fairGate"]) {
    const gate=kind.endsWith("Gate");
    for(let f=0;f<(gate?1:6);f++) {
      const board=document.createElement("canvas");
      board.width=180;
      board.height=gate?129:152;
      const g=board.getContext("2d")!;
      function box(x:number,y:number,w:number,h:number,c:string) {
        g.fillStyle=c;g.fillRect(Math.round(x),Math.round(y),w,h);
      }
      function disc(x:number,y:number,w:number,h:number,c:string) {
        for(let j=-h;j<=h;j++) {
          const r=Math.round(w*Math.sqrt(1-j*j/(h*h)));
          box(x-r,y+j,r*2+1,1,c);
        }
      }
      const oval=(x:number,y:number,w:number,h:number,c:string)=>{
        disc(x,y,w+1,h+1,ink);disc(x,y,w,h,c);
      };
      function title(text:string,y:number,h:number) {
        g.font="bold "+h+"px monospace";g.textAlign="center";g.fillStyle=white;
        g.fillText(text,90,y);
      }
      if(gate) {
        const accent=kind==="fairGate"?"#cf3848":"#177563";
        for(const x of [17,146]) {
          box(x,28,18,98,ink);box(x+2,30,14,93,"#d58a43");
          for(let i=0;i<6;i++)box(x+3,35+i*14,12,6,white);
          oval(x+9,21,10,10,"#ffc54a");
        }
        box(7,28,166,37,ink);box(10,31,160,30,accent);
        box(11,32,158,3,"#ffd86e");
        title(kind==="fairGate"?"ORCHARD FAIR":"CANOPY ZOO",53,19);
        for(let i=0;i<10;i++) for(let j=0;j<9;j++) box(35+i*11+j/2,65+j,10-j,1,i%2?accent:"#ffcd58");
        register(kind,board);continue;
      }
      const ice=kind==="penguin",wet=ice || kind==="flamingo",step=[-2,-1,1,2,1,-1][f];
      for(let j=-43;j<=43;j++) {
        const w=2*(43-Math.abs(j));
        box(90-w,102+j,w*2+1,6,ink);box(90-w,101+j,w*2+1,4,"#95633b");
        box(90-w,100+j,w*2+1,1,ice?"#d0f2ff":j%3?"#9bbc4c":"#a5c84d");
      }
      if(wet) {
        disc(96,100,48,21,"#2399ae");disc(96,98,47,19,"#66dbe0");
        for(let j=0;j<10;j++)box(65+(j*7+f)%55,88+j*2,8,1,white);
      }
      for(let j=0;j<9;j++) {
        const x=26+j*16,y=67+Math.abs(4-j)*7;
        if(ice) {oval(x,y,10,6,"#d6f4ff");continue;}
        box(x,y-24,3,25,"#64422d");
        disc(x,y-23,10,16,"#146844");disc(x-3,y-28,8,11,"#48a340");
        box(x-6,y-34,5,4,"#c1d746");
      }
      function fence(front:boolean) {
        for(let i=0;i<170;i++) {
          const y=98+(front?1:-1)*(42-Math.abs(85-i)/2);
          if(i%14===0) {box(5+i,y-13,5,18,ink);box(6+i,y-12,3,15,"#d39b58");}
          for(const h of [3,10]) {box(5+i,y-h,1,4,ink);box(5+i,y-h,1,2,"#f8d493");}
        }
      }
      fence(false);
      function animal(x:number,y:number,scale:number,flip=false) {
        g.save();g.translate(x+step,y);g.scale(flip?-scale:scale,scale);
        disc(0,0,25,5,"#27443575");
        const panda=kind==="panda",tall=kind==="giraffe",big=kind==="elephant",bird=kind==="flamingo";
        const skin=big?"#909cc4":tall?"#ffb231":bird?"#ff7495":ice?ink:white;
        const dark=big?"#657499":tall?"#924629":ink;
        if(ice) {
          for(const x of [-6,6]) oval(x,-2,5,2,"#f8a337");
          oval(0,-19,13,19,ink);disc(2,-16,9,13,white);disc(-10,-14+step,4,10,"#444156");
          oval(2,-33,11,10,ink);disc(6,-35,2,2,white);box(10,-32,8,4,"#ffad28");
        } else if(bird) {
          for(const x of [-3,4]) box(x,-23,2,23,"#b3375f");
          oval(0,-26,15,8,skin);disc(-5,-27,10,5,"#de4564");
          for(let i=0;i<24;i++)box(9+4*Math.sin(i/4),-26-i,4,2,skin);
          oval(12,-49+step,6,5,skin);box(14,-51+step,2,2,ink);box(17,-48+step,7,3,ink);
        } else {
          const h=big?27:panda?17:23;
          for(const x of [-16,-8,8,16]) {
            const foot=x+(x%16?step:-step);
            box(foot-3,-h,7,h,ink);box(foot-2,-h,5,h-3,panda?ink:skin);
          }
          oval(0,-h,big?27:23,big?19:13,skin);
          if(!big && !panda) for(let j=-17;j<17;j+=7) {
            if(tall) disc(j,-h+j%8,3,4,dark);
            else for(let k=0;k<17;k++) box(j-Math.floor(k/4),-h-11+k,3,1,dark);
          }
          const head=-(big?35:tall?65:panda?24:39)+step;
          if(tall || kind==="zebra") {
            box(12,head,11,-head-h,ink);box(13,head,8,-head-h,skin);
            for(let k=head;k<-h-7;k+=7)box(14,k,5,3,dark);
          }
          if(panda) for(const x of [10,30])disc(x,head-10,6,6,ink);
          if(tall) for(const x of [14,22]) box(x,head-14,4,10,dark);
          oval(21,head,big?16:11,big?15:10,skin);
          if(big) {
            oval(8,head+1,10,13,dark);disc(7,head,6,9,"#c294aa");
            for(let i=0;i<26;i++) box(30+Math.round(i*i/65),head+i,6,2,skin);
            box(29,head+8,10,3,white);
          } else if (!panda) oval(30,head+4,7,5,"#bd8152");
          if(panda) {disc(17,head,4,5,ink);disc(29,head,3,4,ink);box(22,head+5,4,2,ink);}
          disc(panda?17:25,head-1,2,f===4?1:2,panda?white:ink);
        }
        g.restore();
      }
      animal(78,104,1);animal(121,111,.62,true);
      fence(true);
      box(54,128,72,16,ink);box(56,130,68,12,"#206151");title(kind.toUpperCase(),140,11);
      register(kind+(f?f:""),board);
    }
  }
}
