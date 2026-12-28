import assert from "node:assert/strict";
import test from "node:test";
import {streetSchedule} from "../src/world/city/streetClock.js";

test("Worker street steps stay on phase through timer jitter",()=>{
  const next=streetSchedule(100);
  assert.deepEqual(next(199),{elapsed:0,delay:1});
  assert.deepEqual(next(201),{elapsed:100,delay:99});
  assert.deepEqual(next(322),{elapsed:100,delay:78});
  assert.deepEqual(next(400),{elapsed:100,delay:100});
});

test("delayed Worker callbacks repay physics time with a yield between batches",()=>{
  const next=streetSchedule(0);
  let elapsed=0;
  for(let now=1648;now<5000;) {
    const step=next(now);
    assert.ok(step.elapsed<=200 && step.elapsed%100===0);
    assert.ok(step.delay>=1);
    elapsed+=step.elapsed;
    now+=step.delay+7;
  }
  assert.equal(elapsed,4900);
  assert.deepEqual(next(4000000),{elapsed:200,delay:1});
});
