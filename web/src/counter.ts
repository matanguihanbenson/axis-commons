import {customers,extracted,pastries,recipes,toppings,type Counter} from "../../src/world/kape.js";
import {icon} from "./pixelGoods.js";
import {previewStrip} from "./isometric/dolls.js";

export function customerPose(counter:Counter|undefined,now:number,reduced:boolean,outgoing=false) {
  const o=counter?.order;
  if(!o) return;
  const guest=outgoing?o.previous:o.guest;
  const t=reduced?1:Math.max(0,Math.min(1,1+(now-o.arrived)/1500));
  if(guest===undefined || outgoing && t===1) return;
  // Reach the till via the aisle at x=8. Leave the chair at (9,4)
  // and the waiter's route along row 5 clear when guests pass.
  const progress=outgoing?1-t:t;
  const aisle=progress>1/3;
  const x=9-Math.min(1,progress*3)+(outgoing?.32*Math.sin(t*Math.PI):0);
  const y=3+Math.max(0,progress*3-1);
  const direction=outgoing?-1:1;
  return {id:"regular/"+guest,sprite:customers[guest].role,x,y,
    action:outgoing?"carry-cup":t<1?"walk":"wait",facing:aisle?0:-direction,dy:aisle?direction:0,phase:now/1000};
}

export function bar(counter:Counter,id:string,name:(id:string)=>string,now:number) {
  const {order:o,staff}=counter;
  const roster=staff.map(w=>w===id?"You":name(w)).join(" + ");
  if(!o || !staff.includes(id)) return `
    <div class="poster">${icon("cup")}<div><small>KAPE · LIWASAN PARK</small><h2>Barista shift</h2>
    <p>Take orders, pull espresso and pack pastries. Share a ticket with a friend or work with our cashier.</p></div></div>
    <p>Earn <b>120 coins + 20 XP</b> per order, plus tips. Work on the same ticket for a 25 coin bonus each.</p>
    <p>${staff.length?roster+" on shift":"Both stations open"} · ${staff.length}/2</p>
    <button class="go" data-do="join" ${staff.length===2?"disabled":""}>Clock in</button>`;
  const guest=customers[o.guest],drink=recipes[o.recipe],food=pastries[o.pastry];
  const solo=staff.length===1,ready=o.shot && o.layers.length===drink.steps.length;
  const serve=ready && (o.packed || solo);
  const choice=(a:string,opt:string)=>'<button data-do="'+a+'" data-choice="'+opt+'">'+opt+'</button>';
  const cream=["Cocoa","Milk","Foam","Caramel","Ice"];
  const layers=["Espresso",...o.layers].map(l=>'<i class="layer'+cream.indexOf(l)+'"></i>').join("");
  const portrait=previewStrip(guest.role,0,"regular/"+o.guest);
  const head='<div class="patron"><canvas width="40" height="40"></canvas></div>';
  const taking=!o.taken;
  const content=`<div class="crew"><b>${roster}</b><button data-do="leave">Clock out</button></div>
    <div class="ticket">${head}<div><small>ORDER #${String(o.number).padStart(2,"0")} · ${guest.name.toUpperCase()}</small>
    <h2>${taking?"At the register":drink.name}</h2>
    <p>${taking?"One "+drink.name+" and a "+food+", please.":food+" · "+(o.gold?"Golden shot!":o.shot?"Espresso ready":"Espresso first")}</p></div>
    <strong id="tip"></strong></div>
    ${taking?'<button class="go" id="take" data-do="take">Take order</button>':`
    <div class="stations"><section><small>01 · PASTRY CASE</small><h3>${food}</h3>
    ${o.packed?'<b class="done">Packed by '+name(o.packed)+'</b>':solo?
      '<p class="done">Our cashier will pack it.</p>':'<div class="options">'+pastries.map(f=>choice("pack",f)).join("")+'</div>'}
    <div class="tray"><div class="glass">${o.shot?layers:""}</div><span>${ready?"Ready":o.shot?"Mixing":"Empty cup"}</span></div></section>
    <section><small>02 · ESPRESSO BAR</small>
    <ol class="steps">${["Espresso",...drink.steps].map((l,i)=>'<li class="'+(o.shot && i<=o.layers.length?"done":i===(o.shot?o.layers.length+1:0)?"next":"")+'">'+l+'</li>').join("")}</ol>
    ${o.started===undefined?'<button class="go" data-do="start">Start espresso</button>':!o.shot?
      '<div class="shot"><i></i></div><button class="go" data-do="pull">Stop shot</button><p id="seconds"></p><small>Stop at 1.8 to 3.9 s for +30 coins. Any finished shot works.</small>':
      ready?'<b class="done">Drink ready</b>':'<div class="options">'+toppings.map(t=>choice("add",t)).join("")+'</div>'}
    </section></div>
    ${serve?'<div class="handoff"><b>Serve to</b>'+[guest,customers[o.next]].sort((a,b)=>a.name.localeCompare(b.name)).map(g=>choice("serve",g.name)).join("")+'</div>':
    '<p class="footnote">'+(ready?"Waiting for pastry":"Finish both stations to serve")+" · "+(solo?"Solo + cashier":"Both can help on either side")+'</p>'}`}`;
  return {content,mount:(root:HTMLElement)=>{
    const ctx=root.querySelector("canvas")!.getContext("2d")!;
    ctx.drawImage(portrait,0,0,40,40,0,0,40,40);
    const take=root.querySelector<HTMLButtonElement>("#take");
    const marker=root.querySelector<HTMLElement>(".shot i"),seconds=root.querySelector<HTMLElement>("#seconds");
    const timer=root.querySelector<HTMLElement>("#tip")!;
    return (stamp=now)=>{
      const left=Math.ceil((o.arrived+60000-stamp)/1000);
      const label=left>60?"Arriving":left>0?"+20 · "+left+"s":"No rush";
      if(timer.textContent!==label) timer.textContent=label;
      if(take) take.disabled=stamp<o.arrived;
      if(marker && seconds && o.started!==undefined) {
        const elapsed=Math.max(0,stamp-o.started);
        marker.style.left=Math.min(99,elapsed/60)+"%";
        seconds.textContent=(elapsed/1000).toFixed(1)+" s"+(extracted(elapsed)?" · Perfect":elapsed>3900?" · Ready":" · Brewing");
      }
    };
  }};
}
