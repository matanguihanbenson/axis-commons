import {badges,rank,ranks,furnishings,spots,type Life} from "../../src/world/living.js";
import type {Counter} from "../../src/world/kape.js";
import {inside,properties,type ResidenceView,type Property} from "../../src/world/city/properties.js";
import type {Point} from "../../src/protocol.js";
import {icon} from "./pixelGoods.js";
import {bar,customerPose} from "./counter.js";

type Tab="Jobs"|"Shop"|"Bag"|"Wallet";
type Party={id:string;displayName:string;seatId?:string}[];
const el=(id:string)=>document.getElementById(id)!;
const escape=(s:string)=>s.replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;");
const money=(n:number)=>icon("coin")+n.toLocaleString("en-US");
const labels:Tab[]=["Jobs","Shop","Bag","Wallet"];
const button=(key:string,text:string,disabled=false)=>'<button class="go" data-do="'+key+'" '+(disabled?"disabled":"")+'>'+text+'</button>';

export function dayBook(id:string,send:(action:Record<string,unknown>)=>boolean,
  walk:()=>void,home:(b:Property)=>void,here:()=>Point,toast:(s:string)=>void,focus:()=>void) {
  let book:Life|undefined,counter:Counter|undefined,party:Party=[],place="",view:ResidenceView={};
  let tab:Tab="Jobs",chosen="",last="",offset=0,leaving=false;
  const dialog=el("journal") as HTMLDialogElement,page=el("page"),status=el("feedback");
  const tick=()=>Date.now()+offset;
  const self=()=>party.find(m=>m.id===id);
  const staffName=(key:string)=>key===id?"You":escape(party.find(m=>m.id===key)?.displayName??"Coworker");
  let timer:number|undefined;
  function info(msg:string) {if(dialog.open) status.textContent=msg;else toast(msg);}
  const working=()=>counter?.staff.includes(id);
  const cafe=()=>place==="cafe-corner";
  const flat=()=>inside(place)?.unit && inside(place)?.b.kind==="apartment";
  function findApartment() {
    const p=here(),dist=(b:Property)=>Math.abs(b.door.x-p.x)+Math.abs(b.door.y-p.y);
    return properties.find(b=>b.id===view.apartment?.building)??
      properties.filter(b=>b.kind==="apartment").sort((a,b)=>dist(a)-dist(b))[0];
  }
  function open(next:Tab) {
    if(!book) return toast("Joining the city. Try again in a moment.");
    tab=next;chosen="";status.textContent="";
    if(!dialog.open) dialog.showModal();
    paint();
    page.scrollTop=0;
  }
  el("lifeTools").innerHTML=labels.slice(0,3).map(t=>'<button id="life'+t+'" title="'+t+'">'+icon(t.toLowerCase())+t+'</button>').join("");
  for(const t of labels.slice(0,3)) el("life"+t).onclick=()=>open(t);
  el("purse").onclick=()=>open("Wallet");
  el("tipJob").onclick=()=>open("Jobs");
  el("fold").onclick=()=>dialog.close();
  dialog.onclose=()=>{clearInterval(timer);focus();};
  const nav=dialog.querySelector("nav")!;
  for(const t of labels) {
    const btn=document.createElement("button");
    btn.textContent=t;btn.onclick=()=>open(t);nav.append(btn);
  }
  function paint() {
    if(!book || !dialog.open) return;
    clearInterval(timer);
    dialog.classList.toggle("beside",tab==="Jobs" && cafe());
    const b=book,r=rank(b),next=ranks[r+1];
    el("journalTitle").textContent=tab==="Jobs"?"Kape":tab==="Bag"?"My belongings":tab==="Shop"?"Habi Home":"Wallet";
    el("cash").innerHTML=money(b.coins);
    for(const item of nav.children) item.setAttribute("aria-pressed",String(item.textContent===tab));
    const focused=page.contains(document.activeElement)?(document.activeElement as HTMLElement).dataset:undefined;
    const scroll=page.scrollTop;
    if(tab==="Jobs") {
      if(!counter) {
        page.innerHTML=`<div class="poster">${icon("cup")}<div><small>NOW HIRING · LIWASAN PARK</small>
          <h2>Barista wanted</h2><p>Work solo or share a shift with a friend. Take orders, pull espresso and serve a queue of regulars.</p></div></div>
          <div class="receipt"><b>120 coins per order</b><b>+20 XP</b></div>
          <p>Both helpers earn the full wage and a team bonus. Level up to discover more recipes.</p>
          ${place==="town-square"?button("walk","Walk to Kape"):"<p>Return to the streets of Liwasan to walk to Kape.</p>"}`;
      } else if(self()?.seatId) page.innerHTML=button("stand","Stand up to start work");
      else {
        const result=bar(counter,id,staffName,tick());
        if(typeof result==="string") page.innerHTML=result;
        else {
          page.innerHTML=result.content;
          const animate=result.mount(page);
          animate(tick());
          timer=window.setInterval(()=>animate(tick()),120);
        }
      }
    } else if(tab==="Wallet") {
      page.innerHTML=`<div class="poster">${icon("jobs")}<div><small>KAPE · LEVEL ${r+1}</small>
        <h2>${ranks[r].name}</h2><p>${b.xp} XP · ${next?next.xp-b.xp+" XP to "+next.name:"All recipes unlocked"} · ${b.served} served</p></div></div>
        <h3>Achievements</h3><div class="stamps">${badges.map(a=>'<p class="'+(a.earned(b)?"earned":"")+'"><b>'+(a.earned(b)?"★ ":"☆ ")+a.name+'</b><br>'+a.goal+'</p>').join("")}</div>
        <h3>Recent activity</h3>${b.history.map(h=>'<div class="receipt"><span>'+escape(h.note)+'</span><b>'+(h.amount>0?"+":"")+h.amount+'</b></div>').join("")}`;
    } else {
      const shop=tab==="Shop";
      const item=furnishings.find(f=>f.id===chosen);
      const owns=item && b.items.includes(item.id);
      page.innerHTML=`<p>${shop?"Delivered to your bag. Coins have no cash value.":flat()?"Select an item and choose a spot. Replaced items stay in your bag.":view.apartment?"Decorate in your apartment · Unit "+view.apartment.unit:"Get a free apartment key at a Garden Flats leasing desk."}</p>
        ${!shop && place==="town-square"?button("flat",view.apartment?"Walk to my apartment":"Find a nearby apartment"):""}
        <div class="goods">${furnishings.filter(f=>shop || b.items.includes(f.id)).map(f=>{
          const at=b.layout.indexOf(f.id);
          const label=shop?(b.items.includes(f.id)?"Owned":money(f.price)):at===-1?"In bag":spots[at];
          return '<button data-item="'+f.id+'" aria-pressed="'+(chosen===f.id)+'">'+icon(f.id)+'<b>'+f.name+'</b><span>'+label+'</span></button>';
        }).join("")}</div>
        ${!shop && !b.items.length?'<p>Your bag is empty.</p>'+button("store","Browse furniture"):""}
        ${item?`<section class="selectItem"><h3>${item.name}</h3>
        ${!owns?button("buy","Buy for "+item.price+" coins",b.coins<item.price)+(b.coins<item.price?"<p>Earn more coins at Kape.</p>":""):
          shop?button("bag","View in bag"):flat()?'<div class="options">'+item.spots.map(k=>'<button data-slot="'+k+'" '+(b.layout[k]===chosen?"disabled":"")+'>'+spots[k]+(b.layout[k]?" · Replace":"")+'</button>').join("")+
          (b.layout.includes(chosen)?'<button data-slot="-1">Pack away</button>':"")+'</div>':"Place in your apartment · "+item.spots.map(k=>spots[k]).join(", ")}</section>`:""}`;
    }
    if(focused) {
      const buttons=[...page.querySelectorAll("button")];
      (buttons.find(n=>!n.disabled && n.dataset.do===focused.do && n.dataset.choice===focused.choice &&
        n.dataset.item===focused.item && n.dataset.slot===focused.slot)??buttons.find(n=>!n.disabled))?.focus({preventScroll:true});
    }
    page.scrollTop=scroll;
  }
  function act(data:Record<string,unknown>) {
    status.textContent="";
    if(!send(data)) info("Disconnected. Nothing saved. Reconnect and try again.");
  }
  page.onclick=e=>{
    const btn=(e.target as HTMLElement).closest("button");
    if(!btn || !book) return;
    const {do:action,item,choice,slot}=btn.dataset;
    if(item) {
      chosen=item;status.textContent="";paint();
      page.querySelector(".selectItem")?.scrollIntoView({block:"nearest"});
      return;
    }
    if(slot!==undefined) return act({kind:"furnish",slot:Number(slot),item:chosen,version:book.version});
    if(action==="buy") return act({kind:"purchase",item:chosen,version:book.version});
    if(action==="store") return open("Shop");
    if(action==="bag") return open("Bag");
    if(action==="flat") {dialog.close();home(findApartment());return;}
    if(action==="walk") {dialog.close();leaving=true;walk();return;}
    if(action==="stand") return act({kind:"releaseSeat"});
    act({kind:"shift",action,choice,ticket:counter?.order?.id,step:counter?.order?.layers.length});
  };
  return {
    open,info,customer:(reduced:boolean,outgoing=false)=>customerPose(counter,tick(),reduced,outgoing),
    beside:()=>dialog.open && tab==="Jobs" && cafe(),
    workPose:(key:string)=>{
      if(!counter?.staff.includes(key)) return;
      const o=counter.order;
      if(o?.brewer===key && !o.shot) return "pull-coffee";
      if(o?.packed===key) return "carry-cup";
      return "till";
    },
    sync(data:{life?:Life;counter?:Counter;members:Party;serverNow:number;place:string;residence?:ResidenceView}) {
      if(!data.life) return;
      const old=book,was=working();
      const signature=JSON.stringify([data.life.version,data.counter,data.place,data.members.find(m=>m.id===id)?.seatId,data.residence?.apartment]);
      if(signature===last) return;
      last=signature;
      offset=data.serverNow-Date.now();
      party=data.members;view=data.residence??{};book=data.life;place=data.place;counter=data.counter;
      const level=rank(book),lo=ranks[level].xp,hi=ranks[level+1]?.xp;
      el("playerName").textContent=self()?.displayName??"Player";
      el("rank").textContent="Lv "+(level+1)+" · "+ranks[level].name;
      el("coins").innerHTML=money(book.coins);
      el("purse").querySelector("i")!.style.width=(hi?(book.xp-lo)/(hi-lo)*100:100)+"%";
      el("tipJob").hidden=!cafe() && (book.served>0 || place!=="town-square");
      el("tipJob").innerHTML=icon("cup")+"<span>"+(working()?"On shift · Resume":cafe()?"Work at Kape":"First shift · Kape")+"</span> ›";
      if(cafe() && leaving) {leaving=false;open("Jobs");} else paint();
      if(!was && working()) return "arrive";
      if(old && old.version!==book.version) {
        if(book.served>old.served) info("Served! +"+(book.coins-old.coins)+" coins · +20 XP"+(level>rank(old)?" · Promoted to "+ranks[level].name:""));
        else if(book.items.length>old.items.length) info("Purchased "+book.history[0].note+". Saved to your bag.");
        else info("Apartment saved. Close to see your room.");
      }
    }
  };
}
