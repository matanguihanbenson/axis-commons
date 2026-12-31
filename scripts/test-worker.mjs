import assert from "node:assert/strict";
import {mkdirSync} from "node:fs";
import {once} from "node:events";
import WebSocket from "ws";
import {connect,startBrowser,until,errors} from "./test-browser.mjs";
import {pilotFixture,enroll,newDevice,setup} from "./worker-fixture.mjs";

const {mf,origin,codes,options,config}=await pilotFixture();
const sockets=[];
const url=origin.replace("http:","ws:")+"/ws";
const post=(route,body,headers={},cookie="")=>fetch(origin+"/api/"+route,{
  method:"POST",headers:{Origin:origin,"Content-Type":"application/json","X-Commons":"1",Cookie:cookie,...headers},
  body:JSON.stringify(body)
});
async function player(cookie) {
  const ws=new WebSocket(url,{origin,headers:{Cookie:cookie}});
  sockets.push(ws);
  let roster,frames=0,seq=0,reason;
  const replies=[];
  ws.on("message",raw=>{
    const value=JSON.parse(raw);
    if(value.type==="presence") roster=value.members;
    if(value.type==="city") frames++;
    if(typeof value.ok==="boolean") replies.push(value);
  });
  ws.on("close",code=>reason=code);
  await once(ws,"open");
  async function act(intention) {
    ws.send(JSON.stringify({seq:++seq,actionId:crypto.randomUUID(),intention}));
    await until(()=>replies.length || reason!==undefined,"reply to "+intention.kind,30000);
    if(!replies.length) throw Error("Socket closed with "+reason+" while waiting for "+intention.kind);
    return replies.shift();
  }
  return {act,roster:()=>roster,frames:()=>frames,reason:()=>reason,ws};
}
let instance,browser;
try {
  await mf.ready;
  assert.equal((await fetch(origin+"/api/session")).status,503);
  await mf.setOptions(options(true,"71"));
  const paused=await fetch(origin+"/api/session");
  assert.equal(paused.status,503);
  assert.ok((await paused.json()).paused);
  assert.equal((await post("logout",{})).status,200);
  const refused=await once(new WebSocket(url,{origin}),"error");
  assert.match(refused[0].message,/503/);
  await mf.setOptions(options(true));
  assert.equal((await fetch(origin+"/api/session")).status,401);
  assert.equal((await post("options",{mode:"login"},{Origin:"https://example.org"})).status,403);
  assert.equal((await post("options",{mode:"login"},{"X-Commons":""})).status,403);
  assert.equal((await post("options",{mode:"join",handle:"Jules",code:codes[3]})).status,403);
  const bad=new WebSocket(url,{origin});
  const [failure]=await once(bad,"error").catch(error=>[error]);
  assert.match(failure.message,/401/);
  console.log("Closed pilot, origin, CSRF, expired invite and anonymous socket checks passed");
  instance=startBrowser("pilot-"+crypto.randomUUID());
  await until(instance.url,"test browser");
  browser=await connect(instance.url());
  const a=await setup(browser,origin);
  mkdirSync("dist/checks",{recursive:true});
  await a.capture("dist/checks/sign-in.png");
  await a('document.getElementById("gateJoin").click()');
  assert.equal(await a('document.querySelectorAll("#starter [data-feature]").length'),9);
  await a.capture("dist/checks/create-character.png");
  for(const width of [360,1280]) {
    await a.call("Emulation.setDeviceMetricsOverride",{width,height:800,mobile:false,deviceScaleFactor:1});
    assert.equal(await a('document.getElementById("admission").scrollWidth <= innerWidth'),true);
    if(width===360) await a.capture("dist/checks/create-mobile.png");
  }
  await a('document.getElementById("gateBack").click()');
  const join={mode:"join",handle:"Luna",code:codes[0]};
  assert.equal((await post("options",{...join,avatar:"look1:999999999"})).status,400);
  assert.equal((await post("options",{...join,nickname:"System"})).status,400);
  const profile={name:"Luna May",look:"look1:132526344"};
  const one=await enroll(a,"Luna",codes[0],false,profile);
  assert.equal((await post("options",{mode:"join",handle:"Kai",code:codes[0]})).status,403);
  assert.equal((await post("options",{mode:"join",handle:"LUNA",code:codes[2]})).status,409);
  const b=await setup(browser,origin);
  const two=await enroll(b,"Dara",codes[1]);
  const first=await player(one.cookie);
  const second=await player(two.cookie);
  // Busy streets intentionally keep a simulation timer. Exercise real sleep
  // before joining, with the verified sockets still attached.
  const object={name:"invited-pilot-v1"};
  // The runtime can already have hibernated idle sockets before the test
  // requests eviction. Both paths must restore the same authenticated peers.
  const sleep=()=>mf.unsafeEvictDurableObject(config.name,"PilotWorld",{...object,webSockets:"hibernate"})
    .catch(e=>{if(!e.message.includes("not currently running")) throw e;});
  await sleep();
  const resume={kind:"resume"};
  assert.equal((await first.act({kind:"join",memberId:"ana"})).ok,false);
  const aJoin=await first.act(resume);
  const bJoin=await second.act(resume);
  assert.ok(aJoin.ok && bJoin.ok);
  const id=aJoin.data.memberId;
  assert.equal(aJoin.data.avatar,profile.look);
  assert.notEqual(bJoin.data.avatar,profile.look);
  assert.ok(id!=="ana" && id!==bJoin.data.memberId);
  await until(()=>first.roster()?.length===2 && second.roster()?.length===2 && first.frames()>1 && second.frames()>1,"two live players");
  assert.equal((await first.act({kind:"reconnect",memberId:bJoin.data.memberId})).ok,false);
  assert.equal((await first.act({kind:"tableChat",text:"paused"})).ok,false);
  assert.equal(second.roster().find(m=>m.id===id).displayName,profile.name);
  assert.equal((await first.act({kind:"setAvatar",avatar:"look1:999999999"})).ok,false);
  const updated="look1:011214121";
  assert.ok((await first.act({kind:"setAvatar",avatar:updated})).ok);
  await until(()=>second.roster()?.find(m=>m.id===id)?.avatar===updated,"shared avatar");
  console.log("Two passkey users, single-use invite, distinct identities, authorized shared updates and chat lock passed");
  console.log("Durable Object hibernation with open sockets passed");
  const destination={x:38,y:41};
  const walk=await first.act({kind:"walk",destination});
  assert.ok(walk.ok && walk.data.path.length);
  await new Promise(r=>setTimeout(r,walk.data.stepDurationsMs.reduce((a,b)=>a+b,0)+100));
  const c=await setup(browser,origin);
  const recovered=await enroll(c,"",one.secrets[0],true);
  await until(()=>first.reason()===4001,"revoked socket");
  assert.equal((await fetch(origin+"/api/session",{headers:{cookie:one.cookie}})).status,401);
  assert.equal((await post("options",{mode:"recover",code:one.secrets[1]})).status,403);
  second.ws.close();
  await until(()=>second.reason()!==undefined,"street simulation stops");
  const db=await mf.unsafeGetDurableObjectStorage(config.name,"PilotWorld",object);
  assert.equal((await db.exec("SELECT COUNT(*) n FROM accounts"))[0].n,2);
  assert.equal((await db.exec("SELECT COUNT(*) n FROM passkeys WHERE member=?",id))[0].n,1);
  // Closing the last client can already have put the object to sleep.
  await sleep();
  const returned=await player(recovered.cookie);
  const result=await returned.act(resume);
  assert.equal(result.data.memberId,id);
  assert.equal(result.data.avatar,updated);
  assert.equal((await db.exec("SELECT nickname FROM accounts WHERE id=?",id))[0].nickname,profile.name);
  assert.deepEqual(result.data.position,destination);
  console.log("Recovery, saved tile and cold restart passed");
  const again=await player(two.cookie);
  assert.ok((await again.act(resume)).ok);
  assert.equal((await post("logout",{}, {},two.cookie)).status,200);
  await until(()=>again.reason()===4001,"sign-out closes socket");
  assert.equal((await fetch(origin+"/api/session",{headers:{cookie:two.cookie}})).status,401);
  await b.call("Page.reload");
  await new Promise(r=>setTimeout(r,400));
  await until(()=>b('document.querySelector("#gateForm")?.hidden===false'),"sign-in after logout");
  await b('document.getElementById("gateGo").click()');
  await until(async()=>{
    const msg=await b('document.querySelector("#gateStatus")?.textContent');
    if(msg && !msg.startsWith("Follow")) throw Error(msg);
    return b('document.getElementById("identity")?.textContent==="Dara" && document.getElementById("present").textContent.includes("Luna")');
  },"authenticated game UI");
  await b('document.getElementById("menuButton").click();document.getElementById("editCharacter").click()');
  await until(()=>b('!!document.querySelector(".lookDialog[open]")'),"character editor");
  await b(`const dye=document.querySelector('.lookDialog [data-feature="3"]');
    dye.selectedIndex=4;dye.dispatchEvent(new Event("change",{bubbles:true}));
    document.querySelector(".lookDialog .primary").click()`);
  await until(()=>b('document.getElementById("accountNotice").textContent==="Character saved."'),"character saved");
  assert.equal((await db.exec("SELECT avatar FROM accounts WHERE id=?",bJoin.data.memberId))[0].avatar,"look1:001410100");
  console.log("Profile enrollment, isolation, shared look, recovery and in-game editing passed");
  await newDevice(b);
  await b('document.getElementById("addKey").click()');
  await until(async()=>{
    const notice=await b('document.getElementById("accountNotice").textContent');
    if(notice && notice!=="Second passkey saved.") throw Error(notice);
    return !!notice;
  },"second passkey");
  assert.equal((await db.exec("SELECT COUNT(*) n FROM passkeys WHERE member=?",bJoin.data.memberId))[0].n,2);
  assert.ok(!errors.length);
  await db.exec("UPDATE accounts SET banned=1 WHERE id=?",id);
  returned.ws.send(JSON.stringify({seq:3,actionId:crypto.randomUUID(),intention:{kind:"wave"}}));
  await until(()=>returned.reason()===4001,"ban on live socket");
  assert.equal((await db.exec("SELECT COUNT(*) n FROM sessions WHERE member=?",id))[0].n,0);
  await db.exec("UPDATE accounts SET banned=0 WHERE id=?",id);
  assert.equal((await fetch(origin+"/api/session",{headers:{cookie:recovered.cookie}})).status,401);
  await db.exec("UPDATE sessions SET expires=0 WHERE member=?",bJoin.data.memberId);
  await b('document.getElementById("wave").click()');
  await until(async()=>{
    try {return await b('document.querySelector("#gateForm")?.hidden===false');}
    catch(e) {if(!e.message.includes("context")) throw e;}
  },"expired session returns to sign-in");
  console.log("Passkey login, game UI, second key, sign-out, bans and expiry passed");
} finally {
  for(const ws of sockets) ws.terminate();
  if(browser) await browser.close();
  else instance?.child.kill();
  await mf.dispose();
}
