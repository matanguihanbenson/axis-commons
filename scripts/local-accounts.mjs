import {randomBytes,createHash} from "node:crypto";
import {resolve} from "node:path";
import {Miniflare} from "miniflare";
import {localRuntime} from "./local-runtime.mjs";

if(!process.stdout.isTTY) throw Error("Start npm run play in a private terminal. Invitations cannot be printed to logs.");
const {origin,options}=await localRuntime({port:5173,persist:resolve(".local/accounts")});
const codes=Array.from({length:2},()=>randomBytes(32).toString("base64url"));
const expires=Date.now()+86400000;
const invites=codes.map(code=>({hash:createHash("sha256").update(code).digest("hex"),expires}));
const mf=new Miniflare(options(invites));
try {
  await mf.ready;
  const check=await fetch(origin+"/api/health");
  if(!check.ok) throw Error("The local account server did not open. Stop the other preview on port 5173 and retry.");
  console.log("Axis Commons · "+origin+" · local saves in .local/accounts");
  console.log("Sign in with a passkey or use one private invitation per new player.");
  console.log("Unused invitations expire in 24 hours or when this process stops.\n"+codes.join("\n"));
  await new Promise(resolve=>{
    for(const signal of ["SIGINT","SIGTERM"]) process.once(signal,resolve);
  });
} catch(error) {
  if(error.code!=="ERR_ADDRESS_IN_USE") throw error;
  console.error("Port 5173 is in use. Local saves are unchanged. Stop the preview with Ctrl+C in its terminal, then run npm run play again.");
  process.exitCode=1;
} finally {await mf.dispose();}
