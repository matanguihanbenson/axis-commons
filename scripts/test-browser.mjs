import { spawn } from "node:child_process";
import WebSocket from "ws";
import {existsSync,writeFileSync} from "node:fs";
import {resolve} from "node:path";
import {setTimeout as wait} from "node:timers/promises";

const cache=process.env.PLAYWRIGHT_BROWSERS_PATH || process.env.LOCALAPPDATA+"/ms-playwright";
const shell=cache+"/chromium_headless_shell-1243/chrome-headless-shell-win64/chrome-headless-shell.exe";
const chromePath=process.env.CHROME_PATH || (existsSync(shell)?shell:cache+"/chromium-1243/chrome-win64/chrome.exe");
const errors=[];
async function until(test,message,timeout=90000) {
  const end=Date.now()+timeout;
  while(Date.now()<end) {
    if(errors.length) throw Error(errors.join("\n"));
    if(await test()) return;
    await wait(160);
  }
  throw Error("Timed out waiting for "+message);
}

function startBrowser(name="fps-browser") {
  const profile=resolve("dist/checks",name);
  const child=spawn(chromePath,["--headless=new","--enable-gpu","--enable-unsafe-swiftshader","--no-first-run","--disable-extensions",
    "--disable-background-timer-throttling","--disable-backgrounding-occluded-windows","--disable-renderer-backgrounding",
    "--remote-debugging-port=0","--user-data-dir="+profile,"--window-size=1280,800","about:blank"],
    {stdio:["ignore","ignore","pipe"],windowsHide:true});
  let url="";
  child.stderr.on("data",b=>{url ||= b.toString().match(/DevTools listening on (ws:\/\/\S+)/)?.[1]??"";});
  child.on("error",err=>errors.push(err.message));
  return {child,url:()=>url};
}

async function connect(url) {
  const ws=new WebSocket(url);
  await new Promise((yes,no)=>ws.once("open",yes).once("error",no));
  const waiting=new Map();
  ws.on("message",data=>{
    const msg=JSON.parse(data);
    if(msg.method==="Runtime.consoleAPICalled" && msg.params.type==="error") console.error(msg.params.args[0]?.description??msg.params.args[0]?.value);
    if(msg.method==="Runtime.exceptionThrown") errors.push(msg.params.exceptionDetails.exception?.description??"Script error");
    const op=waiting.get(msg.id);
    if(op) {
      waiting.delete(msg.id);
      clearTimeout(op.timer);
      if(msg.error) op.no(Error(msg.error.message));else op.yes(msg.result);
    }
  });
  ws.once("close",()=>{
    for(const op of waiting.values()) {clearTimeout(op.timer);op.no(Error("Test browser closed"));}
    waiting.clear();
  });
  let id=0;
  function send(method,params={},sessionId) {
    return new Promise((yes,no)=>{
      const key=++id;
      const timer=setTimeout(()=>no(Error("No response from "+method)),120000);
      waiting.set(key,{yes,no,timer});
      ws.send(JSON.stringify({id:key,method,params,sessionId}));
    });
  }
  async function open(member,origin,isolated=false) {
    const context=isolated?await send("Target.createBrowserContext"):{};
    const targetId=
      (await send("Target.createTarget",{url:"about:blank",newWindow:true,...context})).targetId;
    const {sessionId}=await send("Target.attachToTarget",{targetId,flatten:true});
    const call=(name,params)=>send(name,params,sessionId);
    await call("Runtime.enable");
    await call("Emulation.setDeviceMetricsOverride",{width:1280,height:800,mobile:false,deviceScaleFactor:1});
    const page=await call("Page.navigate",{url:origin+"?member="+member});
    if(page.errorText) throw Error("Could not load local game for "+member+" "+page.errorText);
    const evaluate=async expression=>{
      const r=await call("Runtime.evaluate",{expression,returnByValue:true,awaitPromise:true});
      if(r.exceptionDetails) throw Error(member+" "+r.exceptionDetails.exception.description);
      return r.result.value;
    };
    evaluate.call=call;
    evaluate.profile=async start=>{
      if(start) {
        await call("Profiler.enable");
        return call("Profiler.start");
      }
      const {profile}=await call("Profiler.stop");
      await call("Profiler.disable");
      const counts=new Map();
      for(const {callFrame:f,hitCount} of profile.nodes) {
        const name=(f.functionName||"(anonymous)")+" "+f.url.split("/").at(-1).split("?")[0]+":"+(f.lineNumber+1);
        counts.set(name,(counts.get(name)??0)+hitCount);
      }
      return [...counts.entries()].sort((a,b)=>b[1]-a[1]).slice(0,20);
    };
    evaluate.capture=async path=>writeFileSync(path,Buffer.from((await call("Page.captureScreenshot",{format:"png"})).data,"base64"));
    return evaluate;
  }
  return {open,close:async()=>{
    if(ws.readyState===WebSocket.OPEN) await send("Browser.close").catch(()=>{});
    ws.close();
  }};
}
export {startBrowser,connect,until,errors};
