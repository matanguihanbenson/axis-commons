import {admissionSettings} from "../src/world/freeQuota";
export interface Settings {
  PILOT_CONNECTIONS?:string;
  PILOT_RESERVED_PERCENT?:string;
  PILOT_OPEN:string;
  INVITES?:string;
  LOCAL_ORIGIN?:string;
}

export class Refusal extends Error {
  constructor(readonly status:number,message="That request was refused. Sign in again.") {super(message);}
}

export function json(body:unknown,status=200,cookie?:string) {
  const headers=new Headers({"Cache-Control":"no-store","X-Content-Type-Options":"nosniff"});
  if(cookie) headers.set("Set-Cookie",cookie);
  return Response.json(body,{status,headers});
}

export function settings(env:Settings) {
  const local=env.LOCAL_ORIGIN;
  if(local && !/^http:\/\/localhost:\d{4,5}$/.test(local)) return;
  if(env.PILOT_OPEN!=="true" || !env.INVITES) return;
  const origin=local || "https://commons.pr-axisdev.com";
  try {
    const invites:unknown=JSON.parse(env.INVITES);
    if(!Array.isArray(invites) || invites.length>100 ||
        !invites.every(i=>typeof i?.hash==="string" && /^[a-f0-9]{64}$/.test(i.hash) &&
          Number.isSafeInteger(i.expires))) return;
    const limits=admissionSettings(env.PILOT_CONNECTIONS,env.PILOT_RESERVED_PERCENT);
    if(!limits) return;
    return {origin,rpID:new URL(origin).hostname,...limits,
      invites:new Map<string,number>(invites.map(i=>[i.hash,i.expires]))};
  } catch {return;}
}
export type Config=NonNullable<ReturnType<typeof settings>>;

export function guard(request:Request,config:Config) {
  const url=new URL(request.url);
  if(url.origin!==config.origin || url.search || (request.headers.has("Origin") &&
     request.headers.get("Origin")!==config.origin)) throw new Refusal(403);
  const path=url.pathname;
  if(path==="/api/session" && request.method==="GET") return path;
  if(request.headers.get("Origin")!==config.origin) throw new Refusal(403);
  if(path==="/ws") {
    if(request.method!=="GET" || request.headers.get("Upgrade")?.toLowerCase()!=="websocket")
      throw new Refusal(426);
    return path;
  }
  if(!["/api/options","/api/verify","/api/logout"].includes(path)) throw new Refusal(404);
  if(request.method!=="POST" || request.headers.get("X-Commons")!=="1" ||
      request.headers.get("Content-Type")!=="application/json") throw new Refusal(403);
  return path;
}

export async function readBody(req:Request):Promise<Record<string,unknown>> {
  const reader=req.body?.getReader();
  if(!reader) throw new Refusal(400);
  const bytes=new Uint8Array(32768);
  let length=0;
  for(;;) {
    const {done,value}=await reader.read();
    if(done) break;
    if(length+value.byteLength>bytes.length) {
      void reader.cancel();
      throw new Refusal(413);
    }
    bytes.set(value,length);
    length+=value.byteLength;
  }
  try {
    const data=JSON.parse(new TextDecoder().decode(bytes.subarray(0,length)));
    if(data && typeof data==="object" && !Array.isArray(data)) return data;
  } catch { /* Malformed input never reaches the verifier. */ }
  throw new Refusal(400);
}
