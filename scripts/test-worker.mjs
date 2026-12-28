import assert from "node:assert/strict";
import {createHash,randomBytes} from "node:crypto";
import {readFileSync} from "node:fs";
import {once} from "node:events";
import {createServer} from "node:net";
import {gzipSync} from "node:zlib";
import {build} from "esbuild";
import {Miniflare,convertV4MiniflareOptions} from "miniflare";
import WebSocket from "ws";
import {connect,startBrowser,until,errors} from "./test-browser.mjs";

const config=JSON.parse(readFileSync("wrangler.jsonc","utf8"));
assert.equal(config.vars.PILOT_OPEN,"false");
assert.equal(config.workers_dev,false);
assert.equal(config.preview_urls,false);
assert.equal(config.routes,undefined);
const {outputFiles}=await build({entryPoints:[config.main],bundle:true,format:"esm",write:false,external:["cloudflare:*"]});
const script=outputFiles[0].text;
console.log("Local Worker bundle, gzip bytes",gzipSync(script).length);
const codes=Array.from({length:4},()=>randomBytes(32).toString("base64url"));
const invites=codes.map((code,i)=>({hash:createHash("sha256").update(code).digest("hex"),expires:Date.now()+(i===3?-1:3600000)}));
const server=createServer().listen(0,"127.0.0.1");
await once(server,"listening");
const port=server.address().port;
await new Promise(resolve=>server.close(resolve));
const origin="http://localhost:"+port;
const options=(open)=>convertV4MiniflareOptions({
  host:"127.0.0.1",port,cf:false,name:config.name,script,modules:true,unsafeInspectDurableObjects:true,
  compatibilityDate:config.compatibility_date,
  durableObjects:{PILOT:{className:config.durable_objects.bindings[0].class_name,useSQLite:true}},
  bindings:open?{LOCAL_ORIGIN:origin,PILOT_OPEN:"true",INVITES:JSON.stringify(invites)}:config.vars,
  assets:{directory:config.assets.directory,binding:"ASSETS",routerConfig:{has_user_worker:true,invoke_user_worker_ahead_of_assets:true}}
});
const mf=new Miniflare(options(false));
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
    await until(()=>replies.length,"reply to "+intention.kind,30000);
    return replies.shift();
  }
  return {act,roster:()=>roster,frames:()=>frames,reason:()=>reason,ws};
}
async function browserSession(page) {
  const {cookies}=await page.call("Network.getCookies",{urls:[origin]});
  const c=cookies.find(c=>c.name==="__Host-commons");
  assert.ok(c?.secure && c.httpOnly && c.sameSite==="Strict" && c.path==="/" && c.domain==="localhost","host session flags");
  return c.name+"="+c.value;
}
async function newDevice(page) {
  if(page.device) await page.call("WebAuthn.removeVirtualAuthenticator",page.device);
  page.device=await page.call("WebAuthn.addVirtualAuthenticator",{options:{
    protocol:"ctap2",transport:"internal",hasResidentKey:true,hasUserVerification:true,
    isUserVerified:true,automaticPresenceSimulation:true
  }});
}
async function setup(browser) {
  const page=await browser.open("ana",origin+"/",true);
  await page.call("WebAuthn.enable");
  await newDevice(page);
  await until(()=>page('document.querySelector("#gateForm")?.hidden===false'),"sign-in form");
  return page;
}
async function enroll(page,name,code,recover=false) {
  await page(`document.getElementById("${recover?"gateRecover":"gateJoin"}").click();
    document.getElementById("gateName").value=${JSON.stringify(name)};
    document.getElementById("gateCode").value=${JSON.stringify(code)};
    document.getElementById("gateGo").click()`);
  await until(async()=>{
    const {ready,message}=await page('({ready:!document.querySelector("#codes").hidden,message:document.querySelector("#gateStatus").textContent})');
    if(!ready && !message.startsWith("Follow")) throw Error(message);
    return ready;
  },"verified registration");
  const secrets=await page('document.querySelector("#codes pre").textContent.split(/\\s+/)');
  assert.equal(secrets.length,2);
  return {cookie:await browserSession(page),secrets};
}
let instance,browser;
try {
  await mf.ready;
  assert.equal((await fetch(origin+"/api/session")).status,503);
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
  const a=await setup(browser);
  const one=await enroll(a,"Luna",codes[0]);
  assert.equal((await post("options",{mode:"join",handle:"Kai",code:codes[0]})).status,403);
  assert.equal((await post("options",{mode:"join",handle:"LUNA",code:codes[2]})).status,409);
  const b=await setup(browser);
  const two=await enroll(b,"Dara",codes[1]);
  const first=await player(one.cookie);
  const second=await player(two.cookie);
  // Busy streets intentionally keep a simulation timer. Exercise real sleep
  // before joining, with the verified sockets still attached.
  const object={name:"invited-pilot-v1"};
  const sleep=()=>mf.unsafeEvictDurableObject(config.name,"PilotWorld",{...object,webSockets:"hibernate"});
  await sleep();
  const resume={kind:"resume"};
  assert.equal((await first.act({kind:"join",memberId:"ana"})).ok,false);
  const aJoin=await first.act(resume);
  const bJoin=await second.act(resume);
  assert.ok(aJoin.ok && bJoin.ok);
  const id=aJoin.data.memberId;
  assert.ok(id!=="ana" && id!==bJoin.data.memberId);
  await until(()=>first.roster()?.length===2 && second.roster()?.length===2 && first.frames()>1 && second.frames()>1,"two live players");
  assert.equal((await first.act({kind:"reconnect",memberId:bJoin.data.memberId})).ok,false);
  assert.equal((await first.act({kind:"tableChat",text:"paused"})).ok,false);
  assert.ok((await first.act({kind:"setAvatar",avatar:"avatar2"})).ok);
  await until(()=>second.roster()?.find(m=>m.id===id)?.avatar==="avatar2","shared avatar");
  console.log("Two passkey users, single-use invite, distinct identities, authorized shared updates and chat lock passed");
  console.log("Durable Object hibernation with open sockets passed");
  const destination={x:38,y:41};
  const walk=await first.act({kind:"walk",destination});
  assert.ok(walk.ok && walk.data.path.length);
  await new Promise(r=>setTimeout(r,walk.data.stepDurationsMs.reduce((a,b)=>a+b,0)+100));
  const c=await setup(browser);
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
  await sleep().catch(e=>{if(!e.message.includes("not currently running")) throw e;});
  const returned=await player(recovered.cookie);
  const result=await returned.act(resume);
  assert.equal(result.data.memberId,id);
  assert.equal(result.data.avatar,"avatar2");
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
