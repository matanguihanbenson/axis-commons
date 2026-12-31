import assert from "node:assert/strict";
import test from "node:test";
import {features,readLook,firstLook,validName,validHandle} from "../src/world/character.js";
import {outfitFor} from "../web/src/isometric/wardrobe.js";
import {createTestWorld} from "../src/world/factory.js";
import {PresenceWire,restoreRoster} from "../src/presenceWire.js";
import {presence} from "../src/realtime.js";

test("character options validate on the host and produce the same outfit in every scene",()=>{
  const {world}=createTestWorld();
  world.join("ana");
  for(const invalid of ["","look1:999999999","look1:01234","look1:0000000000","admin","__proto__","look1:00000 000"]) {
    assert.equal(world.setAvatar("ana",invalid).ok,false);
  }
  assert.ok(validName("Mía Lin"));
  assert.ok(!validName("S t a f f") && !validName("<b>") && !validHandle("staff") && validHandle("city_5"));
  const indexes=readLook(firstLook)!;
  features.forEach(([,choices],i)=>choices.forEach((_,n)=>{
    const digits=[...indexes];digits[i]=n;
    const look="look1:"+digits.join("");
    assert.ok(world.setAvatar("ana",look).ok);
    assert.deepEqual(outfitFor("member/ana",look),outfitFor("ana",look));
    for(const val of Object.values(outfitFor("ana",look))) assert.notEqual(val,undefined);
  }));
  assert.ok(world.setAvatar("ana","avatar2").ok);
});

test("ordered roster updates round-trip exactly across moves, private stamps, changes and missing packets",()=>{
  const {world,store}=createTestWorld(()=>1000);
  world.join("ana");world.join("ben");
  const sockets=[{},{}],wire=new PresenceWire();
  const read=(id:string,index:number,batch=world.snapshotBatch())=>
    JSON.parse(presence(world,id,batch,wire,sockets[index]));
  const a=read("ana",0),b=read("ben",1);
  assert.ok(world.walk("ana",{x:38,y:43}).ok);
  store.addAward("ana","secret");
  const batch=world.snapshotBatch();
  const da=read("ana",0,batch),db=read("ben",1,batch);
  assert.equal(da.type,"roster");
  assert.equal(typeof da.members[1],"number");
  assert.equal(JSON.stringify(db).includes("secret"),false);
  for(const [id,row] of [["ana",restoreRoster(da,a)],["ben",restoreRoster(db,b)]] as const) {
    const {sequence,...value}=row!;
    assert.deepEqual(value,JSON.parse(presence(world,id,batch)));
  }
  assert.equal(restoreRoster(read("ana",0),a),undefined);
  assert.equal(read("ben",0).type,"presence");
  world.disconnect("ana");
  const after=restoreRoster(read("ben",1),restoreRoster(db,b));
  assert.deepEqual(after?.members.map(m=>m.id),["ben"]);
});
