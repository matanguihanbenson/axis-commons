import type {PilotStorage} from "./budget";
import {createWorld} from "../src/world/factory";
import {pilot} from "../src/world/pilot";
import {seatChanges,type SavedSeat} from "../src/world/seatChanges";
import type {Registration} from "../src/world/city/decks";
import type {Tenancy} from "../src/world/city/properties";
import type {Checkpoint} from "../src/world/checkpoint";
import type {MemberRecord,DrinkRecord,OrbitRequest,LotRecord,HouseRecord} from "../src/world/store";

type Saved={
  people:Array<{id:string;avatar?:string;visit?:number;drink?:DrinkRecord}>;
  pairs:Array<[string,string]>;
  requests:OrbitRequest[];
  lots:LotRecord[];
  houses:HouseRecord[];
};

// Only the pilot's durable outcomes cross this boundary. A new host builds
// fresh traffic. Never write animation frames or a trail of coordinates.
export class Game {
  readonly world;
  readonly store;
  private values=new Map<string,string>();
  private previousSeats=new Map<string,SavedSeat>();
  private awards=new Set<string>();
  private lastCheckpoint=0;
  private sql:PilotStorage["sql"];

  constructor(private db:PilotStorage,live:Set<string>) {
    this.sql=db.sql;
    for(const {name,body} of this.sql.exec<{name:string;body:string}>("SELECT name,body FROM progress"))
      this.values.set(name,body);
    const members=this.sql.exec<{id:string;displayName:string;avatar:string|null}>(
      "SELECT id,coalesce(nickname,handle) displayName,avatar FROM accounts"
    ).toArray().map(m=>({...m,avatar:m.avatar??undefined}));
    const {world,store}=createWorld(members);
    this.world=world;
    this.store=store;
    world.liveCalendar=true;
    // A small, private row per active earner. No global save for each
    // ingredient. Payouts use the same transaction as the incoming action.
    const books:import("../src/world/living").Accounts=[];
    for(const [key,body] of this.values) if(key.startsWith("life/")) {
      books.push([key.slice(5),JSON.parse(body)]);
      this.values.delete(key);
    }
    world.life.attach(books,changes=>db.transactionSync(()=>{
      for(const [id,book] of changes)
        this.sql.exec("INSERT INTO progress VALUES(?,?) ON CONFLICT(name) DO UPDATE SET body=excluded.body","life/"+id,JSON.stringify(book));
    }));
    world.cars.attach(this.file<Registration>("cars"));
    world.residences.attach(this.file<Tenancy>("rooms"));
    const saved=this.read<Saved>("social");
    if(saved) {
      for(const p of saved.people) {
        if(p.avatar && !store.getAvatar(p.id)) {
          store.setAvatar(p.id,p.avatar);
          this.saveLook(p.id);
        }
        if(p.visit) store.setMemberLastVisit(p.id,p.visit);
        if(p.drink) store.saveDrink(p.drink);
      }
      for(const [a,b] of saved.pairs) store.addOrbitPair(a,b);
      for(const req of saved.requests) store.addOrbitRequest(req);
      for(const lot of saved.lots) store.saveLot(lot);
      for(const house of saved.houses) store.saveHouse(house);
    }
    const state=this.read<ReturnType<typeof world.progress>>("player");
    if(state) world.restoreProgress(state);
    const checkpoint=db.kv.get<Checkpoint>("return-v1");
    if(checkpoint) world.restore(checkpoint);
    for(const {member,stamp} of this.sql.exec<{member:string;stamp:string}>("SELECT member,stamp FROM awards")) {
      this.awards.add(JSON.stringify([member,stamp]));
      store.addAward(member,stamp);
    }
    for(const row of this.sql.exec<SavedSeat>("SELECT * FROM seats")) {
      const {seat,member,held_until}=row;
      this.previousSeats.set(seat,row);
      const entry=store.getSeat(seat);
      if(!entry) continue;
      if(held_until===null && live.has(member)) {
        entry.occupant=member;
        store.setMemberSeat(member,seat);
      } else {
        entry.heldFor=member;
        entry.heldUntil=held_until??Date.now()+30000;
      }
      store.saveSeat(entry);
    }
    for(const id of live) {
      if(!world.join(id).ok) throw Error("Could not restore a connected member.");
    }
    world.runAlarm();
    this.flush();
  }

  register(member:MemberRecord) {
    if(!this.store.getMember(member.id)) this.store.addMember(member);
  }

  saveLook(id:string) {
    const avatar=this.store.getAvatar(id);
    if(avatar) this.sql.exec("UPDATE accounts SET avatar=? WHERE id=? AND avatar IS NOT ?",avatar,id,avatar);
  }

  private file<T>(name:string) {
    return {
      load:()=>this.read<Array<[string,T]>>(name)??[],
      save:(value:Array<[string,T]>)=>this.write(name,value)
    };
  }

  private read<T>(key:string):T|undefined {
    const value=this.values.get(key);
    if(value!==undefined) return JSON.parse(value);
  }

  private write(key:string,value:unknown) {
    const body=JSON.stringify(value);
    if(this.values.get(key)===body) return;
    this.sql.exec("INSERT INTO progress VALUES(?,?) ON CONFLICT(name) DO UPDATE SET body=excluded.body",key,body);
    this.values.set(key,body);
  }

  checkpoint(force=false) {
    if(!force && Date.now()-this.lastCheckpoint<pilot.checkpointMs) return;
    this.db.kv.put("return-v1",this.world.checkpoint());
    this.lastCheckpoint=Date.now();
  }

  // Called inside the same synchronous transaction as the accepted action.
  flush() {
    const store=this.store;
    const members=store.listMembers();
    const data:Saved={
      people:members.map(({id})=>({id,visit:store.getMemberLastVisit(id),drink:store.getDrink(id)})),
      pairs:store.getOrbitPairs(), requests:store.getOrbitRequests(),
      lots:store.listLots(), houses:store.listHouses()
    };
    this.write("social",data);
    this.write("player",this.world.progress());
    const seats=new Map<string,SavedSeat>();
    for(const s of store.listSeats()) {
      const member=s.occupant??s.heldFor;
      if(member) seats.set(s.id,{seat:s.id,member,held_until:s.heldUntil});
    }
    const {release,add,update}=seatChanges(this.previousSeats,seats);
    for(const seat of release) this.sql.exec("DELETE FROM seats WHERE seat=?",seat);
    for(const row of add) this.sql.exec("INSERT INTO seats VALUES(?,?,?)",row.seat,row.member,row.held_until);
    for(const row of update) this.sql.exec("UPDATE seats SET held_until=? WHERE seat=?",row.held_until,row.seat);
    this.previousSeats=seats;
    for(const {id} of members) for(const stamp of store.listAwards(id)) {
      const key=JSON.stringify([id,stamp]);
      if(this.awards.has(key)) continue;
      this.sql.exec("INSERT INTO awards VALUES(?,?)",id,stamp);
      this.awards.add(key);
    }
  }
}
