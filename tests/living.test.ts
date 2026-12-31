import test from "node:test";
import assert from "node:assert/strict";
import {Living,rank,badges,type Accounts} from "../src/world/living.js";
import {Kape,recipes,pastries,customers,type ShiftIntent} from "../src/world/kape.js";
import {createTestWorld} from "../src/world/factory.js";
import {isEnvelope,presence} from "../src/realtime.js";
import {PresenceWire,restoreRoster} from "../src/presenceWire.js";

function shift(pair=true) {
  let now=100000;
  const books=new Living(),shop=new Kape(books);
  const act=(id:string,action:ShiftIntent["action"],choice?:string,step?:number)=>{
    const ticket=shop.view().order?.id;
    return shop.act(id,{kind:"shift",action,ticket,choice,step},now);
  };
  assert.equal(act("a","join").ok,true);
  if(pair) assert.equal(act("b","join").ok,true);
  function prepare() {
    const order=shop.view().order!;
    assert.ok(!act("a","take").ok);
    now+=1500;
    assert.ok(act("a","take").ok);
    assert.ok(!act("a","take").ok);
    assert.ok(!act("a","pack","wrong").ok);
    const barista=pair?"b":"a";
    assert.ok(act(barista,"start").ok);
    if(pair) assert.ok(act("a","pack",pastries[order.pastry]).ok);
    assert.ok(!act(barista,"pull").ok);
    now+=2100;
    assert.ok(act(barista,"pull").ok);
    assert.ok(!act("a","add","fake",0).ok);
    assert.ok(!act("a","serve",customers[order.guest].name).ok);
    recipes[order.recipe].steps.forEach((step,i)=>{
      assert.ok(act(barista,"add",step,i).ok);
      assert.ok(!act(barista,"add",step,i).ok);
    });
    assert.ok(!act("a","serve",customers[order.next].name).ok);
    return {kind:"shift",ticket:order.id,action:"serve",choice:customers[order.guest].name} as const;
  }
  return {shop,books,act,prepare,serve:(i:ShiftIntent)=>shop.act("a",i,now)};
}

test("shared ticket accepts concurrent work at separate stations and pays once in one atomic save",()=>{
  const {shop,act,books,prepare,serve}=shift();
  let saves=0,fail=true;
  const records:Accounts=[];
  books.attach([],next=>{if(fail) throw Error("disk");saves++;records.push(...next);});
  assert.ok(!act("c","join").ok);
  assert.ok(!act("c","start").ok);
  const ticket=prepare();
  assert.equal(saves,0);
  assert.ok(!serve(ticket).ok);
  assert.equal(shop.view().order?.id,ticket.ticket);
  for(const id of ["a","b"]) assert.equal(books.read(id).coins,2500);
  fail=false;
  assert.ok(serve(ticket).ok);
  assert.ok(!serve(ticket).ok);
  assert.equal(saves,1);
  const reloaded=new Living();
  reloaded.attach(records,()=>{});
  for(const id of ["a","b"]) {
    const account=reloaded.read(id);
    assert.deepEqual([account.coins,account.shared,account.perfect,account.xp],[2695,1,1,20]);
    assert.equal(badges.filter(b=>b.earned(account)).length,3);
  }
});

test("remaining worker finishes after disconnect and an idle replacement earns nothing",()=>{
  const {shop,books,prepare,serve,act}=shift();
  const t=prepare();
  shop.leave("b");
  assert.ok(act("c","join").ok);
  assert.ok(serve(t).ok);
  assert.equal(books.read("a").coins,2670);
  for(const id of ["b","c"]) assert.equal(books.read(id).coins,2500);
  shop.leave("c");shop.leave("a");
  assert.equal(shop.view().order,undefined);
});

test("solo coworker handles pastry, experience advances ranks, history stays bounded",()=>{
  const {books,prepare,serve,shop:shiftState}=shift(false);
  let previous=-1;
  for(let n=0;n<18;n++) {
    const recipe=shiftState.view().order!.recipe;
    assert.notEqual(recipe,previous);
    assert.ok(recipe<rank(books.read("a"))+3);
    previous=recipe;
    assert.ok(serve(prepare()).ok);
  }
  const b=books.read("a");
  assert.equal(b.history.length,8);
  assert.equal(b.served,18);
  assert.equal(b.shared,0);
  assert.equal(rank(b),3);
});

test("private wallet and apartment layout reject stale writes, overspending, unowned and invalid placements",()=>{
  const books=new Living();
  const buy=(item:string,version=books.read("a").version)=>books.shop("a",{kind:"purchase",item,version},false);
  const place=(item:string,slot:number,owner=true)=>books.shop("a",{kind:"furnish",item,slot,version:books.read("a").version},owner);
  assert.ok(buy("free money"));
  assert.ok(place("tank",0));
  assert.equal(buy("tank"),undefined);
  assert.ok(buy("tank"));
  assert.ok(buy("fern",0));
  assert.ok(buy("mint"));
  assert.equal(buy("fern"),undefined);
  assert.ok(place("tank",0,false));
  assert.ok(place("tank",5));
  assert.equal(place("tank",0),undefined);
  assert.equal(place("fern",0),undefined);
  assert.equal(place("fern",2),undefined);
  assert.deepEqual(books.read("a").layout,[null,null,"fern",null,null,null]);
  assert.equal(place("fern",-1),undefined);
  assert.equal(books.read("a").coins,1600);
  assert.equal(books.read("a").items.length,2);
  assert.equal(books.read("b").items.length,0);
});

test("only people inside Kape can work, only the keyholder inside a flat can decorate, and roster deltas stay private",()=>{
  const {world}=createTestWorld();
  world.join("ana");world.join("ben");
  let n=0;
  const act=(intent:unknown)=>{
    const env={actionId:"test"+n,seq:++n,intention:intent};
    assert.ok(isEnvelope(env));
    return world.handle("ana",env).result;
  };
  assert.ok(!act({kind:"shift",action:"join"}).ok);
  const wire=new PresenceWire(),a={},b={};
  const read=(who:string,socket:object)=>JSON.parse(presence(world,who,world.snapshotBatch(),wire,socket));
  const first=read("ana",a);
  read("ben",b);
  assert.equal(read("ben",b).life,undefined);
  assert.ok(act({kind:"purchase",item:"tank",version:0}).ok);
  assert.ok(!act({kind:"furnish",slot:0,item:"tank",version:1}).ok);
  const updated=restoreRoster(read("ana",a),first)!;
  assert.equal(updated.life?.coins,1780);
  assert.ok(!JSON.stringify(read("ben",b)).includes("aquarium"));
  assert.ok(!world.getSnapshot().life);
  const next=restoreRoster(read("ana",a),updated);
  assert.deepEqual(next?.life,updated.life);
  assert.ok(!isEnvelope({seq:1,actionId:"forge",intention:{kind:"shift",action:"pay"}}));
  world.join("ana","cafe-corner");
  assert.ok(act({kind:"shift",action:"join"}).ok);
  assert.equal(world.getSnapshot("town-square","ben").counter,undefined);
  world.disconnect("ana");
  assert.equal(world.kape.view().order,undefined);
});
