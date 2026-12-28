import {DurableObject} from "cloudflare:workers";
import {Accounts} from "./accounts";
import {guard,json,Refusal,settings,type Settings} from "./http";
import {Live} from "./live";
import {migrate} from "./schema";
import {Budget} from "./budget";

interface Env extends Settings {
  PILOT:DurableObjectNamespace<PilotWorld>;
  ASSETS:Fetcher;
}
const closed=()=>json({message:"The pilot is closed. Check back when your host opens it."},503);
const refused=(e:unknown)=>e instanceof Refusal?json({message:e.message},e.status):
  json({message:"The server could not confirm the save. Reconnect and check your account."},503);

export default {
  async fetch(request,env) {
    const path=new URL(request.url).pathname;
    if(path!=="/ws" && !path.startsWith("/api/")) return env.ASSETS.fetch(request);
    const config=settings(env);
    if(path==="/api/health") return config?json({status:"open"}):closed();
    if(!config) return closed();
    try {
      guard(request,config);
      return await env.PILOT.getByName("invited-pilot-v1").fetch(request);
    } catch(e) {return refused(e);}
  }
} satisfies ExportedHandler<Env>;

export class PilotWorld extends DurableObject<Env> {
  private accounts?:Accounts;
  private budget?:Budget;
  private live?:Live;
  private next=Infinity;
  private cleanupAt=Infinity;
  private requests=new Map<string,number>();
  private window=0;

  constructor(ctx:DurableObjectState,env:Env) {
    super(ctx,env);
    const config=settings(env);
    if(!config) {
      for(const ws of ctx.getWebSockets()) ws.close(4001);
      return;
    }
    const budget=this.budget=new Budget(ctx.storage,config.reserve);
    migrate(budget.storage);
    this.accounts=new Accounts(budget.storage,config,(id,hash)=>this.live?.revoke(id,hash));
    this.cleanupAt=this.accounts.nextCleanup();
    this.live=new Live(ctx,this.accounts,()=>this.schedule(),budget,config.capacity);
    // A wake can be the pending alarm itself. Preserve an earlier alarm
    // and avoid writing the same deadline on every socket reactivation.
    ctx.blockConcurrencyWhile(async()=>{
      this.next=await ctx.storage.getAlarm()??Infinity;
      this.schedule();
    });
  }

  private schedule() {
    const due=Math.min(this.live?.deadline()??Infinity,this.cleanupAt);
    if(due>=this.next || !Number.isFinite(due)) return;
    this.next=due;
    this.budget?.charge("writes");
    this.ctx.waitUntil(this.ctx.storage.setAlarm(due));
  }

  async fetch(req:Request) {
    const config=settings(this.env);
    const budget=this.budget;
    if(!config || !this.accounts || !this.live || !budget) return closed();
    budget.begin();
    budget.charge("http");
    try {
      const path=guard(req,config);
      if(Date.now()-this.window>=60000) {
        this.window=Date.now();
        this.requests.clear();
      }
      const ip=req.headers.get("CF-Connecting-IP")??"local";
      const hits=(this.requests.get(ip)??0)+1;
      if(hits>60 || this.requests.size>=128) throw new Refusal(429,"Too many requests. Wait a minute and retry.");
      this.requests.set(ip,hits);
      // Always let a player revoke their session. A refused upgrade is
      // also surfaced on /api/session so the UI stops automatic retries.
      if(path!=="/api/logout" && budget.status()!=="below 70%")
        return json({paused:true,message:"New joins are paused to protect the daily allowance. Your saved progress is unchanged. Try again after 00:00 UTC."},503);
      const hash=await this.accounts.token(req);
      if(path==="/ws") return this.live.open(hash);
      const response=await this.accounts.route(path,req,hash);
      if(path==="/api/options" || path==="/api/verify") {
        this.cleanupAt=this.accounts.nextCleanup();
        this.schedule();
      }
      return response;
    } catch(e) {return refused(e);}
    finally {budget.end();budget.save();}
  }

  webSocketMessage(ws:WebSocket,raw:string|ArrayBuffer) {
    this.budget?.begin();
    this.budget?.charge("inbound");
    try {this.live?.message(ws,raw);}
    finally {this.budget?.end();this.budget?.save(!this.live?.size);}
  }
  webSocketClose(ws:WebSocket) {
    this.live?.close(ws);
    if(!this.live?.size) this.budget?.save(true);
  }
  webSocketError(ws:WebSocket) {
    this.live?.close(ws,1011);
    if(!this.live?.size) this.budget?.save(true);
  }

  alarm() {
    this.next=Infinity;
    this.budget?.begin();
    try {
      this.budget?.charge("alarms");
      if(this.accounts && Date.now()>=this.cleanupAt) {
        this.accounts.cleanup();
        this.cleanupAt=this.accounts.nextCleanup();
      }
      this.live?.alarm();
      this.schedule();
    } finally {
      this.budget?.end();
      this.budget?.save(!this.live?.size);
    }
  }
}
