import {cityPackets,isEnvelope,presence} from "../src/realtime";
import {allowMessage,type RateLimitState} from "../src/world/rateLimit";
import {streetSchedule} from "../src/world/city/streetClock";
import {CityWire} from "../src/world/city/wire";
import {PresenceWire} from "../src/presenceWire";
import {pilot,sessionDue} from "../src/world/pilot";
import {Game} from "./game";
import type {Budget} from "./budget";
import type {Accounts} from "./accounts";
import {Refusal} from "./http";

interface Peer extends RateLimitState {
  id:string;
  handle:string;
  displayName?:string;
  avatar?:string|null;
  hash:string;
  expires:number;
  joined:boolean;
  stream?:boolean;
  regional?:boolean;
  roster?:boolean;
  lastSeen?:number;
  checkedAt?:number;
  joinBy:number;
  seq:number;
}

export class Live {
  private game?:Game;
  private wire=new CityWire();
  private regional=new CityWire(true);
  private rosters=new PresenceWire();
  private clients=new Map<WebSocket,Peer>();
  private timer?:ReturnType<typeof setTimeout>;
  private activityTimer?:ReturnType<typeof setTimeout>;
  private activityAt=Infinity;

  get size(){return this.clients.size;}
  get ticking(){return this.timer!==undefined || this.activityTimer!==undefined;}
  constructor(private ctx:DurableObjectState,private accounts:Accounts,private schedule:()=>void,
      private budget:Budget,private capacity:number) {
    const live=new Set<string>();
    for(const ws of ctx.getWebSockets()) {
      const peer=ws.deserializeAttachment() as Peer|null;
      if(!peer || ws.readyState!==1 || this.accounts.session(peer.hash)?.id!==peer.id) {
        ws.close(4001,"Sign in again.");
        continue;
      }
      peer.checkedAt=Date.now();
      this.clients.set(ws,peer);
      if(peer.joined) live.add(peer.id);
    }
    const db=budget.storage;
    if(live.size || db.kv.get("return-v1")) {
      this.game=db.transactionSync(()=>new Game(db,live));
      this.publish();
    }
  }

  open(hash:string) {
    const s=this.accounts.session(hash);
    if(!s) throw new Refusal(401);
    if(this.clients.size>=this.capacity) throw new Refusal(503,"The pilot is full. Try again later.");
    const [browser,ws]=Object.values(new WebSocketPair());
    const state:Peer={...s,hash,joined:false,joinBy:Date.now()+30000,seq:-1,windowStart:Date.now(),messageCount:0,violations:0};
    state.checkedAt=Date.now();
    this.ctx.acceptWebSocket(ws);
    ws.serializeAttachment(state);
    this.clients.set(ws,state);
    this.schedule();
    return new Response(null,{status:101,webSocket:browser});
  }

  revoke(id:string,hash?:string) {
    for(const [ws,p] of this.clients)
      if(p.id===id && (!hash || p.hash===hash)) this.close(ws,4001);
  }

  close(ws:WebSocket,code=1000) {
    const p=this.clients.get(ws);
    if(!p) return;
    this.clients.delete(ws);
    this.wire.forget(ws);
    this.regional.forget(ws);
    if(ws.readyState<2) ws.close(code);
    if(p.joined && this.game && ![...this.clients.values()].some(other=>other.id===p.id && other.joined)) {
      const game=this.game;
      this.ctx.storage.transactionSync(()=>{
        game.world.disconnect(p.id);
        game.checkpoint(true);
        game.flush();
      });
      this.publish();
    }
    this.schedule();
  }

  message(ws:WebSocket,raw:string|ArrayBuffer) {
    const p=this.clients.get(ws);
    if(!p) return;
    if(typeof raw!=="string" || raw.length>16384 || new TextEncoder().encode(raw).length>16384)
      return this.close(ws,1009);
    const rate=allowMessage(p,Date.now());
    p.lastSeen=Date.now();
    ws.serializeAttachment(p);
    const fail=(message="That request is not allowed.")=>ws.send(JSON.stringify({ok:false,message}));
    if(!rate.allowed) {
      if(rate.disconnect) return this.close(ws,4008);
      return fail("Too many requests. Try again in a moment.");
    }
    if(!this.accounts.validBinding(p.hash,p.id)) return this.close(ws,4001);
    p.checkedAt=Date.now();
    if(p.joined && raw==="ping") return ws.send("pong");
    let env;
    try {env=JSON.parse(raw);} catch {return fail();}
    const initial=!p.joined;
    if(initial) {
      if(env?.intention?.kind!=="resume" || Object.keys(env.intention).length!==1) return fail();
      p.roster=env.roster===1;
      p.regional=env.stream==="delta-v2";
      p.stream=p.regional || env.stream==="delta-v1";
      env.intention={kind:"join",memberId:p.id};
    }
    if(!isEnvelope(env) || env.seq<=p.seq) return fail();
    const {kind}=env.intention;
    if(!initial && (kind==="join" || kind==="reconnect")) return fail();
    if(kind==="tableChat") return fail("Chat is paused while safety review is unavailable.");
    if(initial) {
      for(const [other,state] of this.clients) {
        if(other!==ws && state.joined && state.id===p.id) this.close(other,4009);
      }
    }
    const game=this.game??=this.ctx.storage.transactionSync(()=>new Game(this.budget.storage,new Set()));
    if(initial) game.register({id:p.id,displayName:p.displayName??p.handle,avatar:p.avatar??undefined});
    p.seq=env.seq;
    const source=game.world.getPlace(p.id);
    const handled=this.ctx.storage.transactionSync(()=>{
      // Scope the initial action cache to the authenticated member, too.
      const seated=game.store.getMemberSeat(p.id);
      const outcome=game.world.handle(p.id,env);
      if(outcome.fresh && outcome.result.ok) {
        const changedSeat=seated!==game.store.getMemberSeat(p.id);
        if(kind==="setAvatar") game.saveLook(p.id);
        if(changedSeat || !["move","walk","stride","stop","wave","survey","setAvatar","shift","purchase","furnish"].includes(kind)) game.flush();
        if(initial || changedSeat || kind==="building" ||
          env.intention.kind==="motor" && ["register","park","enter","street"].includes(env.intention.command))
          game.checkpoint(true);
      }
      return outcome;
    });
    if(initial && (!handled.result.ok || !handled.fresh)) return this.close(ws,4008);
    p.joined=true;
    ws.serializeAttachment(p);
    ws.send(JSON.stringify(handled.result));
    if(handled.fresh && handled.result.ok && kind!=="survey") {
      if(kind==="purchase" || kind==="furnish") {
        ws.send(presence(game.world,p.id,game.world.snapshotBatch(),p.roster?this.rosters:undefined,ws));
      } else {
        const scoped=["move","stride","walk","stop","shift"].includes(kind);
        this.publish(scoped?new Set([source,game.world.getPlace(p.id)]):undefined);
      }
      this.schedule();
    }
  }

  private publish(places?:Set<string>) {
    const world=this.game!.world;
    const batch=world.snapshotBatch();
    for(const [ws,p] of this.clients) {
      if(p.joined && p.expires>Date.now() && ws.readyState===1 &&
         (!places || places.has(world.getPlace(p.id)))) ws.send(presence(world,p.id,batch,p.roster?this.rosters:undefined,ws));
    }
    if(!world.hasTownPlayers()) {
      if(this.timer!==undefined) clearTimeout(this.timer);
      this.timer=undefined;
    } else if(this.timer===undefined) {
      const schedule=streetSchedule(Date.now());
      const wake=()=>{
        const {elapsed,delay}=schedule(Date.now());
        this.timer=setTimeout(wake,delay);
        if(elapsed) this.tick(elapsed);
      };
      this.timer=setTimeout(wake,100);
    }
    this.scheduleActivity();
    this.budget.simulation(this.ticking);
  }

  // The street tick already wakes the active host. Other places use
  // one transient timer for the next path or NPC deadline.
  private scheduleActivity() {
    const world=this.game!.world;
    const due=this.timer===undefined?world.nextActivityAt()??Infinity:Infinity;
    if(due===this.activityAt) return;
    if(this.activityTimer!==undefined) clearTimeout(this.activityTimer);
    this.activityAt=due;
    this.activityTimer=undefined;
    if(!Number.isFinite(due)) return;
    this.activityTimer=setTimeout(()=>{
      this.activityTimer=undefined;
      this.activityAt=Infinity;
      if(world.runActivity()) this.publish();
      else {this.scheduleActivity();this.budget.simulation(this.ticking);}
    },Math.max(1,due-Date.now()));
  }

  private tick(elapsed:number) {
    const game=this.game!;
    this.expire();
    if(!elapsed || !game.world.hasTownPlayers()) return;
    const changed=game.world.stepCity(elapsed);
    const places=new Set<string>();
    const activity=(game.world.nextActivityAt()??Infinity)<=Date.now() && game.world.runActivity(undefined,places);
    if(changed) {
      this.ctx.storage.transactionSync(()=>game.flush());
    }
    if(changed || activity) this.publish(changed?undefined:places);
    game.checkpoint();
    this.budget.save();
    const send=cityPackets(game.world);
    for(const [ws,p] of this.clients) {
      if(p.joined && p.expires>Date.now() && ws.readyState===1 && !(ws.bufferedAmount>=128*1024))
        send(p.id,ws,p.regional?this.regional:p.stream?this.wire:undefined);
    }
  }

  private expire() {
    const now=Date.now();
    for(const [ws,p] of this.clients) {
      if(!p.joined && now>=p.joinBy) this.close(ws,4008);
      else if(p.stream && p.lastSeen!==undefined && now-p.lastSeen>pilot.staleMs) this.close(ws,4008);
      else if(now>=p.expires) this.close(ws,4001);
      // Actions always check the session. Only an idle peer needs a separate query.
      else if(sessionDue(now,p.checkedAt)) {
        if(!this.accounts.validBinding(p.hash,p.id)) this.close(ws,4001);
        else p.checkedAt=now;
      }
    }
  }

  deadline() {
    let next=this.game?.world.nextPersistentAt()??Infinity;
    for(const p of this.clients.values()) next=Math.min(next,p.expires,p.joined?Infinity:p.joinBy);
    return next;
  }

  alarm() {
    this.expire();
    const game=this.game;
    if(!game) return;
    if(game.world.runAlarm()) {
      this.ctx.storage.transactionSync(()=>{game.flush();game.checkpoint();});
      this.publish();
    }
  }
}
