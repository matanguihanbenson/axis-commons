import assert from "node:assert/strict";
import {createHash,randomBytes} from "node:crypto";
import {readFileSync} from "node:fs";
import {once} from "node:events";
import {createServer} from "node:net";
import {gzipSync} from "node:zlib";
import {build} from "esbuild";
import {Miniflare,convertV4MiniflareOptions} from "miniflare";
import {until} from "./test-browser.mjs";

export async function pilotFixture({plugins=[],assets,open=false,inspect=false}={}) {
  const config=JSON.parse(readFileSync("wrangler.jsonc","utf8"));
  assert.equal(config.vars.PILOT_OPEN,"false");
  assert.equal(config.workers_dev,false);
  assert.equal(config.preview_urls,false);
  assert.equal(config.routes,undefined);
  const {outputFiles}=await build({plugins,entryPoints:[config.main],bundle:true,format:"esm",write:false,external:["cloudflare:*"]});
  const script=outputFiles[0].text;
  console.log("Local Worker bytes",Buffer.byteLength(script),"gzip",gzipSync(script).length);
  const codes=Array.from({length:4},()=>randomBytes(32).toString("base64url"));
  const invites=codes.map((code,i)=>({hash:createHash("sha256").update(code).digest("hex"),expires:Date.now()+(i===3?-1:3600000)}));
  const server=createServer().listen(0,"127.0.0.1");
  await once(server,"listening");
  const port=server.address().port;
  await new Promise(resolve=>server.close(resolve));
  const origin="http://localhost:"+port;
  const options=(open,reserve="0")=>convertV4MiniflareOptions({
    host:"127.0.0.1",port,cf:false,name:config.name,script,modules:true,unsafeInspectDurableObjects:true,
    ...(inspect?{inspectorPort:0}:{}),
    compatibilityDate:config.compatibility_date,
    durableObjects:{PILOT:{className:config.durable_objects.bindings[0].class_name,useSQLite:true}},
    bindings:open?{LOCAL_ORIGIN:origin,PILOT_OPEN:"true",PILOT_RESERVED_PERCENT:reserve,INVITES:JSON.stringify(invites)}:config.vars,
    assets:{directory:assets??config.assets.directory,binding:"ASSETS",routerConfig:{has_user_worker:true,invoke_user_worker_ahead_of_assets:true}}
  });
  const mf=new Miniflare(options(open));
  return {mf,origin,codes,options,config};
}

export async function browserSession(page) {
  const {cookies}=await page.call("Network.getCookies");
  const c=cookies.find(c=>c.name==="__Host-commons");
  assert.ok(c?.secure && c.httpOnly && c.sameSite==="Strict" && c.path==="/" && c.domain==="localhost","host session flags");
  return c.name+"="+c.value;
}
export async function newDevice(page) {
  if(page.device) await page.call("WebAuthn.removeVirtualAuthenticator",page.device);
  page.device=await page.call("WebAuthn.addVirtualAuthenticator",{options:{
    protocol:"ctap2",transport:"internal",hasResidentKey:true,hasUserVerification:true,
    isUserVerified:true,automaticPresenceSimulation:true
  }});
}
export async function setup(browser,origin) {
  const page=await browser.open("ana",origin+"/",true);
  await page.call("WebAuthn.enable");
  await newDevice(page);
  await until(()=>page('document.querySelector("#gateForm")?.hidden===false'),"sign-in form");
  return page;
}
export async function enroll(page,name,code,recover=false) {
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
