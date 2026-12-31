// One bounded account record. Currency has no exchange, transfer or cash-out.
export const spots=["Coffee table","Entry table","Bookshelf","Lounge floor","Entry floor","Sofa"] as const;
export const furnishings=[
  {id:"fern",name:"Little fern",price:180,spots:[0,1,2]},
  {id:"lamp",name:"Sunset lamp",price:360,spots:[0,1,2]},
  {id:"tank",name:"Reef aquarium",price:720,spots:[0,1,2]},
  {id:"brew",name:"Coffee station",price:520,spots:[0,1,2]},
  {id:"ocean",name:"Lagoon rug",price:450,spots:[3,4]},
  {id:"rose",name:"Hibiscus rug",price:560,spots:[3,4]},
  {id:"mango",name:"Mango sofa",price:1200,spots:[5]},
  {id:"mint",name:"Seaglass sofa",price:1850,spots:[5]}
];
export const ranks=[
  {name:"Trainee",xp:0},{name:"Barista",xp:60},{name:"Coffee artist",xp:160},{name:"Head barista",xp:360}
];
export type Life={
  version:number;coins:number;xp:number;served:number;shared:number;perfect:number;decorated:boolean;
  items:string[];layout:(string|null)[];history:{note:string;amount:number}[];
};
export const badges=[
  {name:"First pour",goal:"Serve your first drink",earned:(l:Life)=>l.served>0},
  {name:"In sync",goal:"Complete a ticket together",earned:(l:Life)=>l.shared>0},
  {name:"Golden shot",goal:"Serve a perfectly timed espresso",earned:(l:Life)=>l.perfect>0},
  {name:"Housewarming",goal:"Decorate your apartment",earned:(l:Life)=>l.decorated},
  {name:"Regulars",goal:"Serve ten customers",earned:(l:Life)=>l.served>=10}
];
export const rank=(l:Life)=>ranks.filter(r=>l.xp>=r.xp).length-1;
export type DecorIntent={kind:"furnish";item:string;slot:number;version:number};
export type ShopIntent={kind:"purchase";item:string;version:number};

function starter():Life {
  return {version:0,coins:2500,xp:0,served:0,shared:0,perfect:0,decorated:false,items:[],
    layout:spots.map(()=>null),history:[{note:"Welcome allowance",amount:2500}]};
}
export type Accounts=[string,Life][];
export class Living {
  private books=new Map<string,Life>();
  private save?:(changes:Accounts)=>void;
  attach(rows:Accounts,save:(changes:Accounts)=>void) {
    this.books=new Map(rows);
    this.save=save;
  }
  read(id:string) {
    let book=this.books.get(id);
    if(!book) this.books.set(id,book=starter());
    return book;
  }
  private commit(ids:string[],update:(l:Life)=>void) {
    const next:Accounts=ids.map(id=>{
      const l=structuredClone(this.read(id));
      l.version++;
      update(l);
      l.history.length=Math.min(l.history.length,8);
      return [id,l];
    });
    // Both paychecks must commit together before either player sees a change.
    try {this.save?.(next);}
    catch {return "Could not save progress. Your balance and items are unchanged. Retry the action.";}
    for(const [id,l] of next) this.books.set(id,l);
  }
  payroll(ids:string[],order:string,gold:boolean,tip:boolean) {
    const team=ids.length===2;
    const pay=120+(gold?30:0)+(tip?20:0)+(team?25:0);
    return this.commit(ids,l=>{
      l.served++;
      if(team) l.shared++;
      if(gold) l.perfect++;
      l.xp+=20;
      l.coins+=pay;
      l.history.unshift({note:"Kape · "+order,amount:pay});
    });
  }
  shop(id:string,i:ShopIntent|DecorIntent,inApartment:boolean) {
    const l=this.read(id),item=furnishings.find(f=>f.id===i.item);
    if(l.version!==i.version) return "That bag has changed. Check your items and try again.";
    if(!item) return "Choose an item from the store. Nothing changed.";
    const owned=l.items.includes(item.id);
    if(i.kind==="purchase") {
      if(owned) return "You already own this item. Find it in your bag.";
      if(l.coins<item.price) return "You need more coins. Try a shift at Kape.";
      return this.commit([id],b=>{
        b.items.push(item.id);
        b.coins-=item.price;
        b.history.unshift({note:item.name,amount:-item.price});
      });
    }
    if(!inApartment) return "Unlock your own apartment before decorating.";
    if(!owned) return "Buy this item before placing it.";
    const at=l.layout.indexOf(item.id);
    if(i.slot===at || i.slot!==-1 && !item.spots.includes(i.slot)) return "Choose a different marked spot.";
    return this.commit([id],b=>{
      if(at>=0) b.layout[at]=null;
      if(i.slot>=0) {
        b.layout[i.slot]=item.id;
        b.decorated=true;
      }
    });
  }
}
