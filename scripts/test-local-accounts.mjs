// Restart the actual local runtime with a disposable save directory.
// No operator invites, user data or identifying screenshots enter this test.
import assert from "node:assert/strict";
import {once} from "node:events";
import {randomBytes,createHash} from "node:crypto";
import {mkdirSync,mkdtempSync} from "node:fs";
import {resolve} from "node:path";
import {Miniflare} from "miniflare";
import WebSocket from "ws";
import {localRuntime} from "./local-runtime.mjs";
import {setup,enroll,testPort} from "./worker-fixture.mjs";
import {connect,startBrowser,until} from "./test-browser.mjs";

mkdirSync("dist/checks",{recursive:true});
const persist=mkdtempSync(resolve("dist/checks/account-test-"));
const {origin,options}=await localRuntime({port:await testPort(),persist});
const invite=randomBytes(32).toString("base64url");
const hash=createHash("sha256").update(invite).digest("hex");
let host=new Miniflare(options([{hash,expires:Date.now()+600000}]));
let chrome,browser,ws;
async function resume(cookie,buy=false) {
  ws=new WebSocket(origin.replace("http:","ws:")+"/ws",{origin,headers:{Cookie:cookie}});
  await once(ws,"open");
  let result,life;
  ws.on("message",data=>{
    const m=JSON.parse(data);
    if(typeof m.ok==="boolean") {
      assert.ok(m.ok);
      result??=m.data;
    }
    if(m.type==="presence") life=m.life;
  });
  ws.send(JSON.stringify({seq:1,actionId:crypto.randomUUID(),intention:{kind:"resume"}}));
  await until(()=>result && life,"account sync");
  if(buy) {
    assert.equal(life.coins,2500);
    ws.send(JSON.stringify({seq:2,actionId:crypto.randomUUID(),intention:{kind:"purchase",item:"fern",version:0}}));
    await until(()=>life.version===1,"saved purchase");
  }
  assert.equal(life.coins,2320);
  assert.deepEqual(life.items,["fern"]);
  const closed=once(ws,"close");
  ws.close();
  await closed;
  return result;
}
try {
  await host.ready;
  chrome=startBrowser("local-profile-"+crypto.randomUUID());
  await until(chrome.url,"test browser");
  browser=await connect(chrome.url());
  const a=await setup(browser,origin);
  const {cookie}=await enroll(a,"Sam",invite,false,{name:"Sam Cruz",look:"look1:132526344"});
  const before=await resume(cookie,true);
  assert.equal(before.avatar,"look1:132526344");
  await host.dispose();
  host=new Miniflare(options([]));
  await host.ready;
  const session=await fetch(origin+"/api/session",{headers:{Cookie:cookie}});
  assert.equal(session.status,200);
  assert.equal((await session.json()).displayName,"Sam Cruz");
  const after=await resume(cookie);
  assert.equal(before.memberId,after.memberId);
  assert.equal(before.avatar,after.avatar);
  assert.deepEqual(before.position,after.position);
  console.log("Account, wallet, bag, profile, session and return position survived a local server restart.");
} finally {
  ws?.terminate();
  if(browser) await browser.close();
  else chrome?.child.kill();
  await host.dispose();
}
