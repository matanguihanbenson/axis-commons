import type { loadDolls } from "./dolls.js";
import {Container,Graphics,type Sprite} from "pixi.js";
import type {Point} from "../../../src/protocol.js";
import {lift,near} from "../../../src/world/city/decks.js";
import {climateAt} from "../../../src/world/city/climate.js";
import {closet,desk,floorOf,front,inside,levelName,location,numbers,properties,property,switchAt,threshold,units,
  type BuildingIntent,type Property,type ResidenceView} from "../../../src/world/city/properties.js";
import {suiteArt} from "./suiteArt.js";
import type {Visit} from "./visits.js";

export function buildings(canvas:HTMLCanvasElement,here:()=>Point,walk:(to:Point)=>void,
  approach:(p:Point,run:()=>void)=>void,send:(i:BuildingIntent|{kind:"setAvatar";avatar:string})=>boolean,
  close:()=>void,notify:(s:string)=>void,dolls:Awaited<ReturnType<typeof loadDolls>>) {
  const root=new Container();
  root.addChild(new Graphics().rect(-2300,-1700,5400,4000).fill(0x131a30));
  root.visible=false;
  const panel=document.getElementById("residence")!;
  let at:ReturnType<typeof location>,view:ResidenceView={},art:Sprite|undefined;
  let last="",painted="",place="",mode:"lift"|"desk"|"release"|"wardrobe"|"main"="main";
  const mine=()=>{
    const key=at && view[at.b.kind];
    return key?.building===at?.b.id?key?.unit:undefined;
  };
  function command(action:BuildingIntent["action"],value?:number,building?:string) {
    canvas.focus({preventScroll:true});
    send({kind:"building",action,value,building});
  }
  function enter(b:Property) {
    close();
    approach(b.door,()=>command("enter",undefined,b.id));
  }
  function present(next:typeof mode) {
    mode=next;render();
    if(mode==="main") canvas.focus({preventScroll:true});
    else panel.querySelector<HTMLElement>("select,button")?.focus({preventScroll:true});
  }
  function elevator() {approach(lift,()=>present("lift"));}
  function reception() {approach(desk,()=>present("desk"));}
  function exit() {approach(front,()=>command("exit"));}
  function lights() {approach(switchAt,()=>command("lights"));}
  function change() {approach(closet,()=>present("wardrobe"));}
  function unlock(n:number) {approach(threshold(n),()=>command("unlock",n));}
  function title(s:string) {
    const el=document.createElement("strong");el.textContent=s;panel.append(el);
  }
  function button(id:string,label:string,run:()=>void) {
    const el=document.createElement("button");
    el.id=id;el.textContent=label;el.onclick=run;panel.append(el);
    return el;
  }
  function render() {
    const selected=panel.querySelector<HTMLSelectElement>("#chooseUnit")?.value;
    const focused=panel.contains(document.activeElement)?document.activeElement?.id:undefined;
    panel.replaceChildren();panel.hidden=!at || at.floor===-1 && mode==="main";
    if(!at || panel.hidden) return;
    const {b,floor,unit}=at,hotel=b.kind==="hotel",key=mine();
    const room=hotel?"Room":"Apartment";
    const keyLabel=key?room+" "+key:hotel?"Check in at reception":"Get a key at the desk";
    const back=()=>button("closeBuildingMenu","Back",()=>present("main"));
    if(mode==="lift") {
      title("Elevator · "+keyLabel);
      for(let to=b.garage?-1:0;to<=b.levels;to++) {
        const label=to===-1?"B1":to===0?"Lobby":String(to);
        const own=key && floorOf(key)===to;
        const el=button("floor"+to,label+(own?" ★":""),()=>command("lift",to));
        el.disabled=to===floor;
        el.setAttribute("aria-label",levelName(to)+(own?" · Your key":""));
        if(own || !key && to===0) el.className="primary";
      }
      back();return;
    }
    if(mode==="desk") {
      if(key) {
        title(keyLabel+" · Floor "+floorOf(key));
        button("deskLift","Elevator",elevator);
        button("releaseAsk",hotel?"Check out":"Return key",()=>present("release"));
      } else if(view[b.kind]) {
        const other=view[b.kind]!,address=property(other.building)!;
        title("Return your key first at "+address.name+" · "+address.door.x+" / "+address.door.y);
      } else {
        title(hotel?"Check in · Free stay":"Choose an apartment · Free");
        const list=document.createElement("select");
        list.id="chooseUnit";list.setAttribute("aria-label","Vacant rooms");
        for(const n of numbers(b)) if(!view.taken?.includes(n))
          list.add(new Option(room+" "+n+" · Floor "+floorOf(n),String(n)));
        panel.append(list);
        // Another guest may have taken the highlighted room while this menu was open.
        if(selected!==undefined) list.value=selected;
        const claim=button("claimKey",list.length?"Get key":"Full",()=>command("claim",Number(list.value)));
        claim.className="primary";
        const availability=()=>{
          claim.disabled=!list.value;
          if(list.length) claim.textContent=list.value?"Get key":"Choose another room";
        };
        list.onchange=availability;availability();
        if(focused==="chooseUnit" || focused==="claimKey") {
          const target=focused==="claimKey" && !claim.disabled?claim:list;
          target.focus({preventScroll:true});
        }
      }
      back();return;
    }
    if(mode==="release") {
      title("Release "+keyLabel+"? Another player can take this room.");
      button("returnKey","Return key",()=>command("release"));back();return;
    }
    if(mode==="wardrobe") {
      title("Wardrobe");
      ["Coral scarf","Sky scarf","Mint hat","Plum cap"].forEach((name,i)=>button("look"+i,name,()=>{
        send({kind:"setAvatar",avatar:"avatar"+i});present("main");
      }));
      back();return;
    }
    if(unit) {
      title(b.name+" · "+room+" "+unit);
      button("toHall","Hallway",exit);
      button("lamps",view.dim?"Lights on":"Lights off",lights);
      button("wardrobe","Wardrobe",change);
    } else {
      title(b.name+" · "+keyLabel);
      if(!floor) button("reception",hotel?"Reception":"Leasing desk",reception);
      button("callLift","Elevator",elevator);
      if(!floor) button("toStreet","Street",exit);
      else if(key && floorOf(key)===floor) button("myDoor","Unlock "+key,()=>unlock(key)).className="primary";
      else if(key) title("Your door is on floor "+floorOf(key));
    }
  }
  panel.addEventListener("keydown",e=>{
    if(e.key==="Escape") present("main");
  });
  return {
    root,elevator,
    sync(next:string,data:ResidenceView={},clock=0) {
      const state=JSON.stringify([next,data]);
      const room=inside(next);
      const dark=room && climateAt(clock).night;
      const style=[next,data.dim,dark,data.hotel?.unit,data.apartment?.unit].join("/");
      if(state!==last) {
        if(place!==next || at && mine()!==data[at.b.kind]?.unit) mode="main";
        last=state;place=next;at=location(place);view=data;
        render();
      }
      root.visible=!!room;
      if(room && painted!==style) {
        painted=style;
        art?.destroy({texture:true,textureSource:true});
        art=root.addChild(suiteArt(room,mine(),!!view.dim,!!dark,dolls));
      }
    },
    visit(v:Visit) {
      if(v.sprite!=="apartment" && v.sprite!=="hotel") return false;
      const b=properties.find(b=>b.center.x===v.tile.x && b.center.y===v.tile.y);
      if(b) enter(b);
      return !!b;
    },
    find(kind:Property["kind"]) {
      const p=here(),distance=(b:Property)=>Math.hypot(p.x-b.door.x,p.y-b.door.y);
      enter(property(view[kind]?.building)??properties.filter(b=>b.kind===kind).sort((a,b)=>distance(a)-distance(b))[0]);
    },
    click(p:Point) {
      if(!at || at.floor<0) return false;
      const tile={x:Math.floor(p.x/48),y:Math.floor(p.y/48)};
      const {floor,unit}=at;
      if(mode!=="main") present("main");
      if(!unit && tile.x<=1 && Math.abs(tile.y-lift.y)<=1) elevator();
      else if((unit || !floor) && tile.y>=9 && Math.abs(tile.x-front.x)<=1) exit();
      else if(!floor && tile.x>=5 && tile.x<=9 && tile.y<=3) reception();
      else if(unit && tile.x===1 && tile.y>=7) change();
      else if(unit && (tile.x===11 && tile.y===5 || tile.x===5 && tile.y===2)) lights();
      else if(floor && !unit && tile.y<=3) {
        const n=units(floor).find(k=>Math.abs(threshold(k).x*48+24-p.x)<44);
        if(n) unlock(n);else walk(tile);
      } else walk(tile);
      return true;
    },
    interact() {
      const p=here();
      if(place==="town-square") {
        const b=properties.find(b=>near(p,b.door));
        if(b) enter(b);
        return !!b;
      }
      if(!at || at.floor===-1) return false;
      if(!at.unit && near(p,lift)) elevator();
      else if(!at.floor && near(p,desk)) reception();
      else if(at.unit && near(p,closet)) change();
      else if(at.unit && near(p,switchAt)) lights();
      else if((!at.floor || at.unit) && near(p,front)) exit();
      else {
        const door=at.floor && !at.unit && units(at.floor).find(n=>near(p,threshold(n)));
        if(door) unlock(door);else notify("Move closer or choose a control below.");
      }
      return true;
    }
  };
}
