import {
  generateRegistrationOptions, generateAuthenticationOptions,
  verifyRegistrationResponse, verifyAuthenticationResponse,
  type AuthenticationResponseJSON, type RegistrationResponseJSON
} from "@simplewebauthn/server";
import {Refusal,json,readBody,type Config} from "./http";
import type {PilotStorage} from "./budget";
import {firstLook,readLook,validHandle,validName} from "../src/world/character";

const lifetime=7*24*3600000;
const cookie=(token:string)=>"__Host-commons="+token+"; Secure; HttpOnly; Path=/; SameSite=Strict; Max-Age="+(token?lifetime/1000:0);
const random=()=>btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32))))
  .replaceAll("+","-").replaceAll("/","_").replaceAll("=","");
const digest=async (value:string)=>Array.from(new Uint8Array(
  await crypto.subtle.digest("SHA-256",new TextEncoder().encode(value))
),n=>n.toString(16).padStart(2,"0")).join("");

type Session={id:string;handle:string;expires:number;displayName:string;avatar:string|null};
type Flow={mode:"join"|"add"|"recover"|"login";id:string;handle:string;proof:string;challenge:string;
  nickname?:string;avatar?:string};
type Key={member:string;counter:number;public_key:ArrayBuffer};
const invalid=()=>new Refusal(400,"The passkey check failed or expired. Start again.");
const denied=()=>new Refusal(403,"This code is invalid, used or expired. Check it and try again.");

export class Accounts {
  private sql:PilotStorage["sql"];
  constructor(private storage:PilotStorage,private config:Config,
    private revoke:(member:string,session?:string)=>void) {
    this.sql=storage.sql;
  }

  async token(request:Request) {
    const value=request.headers.get("Cookie")?.match(/(?:^|;\s*)__Host-commons=([\w-]{43})(?:;|$)/)?.[1];
    return value?digest(value):"";
  }

  session(hash:string) {
    if(!hash) return;
    return this.sql.exec<Session>(
      "SELECT id,handle,expires,coalesce(nickname,handle) displayName,avatar FROM sessions JOIN accounts ON member=id WHERE digest=? AND expires>? AND banned=0",
      hash,Date.now()).toArray()[0];
  }

  // Upgrades and wakes read the full account. Once bound, each action
  // still validates the session. Bans, logout and recovery delete that row.
  validBinding(hash:string,id:string) {
    return this.sql.exec<{member:string}>(
      "SELECT member FROM sessions WHERE digest=? AND expires>?",hash,Date.now()
    ).toArray()[0]?.member===id;
  }

  nextCleanup() {
    // Rebuild the deadline on wake even if the last browser left mid-signup.
    const {at}=this.sql.exec<{at:number|null}>(`
      SELECT MIN(due) at FROM (
        SELECT MIN(expires) due FROM ceremonies
        UNION ALL SELECT MIN(expires) FROM sessions
        UNION ALL SELECT MIN(expires) FROM redeemed
      )`).one();
    return at??Infinity;
  }

  cleanup() {
    for(const table of ["ceremonies","sessions","redeemed"])
      this.sql.exec("DELETE FROM "+table+" WHERE expires<=?",Date.now());
  }

  private check(flow:Omit<Flow,"challenge">) {
    const {mode,id,proof,handle}=flow;
    if(mode==="join") {
      if((this.config.invites.get(proof)??0)<=Date.now() ||
          this.sql.exec("SELECT 1 FROM redeemed WHERE digest=?",proof).toArray().length) throw denied();
      if(this.sql.exec("SELECT 1 FROM accounts WHERE handle=?",handle).toArray().length)
        throw new Refusal(409,"That name is taken. Choose another name. Your invitation is still valid.");
    }
    if(mode==="add") {
      const s=this.session(proof);
      if(s?.id!==id || s.expires-lifetime<Date.now()-10*60000)
        throw new Refusal(401,"Sign out and sign in again before adding a passkey.");
      if(this.sql.exec<{n:number}>("SELECT COUNT(*) n FROM passkeys WHERE member=?",id).one().n>=2)
        throw new Refusal(409,"This account already has two passkeys.");
    }
    if(mode==="recover" && !this.sql.exec(
      "SELECT 1 FROM recovery JOIN accounts ON member=id WHERE digest=? AND member=? AND banned=0",proof,id
    ).toArray().length) throw denied();
  }

  private async begin(input:Record<string,unknown>,hash:string) {
    const {mode}=input;
    if(mode!=="login" && mode!=="join" && mode!=="recover" && mode!=="add") throw invalid();
    let id="",handle="",proof="",nickname:string|undefined,avatar:string|undefined;
    if(mode==="join" || mode==="recover") {
      if(typeof input.code!=="string" || !/^[\w-]{43}$/.test(input.code)) throw denied();
      proof=await digest(input.code);
      if(mode==="join") {
        id=crypto.randomUUID();
        if(!validHandle(input.handle))
          throw new Refusal(400,"Choose a non-reserved name with 3 to 20 letters, digits or underscores. Start with a letter.");
        handle=input.handle;
        if(input.nickname!==undefined && !validName(input.nickname))
          throw new Refusal(400,"Choose a character name of up to 20 characters starting with a letter. Your invite is unused.");
        if(input.avatar!==undefined && !readLook(input.avatar))
          throw new Refusal(400,"Choose a starter outfit and try again. Your invite is unused.");
        nickname=typeof input.nickname==="string"?input.nickname:undefined;
        avatar=typeof input.avatar==="string"?input.avatar:firstLook;
      } else {
        const member=this.sql.exec<{id:string;handle:string}>(
          "SELECT id,handle FROM recovery JOIN accounts ON member=id WHERE digest=? AND banned=0",proof
        ).toArray()[0];
        if(!member) throw denied();
        ({id,handle}=member);
      }
    } else if(mode==="add") {
      const s=this.session(hash);
      if(!s) throw new Refusal(401);
      ({id,handle}=s);
      proof=hash;
    }
    const flow={mode,id,handle,proof,nickname,avatar} as const;
    this.check(flow);
    const rpID=this.config.rpID;
    const options=mode==="login"
      ? await generateAuthenticationOptions({rpID,userVerification:"required"})
      : await generateRegistrationOptions({
          rpName:"Axis Commons",rpID,userID:new TextEncoder().encode(id),userName:handle,
          attestationType:"none",authenticatorSelection:{userVerification:"required",residentKey:"required"},
          excludeCredentials:mode==="add"?this.sql.exec<{id:string}>("SELECT id FROM passkeys WHERE member=?",id).toArray():[]
        });
    const key=crypto.randomUUID();
    this.sql.exec("INSERT INTO ceremonies VALUES(?,?,?)",key,JSON.stringify({...flow,challenge:options.challenge}),Date.now()+180000);
    return json({key,options});
  }

  private async finish(input:Record<string,unknown>,hash:string) {
    if(typeof input.key!=="string") throw invalid();
    // Consume before awaiting Web Crypto. Two concurrent responses cannot share a challenge.
    const row=this.sql.exec<{payload:string;expires:number}>(
      "DELETE FROM ceremonies WHERE id=? AND expires>? RETURNING payload,expires",input.key,Date.now()
    ).toArray()[0];
    if(!row) throw invalid();
    const flow:Flow=JSON.parse(row.payload);
    const {mode,proof}=flow;
    let {id,handle}=flow;
    if(mode==="add" && proof!==hash) throw invalid();
    const expected={expectedChallenge:flow.challenge,expectedOrigin:this.config.origin,
      expectedRPID:this.config.rpID,requireUserVerification:true};
    const response=input.response as AuthenticationResponseJSON|RegistrationResponseJSON;
    if(typeof response?.id!=="string" || response.id.length>2048) throw invalid();
    let update:()=>void;
    if(mode==="login") {
      const key=this.sql.exec<Key>("SELECT member,counter,public_key FROM passkeys WHERE id=?",response.id).toArray()[0];
      if(!key) throw invalid();
      id=key.member;
      const assertion=response as AuthenticationResponseJSON;
      if(assertion.response?.userHandle!==btoa(id)) throw invalid();
      const result=await verifyAuthenticationResponse({...expected,response:assertion,
        credential:{id:response.id,counter:key.counter,publicKey:new Uint8Array(key.public_key)}
      }).catch(()=>{throw invalid();});
      if(!result.verified) throw invalid();
      update=()=>{
        const rows=this.sql.exec("UPDATE passkeys SET counter=? WHERE id=? AND member=? AND counter=? RETURNING id",
          result.authenticationInfo.newCounter,response.id,id,key.counter);
        if(!rows.toArray().length) throw invalid();
      };
    } else {
      const result=await verifyRegistrationResponse({...expected,response:response as RegistrationResponseJSON})
        .catch(()=>{throw invalid();});
      if(!result.verified) throw invalid();
      const {credential}=result.registrationInfo;
      update=()=>{
        if(!this.sql.exec("INSERT OR IGNORE INTO passkeys VALUES(?,?,?,?) RETURNING id",
          credential.id,id,credential.publicKey,credential.counter).toArray().length) throw invalid();
      };
    }
    const codes=mode==="join" || mode==="recover"?[random(),random()]:[];
    const hashes=await Promise.all(codes.map(digest));
    const token=random(),sessionHash=await digest(token);
    this.storage.transactionSync(()=>{
      if(row.expires<=Date.now()) throw invalid();
      this.check(flow);
      if(mode==="join") {
        this.sql.exec("INSERT INTO redeemed VALUES(?,?)",proof,this.config.invites.get(proof)!);
        // Only the verified challenge supplies the profile. Never trust
        // replacement fields from the final credential response.
        this.sql.exec("INSERT INTO accounts(id,handle,nickname,avatar) VALUES(?,?,?,?)",
          id,handle,flow.nickname??null,flow.avatar??firstLook);
      }
      const account=this.sql.exec<{handle:string}>("SELECT handle FROM accounts WHERE id=? AND banned=0",id).toArray()[0];
      if(!account) throw invalid();
      handle=account.handle;
      if(mode==="recover") {
        for(const table of ["sessions","recovery","passkeys"])
          this.sql.exec("DELETE FROM "+table+" WHERE member=?",id);
      }
      update();
      for(const value of hashes) this.sql.exec("INSERT INTO recovery VALUES(?,?)",value,id);
      if(mode!=="add") this.sql.exec("INSERT INTO sessions VALUES(?,?,?)",sessionHash,id,Date.now()+lifetime);
    });
    if(mode==="recover") this.revoke(id);
    return json({id,handle,codes},200,mode==="add"?undefined:cookie(token));
  }

  async route(path:string,req:Request,hash:string) {
    if(path==="/api/session") {
      const member=this.session(hash);
      return json(member??null,member?200:401);
    }
    if(path==="/api/logout") {
      const s=this.session(hash);
      this.sql.exec("DELETE FROM sessions WHERE digest=?",hash);
      if(s) this.revoke(s.id,hash);
      return json({ok:true},200,cookie(""));
    }
    const body=await readBody(req);
    return path==="/api/options"?this.begin(body,hash):this.finish(body,hash);
  }
}
