import {rank,type Living} from "./living.js";
import type {ServerResult} from "../protocol.js";

export const customers=[
  {name:"Ligaya",role:"gardener",usual:0},{name:"Nico",role:"engineer",usual:1},
  {name:"May",role:"doctor",usual:2},{name:"Jun",role:"postman",usual:3},
  {name:"Bea",role:"shopper",usual:4},{name:"Tomas",role:"elder",usual:5},
  {name:"Isa",role:"florist",usual:1},{name:"Dani",role:"student",usual:2}
];
export const recipes=[
  {name:"Café latte",steps:["Milk","Foam"]},
  {name:"Iced mocha",steps:["Cocoa","Milk","Ice"]},
  {name:"Salted caramel",steps:["Caramel","Milk","Foam"]},
  {name:"Choco cloud",steps:["Cocoa","Foam","Cocoa"]},
  {name:"Iced caramel",steps:["Ice","Milk","Caramel"]},
  {name:"Double cloud",steps:["Milk","Foam","Caramel","Cocoa"]}
];
export const pastries=["Pandesal","Ensaymada","Ube roll"];
export const toppings=["Milk","Foam","Ice","Cocoa","Caramel"];
export const actions=["join","leave","take","pack","start","pull","add","serve"] as const;
export type ShiftIntent={kind:"shift";action:typeof actions[number];ticket?:string;choice?:string;step?:number};
export type Ticket={
  id:string;number:number;guest:number;next:number;recipe:number;pastry:number;
  arrived:number;taken?:string;packed?:string;started?:number;shot?:string;gold?:boolean;
  layers:string[];contributors:string[];previous?:number;brewer?:string;
};
export type Counter={staff:string[];order?:Ticket};
const ok:ServerResult={ok:true};
const fail=(message:string):ServerResult=>({ok:false,message});
export const extracted=(ms:number)=>ms>=1800 && ms<=3900;

// Demand advances only at a staffed counter. Arrival and shot timing need
// no background alarms, animation messages or database writes.
export class Kape {
  private serial=0;
  private staff=new Set<string>();
  private order?:Ticket;
  constructor(private books:Living, private conditions:()=>{hour:number;temperature:number;weather:string}
    =()=>({hour:8,temperature:24,weather:"Clear"})) {}
  onDuty(id:string) {return this.staff.has(id);}
  view():Counter {return {staff:[...this.staff],order:this.order};}
  leave(id:string) {
    if(!this.staff.delete(id)) return;
    if(!this.staff.size) this.order=undefined;
  }
  private next(now:number) {
    const number=++this.serial;
    const guest=this.order?.next??Math.floor(Math.random()*customers.length);
    const next=(guest+1+Math.floor(Math.random()*(customers.length-1)))%customers.length;
    const level=Math.max(...[...this.staff].map(id=>rank(this.books.read(id))));
    const options=Math.min(recipes.length,3+level);
    const {hour,temperature,weather}=this.conditions();
    const hot=temperature>=25, chilly=temperature<15 || ["Rain","Drizzle","Snow"].includes(weather);
    const breakfast=hour>=5 && hour<10;
    const menu=recipes.slice(0,options).flatMap(({steps},i)=>{
      if(i===this.order?.recipe) return [];
      const seasonal=steps.includes("Ice")?hot:chilly;
      const usual=customers[guest].usual===i;
      return Array<number>(1+(usual?4:0)+(seasonal?3:0)).fill(i);
    });
    const recipe=menu[Math.floor(Math.random()*menu.length)];
    const pastry=breakfast && Math.random()<.5?0:Math.floor(Math.random()*pastries.length);
    this.order={id:crypto.randomUUID(),number,guest,next,recipe,pastry,
      arrived:now+1500,layers:[],contributors:[],previous:this.order?.guest};
  }
  act(id:string,i:ShiftIntent,now:number):ServerResult {
    const {action,choice}=i;
    if(action==="leave") {this.leave(id);return ok;}
    if(action==="join") {
      if(this.onDuty(id)) return ok;
      if(this.staff.size>=2) return fail("Both Kape stations are staffed. Come back when a spot opens.");
      this.staff.add(id);
      if(!this.order) this.next(now);
      return ok;
    }
    const o=this.order;
    if(!o || !this.onDuty(id)) return fail("Clock in at Kape before serving customers.");
    if(i.ticket!==o.id) return fail("That order closed. Check the new ticket.");
    if(!o.taken) {
      if(action!=="take" || now<o.arrived) return fail("Wait for the customer, then take their order.");
      o.taken=id;
    } else if(action==="pack" && !o.packed) {
      if(choice!==pastries[o.pastry]) return fail("Check the pastry on the ticket. The bag is still empty.");
      o.packed=id;
    } else if(action==="start" && o.started===undefined) {
      o.started=now;
      o.brewer=id;
    } else if(action==="pull" && o.started!==undefined && !o.shot) {
      const elapsed=now-o.started;
      if(elapsed<1000) return fail("The espresso is still dripping. Stop it after one second.");
      o.gold=extracted(elapsed);
      o.shot=id;
    } else if(action==="add" && o.shot && i.step===o.layers.length) {
      const expected=recipes[o.recipe].steps[o.layers.length];
      if(!expected || expected!==choice) return fail("Check the next layer. Your drink is unchanged.");
      o.layers.push(expected);
    } else if(action==="serve") {
      if(!o.shot || o.layers.length!==recipes[o.recipe].steps.length || !o.packed && this.staff.size>1)
        return fail("Finish the drink and bag the pastry before serving.");
      if(choice!==customers[o.guest].name) return fail("Check the customer name. Your tray is still ready.");
      const ids=[...this.staff].filter(worker=>o.contributors.includes(worker) || worker===id);
      const error=this.books.payroll(ids,recipes[o.recipe].name,!!o.gold,now-o.arrived<=60000);
      if(error) return fail(error);
      this.next(now);
      return ok;
    } else return fail("That step has changed. Follow the current ticket.");
    if(!o.contributors.includes(id)) o.contributors.push(id);
    return ok;
  }
}
