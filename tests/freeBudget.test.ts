import assert from "node:assert/strict";
import test from "node:test";
import {estimate,free} from "../scripts/freeBudget.js";
import {heartbeat,pilot,sessionDue} from "../src/world/pilot.js";
import {seatChanges,type SavedSeat} from "../src/world/seatChanges.js";

test("an active user replaces application heartbeats and the missing reply deadline still wins",()=>{
  assert.equal(heartbeat(60_000,0,0),"ping");
  assert.equal(heartbeat(60_000,0,15_000),"wait");
  assert.equal(heartbeat(90_001,0,90_000),"close");
  assert.ok(pilot.heartbeatMs+pilot.sessionCheckMs<pilot.replyTimeoutMs);
  assert.ok(pilot.replyTimeoutMs<pilot.staleMs);
  assert.equal(sessionDue(1000),true);
  assert.equal(sessionDue(15_999,1000),false);
  assert.equal(sessionDue(16_000,1000),true);
});

test("an all-day object shares checkpoints and duration across players and islands",()=>{
  const day={players:100,hours:1,activeHours:24,peak:10,actionsPerSecond:1};
  const model=estimate(day);
  assert.equal(model.totals.gbSeconds,11059.2);
  assert.equal(model.checkpoints,2880);
  assert.equal(model.heartbeats,6000);
  assert.equal(model.totals.requests,19705);
  assert.equal(model.status,"close");
  const shorter=estimate({...day,activeHours:12});
  assert.equal(shorter.status,"below 70%");
  assert.equal(shorter.totals.requests,model.totals.requests);
  assert.equal(shorter.totals.gbSeconds,model.totals.gbSeconds/2);
  assert.equal(estimate({...day,activeHours:12,other:{writes:free.writes}}).status,"blocked");
  assert.throws(()=>estimate({...day,peak:1}));
});

test("a hundred simultaneous players cannot fit the pilot or the daily action budget",()=>{
  const busy=estimate({players:100,hours:24,activeHours:24,peak:100,actionsPerSecond:4});
  assert.equal(busy.actions,34_560_000);
  assert.equal(busy.capacity,true);
  assert.deepEqual(busy.exceeded,["requests","reads"]);
  assert.equal(busy.status,"blocked");
});

test("only a known regular cadence can replace full idle heartbeat and read reserves",()=>{
  const scenario={players:100,hours:24,activeHours:24,peak:100,actionsPerSecond:.1};
  const regular=estimate({...scenario,regular:true});
  assert.equal(regular.heartbeats,0);
  assert.equal(regular.totals.requests,44605);
  assert.equal(regular.totals.reads,2642300);
  assert.equal(regular.capacity,true);
  const reserved=estimate(scenario);
  assert.equal(reserved.totals.reads,3362300);
  assert.ok(reserved.totals.reads<free.reads);
  assert.ok(estimate({...scenario,actionsPerSecond:.2}).exceeded.includes("reads"));
});

test("only changed seats incur writes, including hold expiry and swaps",()=>{
  const a={seat:"A",member:"one",held_until:null},b={seat:"B",member:"two",held_until:null};
  const rows=(...s:SavedSeat[])=>new Map(s.map(r=>[r.seat,r]));
  const held={...b,held_until:4000};
  assert.deepEqual(seatChanges(rows(a,b),rows(b,a)),{release:[],add:[],update:[]});
  assert.deepEqual(seatChanges(rows(a,b),rows(a,held)),{release:[],add:[],update:[held]});
  assert.deepEqual(seatChanges(rows(a,held),rows(a)),{release:["B"],add:[],update:[]});
  const first={...b,seat:"A"},second={...a,seat:"B"};
  assert.deepEqual(seatChanges(rows(a,b),rows(first,second)),{release:["A","B"],add:[first,second],update:[]});
});
