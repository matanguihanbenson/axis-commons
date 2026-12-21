import assert from "node:assert/strict";
import test from "node:test";
import {createTestWorld} from "../src/world/factory.js";
import {createTownSquareMap,findPath,isWalkable} from "../src/world/map.js";
import {deckId,lift} from "../src/world/city/decks.js";
import {buildingId,closet,desk,fixtures,front,inside,interiorMap,numbers,properties,switchAt,threshold,units,
  type BuildingIntent,type Tenancy} from "../src/world/city/properties.js";
import {Residences} from "../src/world/city/residences.js";
import {TOWN_SQUARE_BUILDING_FOOTPRINTS} from "../src/world/townSquareLayout.js";
import {climateAt} from "../src/world/city/climate.js";
import {lampPosts} from "../src/world/city/streetLamps.js";
import {garages} from "../src/world/city/parking.js";

const apartment=properties.find(p=>p.kind==="apartment" && p.garage)!;
const hotel=properties.find(p=>p.id==="hotel-44-49")!;
const lobby=buildingId(apartment,0),hall=buildingId(apartment,3),suite=buildingId(apartment,3,302);

test("every hotel and apartment has a street door and connected interior paths around furniture",()=>{
  const map=createTownSquareMap();
  assert.equal(properties.length,TOWN_SQUARE_BUILDING_FOOTPRINTS.filter(b=>["hotel","apartment"].includes(b.sprite)).length);
  for(const b of properties) {
    assert.ok(isWalkable(map,b.door),b.id);
    assert.equal(new Set(numbers(b)).size,b.levels*4);
    if(b.garage) assert.deepEqual(b.garage.door,b.door);
  }
  for(const b of [apartment,hotel]) for(const [floor,unit,from,targets] of [
    [0,0,front,[lift,desk]],[3,0,lift,units(3).map(threshold)],[3,302,front,[closet,switchAt]]
  ] as const) {
    const state=inside(buildingId(b,floor,unit))!;
    const section=interiorMap(state);
    for(const obj of fixtures(state)) assert.ok(!isWalkable(section,obj));
    for(const spot of targets) assert.ok(findPath(section,from,spot,new Set()),section.id);
  }
});

test("players share the lobby and corridor, hold separate keys, and cannot walk into someone else's room",()=>{
  let now=100000,seq=0;
  const {world,store}=createTestWorld(()=>now);
  const act=(id:string,action:BuildingIntent["action"],value?:number,building?:string)=>
    world.handle(id,{seq:++seq,actionId:"room"+seq,intention:{kind:"building",action,value,building}}).result.ok;
  for(const id of ["ana","ben"]) {
    world.join(id,"town-square");
    assert.ok(!act(id,"enter",undefined,apartment.id));
    store.setPosition(id,apartment.door);
    assert.ok(act(id,"enter",undefined,apartment.id));
    assert.ok(!act(id,"claim",302));
    assert.ok(!act(id,"lift",3));
    store.setPosition(id,desk);
    assert.ok(!act(id,"claim",305));
    if(id==="ben") assert.ok(!act(id,"claim",302));
    assert.ok(act(id,"claim",id==="ana"?302:301));
    store.setPosition(id,lift);
    assert.ok(!act(id,"lift",99));
    assert.ok(act(id,"lift",3));
    assert.ok(!act(id,"unlock",302));
  }
  assert.equal(world.getSnapshot(hall,"ben").members.length,2);
  assert.equal(world.getSnapshot(hall,"ben").residence?.apartment?.unit,301);
  assert.ok(world.walk("ana",threshold(302)).ok);
  assert.ok(!act("ana","unlock",302));
  now+=15000;
  assert.ok(act("ana","unlock",302));
  assert.equal(world.getPlace("ana"),suite);
  assert.ok(!world.join("ben",suite).ok);
  store.setPosition("ben",threshold(302));
  assert.ok(!act("ben","unlock",302));
  assert.deepEqual(world.getSnapshot(hall,"ben").members.map(m=>m.id),["ben"]);
  assert.ok(!act("ana","lift",0));
  assert.ok(!act("ana","lights"));
  store.setPosition("ana",switchAt);
  assert.ok(act("ana","lights"));
  assert.equal(world.getSnapshot(suite,"ana").residence?.dim,true);
  assert.ok(!act("ana","exit"));
  store.setPosition("ana",front);
  assert.ok(act("ana","exit"));
  assert.equal(world.getPlace("ana"),hall);
  store.setPosition("ana",lift);
  assert.ok(act("ana","lift",-1));
  assert.equal(world.getPlace("ana"),deckId(apartment.id));
  assert.ok(act("ana","lift",3));
  assert.equal(world.getPlace("ana"),hall);
  assert.ok(act("ana","lift",0));
  assert.equal(world.getPlace("ana"),lobby);
  store.setPosition("ana",desk);
  assert.ok(act("ana","release"));
  assert.equal(world.getSnapshot(lobby,"ana").residence?.apartment,undefined);
  store.setPosition("ana",front);
  assert.ok(act("ana","exit"));
  assert.deepEqual(store.getPosition("ana"),apartment.door);
});

test("hotel check-in preserves a separate apartment key across restarts and rolls back failed changes",()=>{
  let rows:Array<[string,Tenancy]>=[];
  const file={load:()=>rows,save:(entries:typeof rows)=>{rows=entries;}};
  const keys=new Residences();
  keys.attach(file);
  const claim=(id:string)=>keys.handle("ana",id,desk,{kind:"building",action:"claim",value:204},()=>false);
  assert.ok(claim(lobby).ok);
  assert.ok(claim(buildingId(hotel,0)).ok);
  const again=new Residences();
  again.attach({...file,save(){throw Error("disk full");}});
  assert.equal(again.view(lobby,"ana").hotel?.building,hotel.id);
  assert.ok(!again.handle("ana",lobby,desk,{kind:"building",action:"release"},()=>false).ok);
  assert.equal(again.view(lobby,"ana").apartment?.unit,204);
  assert.ok(!again.view(lobby,"ben").apartment);
  const noParking=properties.find(b=>!b.garage)!;
  assert.ok(!again.handle("ana",buildingId(noParking,0),lift,{kind:"building",action:"lift",value:-1},()=>true).ok);
});

test("twilight lights overlap sunset and streetlights leave crossings, garage aprons and footpaths open",()=>{
  assert.equal(climateAt(0).lights,0);
  assert.ok(climateAt(600000).lights>0 && climateAt(600000).lights<1);
  assert.equal(climateAt(780000).lights,1);
  assert.equal(climateAt(1440000).lights,0);
  assert.ok(lampPosts.length>1000);
  const map=createTownSquareMap();
  for(const p of lampPosts) {
    assert.ok(isWalkable(map,p.curb));
    assert.ok(garages.every(g=>Math.hypot(g.x-p.curb.x,g.y-p.curb.y)>=1.8));
  }
});
