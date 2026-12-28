import {startAuthentication,startRegistration,browserSupportsWebAuthn} from "@simplewebauthn/browser";
import type {PublicKeyCredentialCreationOptionsJSON,PublicKeyCredentialRequestOptionsJSON} from "@simplewebauthn/browser";
import "./account.css";

type Account={id:string;handle:string};
type Mode="join"|"login"|"recover"|"add";
const get=<T extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id) as T;
class Hint extends Error {}
function explain(error:unknown) {
  return error instanceof Hint?error.message:
    error instanceof DOMException?"The passkey check was cancelled or unavailable. Try again with another device.":
    "Could not confirm the change. Check your connection and reload to see your account.";
}

async function post<T>(path:string,body:object):Promise<T> {
  const res=await fetch("/api/"+path,{method:"POST",headers:{"Content-Type":"application/json","X-Commons":"1"},
    body:JSON.stringify(body),cache:"no-store"});
  const value=await res.json();
  if(!res.ok) throw new Hint(value.message);
  return value;
}

async function passkey(mode:Mode,fields:object={}) {
  if(!browserSupportsWebAuthn()) throw new Hint("Open this page over HTTPS or localhost in a browser with passkeys.");
  const {key,options}=await post<{key:string;options:PublicKeyCredentialCreationOptionsJSON|PublicKeyCredentialRequestOptionsJSON}>
    ("options",{mode,...fields});
  const response=mode==="login"
    ?await startAuthentication({optionsJSON:options as PublicKeyCredentialRequestOptionsJSON})
    :await startRegistration({optionsJSON:options as PublicKeyCredentialCreationOptionsJSON});
  return post<Account & {codes:string[]}>("verify",{key,response});
}

function controls() {
  get("accountTools").hidden=false;
  const notice=get("accountNotice");
  const add=get<HTMLButtonElement>("addKey");
  add.onclick=async()=>{
    add.disabled=true;
    try {
      await passkey("add");
      notice.textContent="Second passkey saved.";
    } catch(e) {notice.textContent=explain(e);}
    finally {add.disabled=false;}
  };
  get("signOut").onclick=async()=>{
    try {await post("logout",{});location.reload();}
    catch {notice.textContent="Sign-out could not be confirmed. Reconnect and try again.";}
  };
}

export async function authenticate():Promise<Account> {
  const app=get("app");
  app.hidden=true;
  const gate=document.createElement("main");
  gate.id="admission";
  gate.innerHTML=`
    <article>
      <svg viewBox="0 0 160 44" aria-hidden="true" shape-rendering="crispEdges">
        <path fill="#ffce78" d="M104 2h12v3h4v4h3v12h-3v4h-4v3h-12v-3h-4v-4h-3V9h3V5h4z"/>
        <path fill="#397c79" d="M0 36h8V24h9v-8h16v16h6V10h4V6h4V0h2v6h4v4h5v14h12v9h8V16h17v14h20v-7h9V10h18v14h8v11h10v9H0z"/>
        <path fill="#123539" d="M0 41h16V30h10v-5h8v8h11v-5h21V18h14v16h9v-7h15v6h22v-8h8v-5h14v18h12v6H0z"/>
        <path stroke="#ffe299" stroke-width="3" stroke-dasharray="3 3" d="M42 15h12m-12 6h12m15 2h8m-8 6h8m52-13h10m-1 10h8m-8 6h8M20 36h8m64-4h9"/>
      </svg>
      <small>LIWASAN · PRIVATE PILOT</small>
      <h1>Axis Commons</h1>
      <p id="gateStatus" role="status">Checking your passkey session…</p>
      <form id="gateForm" hidden>
        <label hidden>Player name<input id="gateName" autocomplete="username" maxlength="20" placeholder="3 to 20 characters"></label>
        <label hidden><span id="codeLabel"></span><input id="gateCode" type="password" autocomplete="off" maxlength="64"></label>
        <button id="gateGo" type="submit">Sign in with a passkey</button>
        <div><button type="button" id="gateJoin">Use an invite</button><button type="button" id="gateRecover">Recover account</button><button type="button" hidden id="gateBack">Back to sign in</button></div>
      </form>
      <section id="codes" hidden><pre></pre><button id="gateDone">I saved my codes · Enter town</button></section>
      <button id="gateRetry" hidden>Check again</button>
    </article>`;
  document.body.append(gate);
  const status=get("gateStatus"),form=get<HTMLFormElement>("gateForm"),go=get<HTMLButtonElement>("gateGo");
  const name=get<HTMLInputElement>("gateName"),code=get<HTMLInputElement>("gateCode");
  const ready=({id,handle}:Account)=>{
    gate.remove();
    controls();
    app.hidden=false;
    return {id,handle};
  };
  try {
    const res=await fetch("/api/session",{cache:"no-store"});
    if(res.ok) return ready(await res.json());
    if(res.status!==401) throw new Hint((await res.json()).message);
  } catch(e) {
    status.textContent=explain(e);
    get("gateRetry").hidden=false;
    get("gateRetry").onclick=()=>location.reload();
    return new Promise<never>(()=>{});
  }
  return new Promise<Account>(resolve=>{
    let mode:Mode="login";
    const show=(choice:Mode)=>{
      mode=choice;
      form.hidden=false;
      code.value="";
      const login=mode==="login",join=mode==="join";
      name.parentElement!.hidden=!join;
      name.required=join;
      code.parentElement!.hidden=login;
      code.required=!login;
      get("codeLabel").textContent=join?"Invitation code":"Recovery code";
      get("gateJoin").hidden=get("gateRecover").hidden=!login;
      get("gateBack").hidden=login;
      go.textContent=login?"Sign in with a passkey":join?"Create my passkey":"Replace my passkeys";
      status.textContent=login?"Return to your place in the city.":join?"Choose the name other players will see.":
        "Recovery signs out every device and replaces all old passkeys and recovery codes.";
      (login?go:join?name:code).focus();
    };
    get("gateJoin").onclick=()=>show("join");
    get("gateRecover").onclick=()=>show("recover");
    get("gateBack").onclick=()=>show("login");
    show("login");
    form.onsubmit=async e=>{
      e.preventDefault();
      form.inert=true;
      status.textContent="Follow your device’s passkey prompt.";
      try {
        const a=await passkey(mode,{handle:name.value.trim(),code:code.value.trim()});
        form.hidden=true;
        form.reset();
        if(!a.codes.length) return resolve(ready(a));
        status.textContent="Save both recovery codes privately now. Either code replaces all keys and codes. You will only see them once.";
        get("codes").hidden=false;
        get("codes").querySelector("pre")!.textContent=a.codes.join("\n\n");
        get("gateDone").onclick=()=>resolve(ready(a));
        get("gateDone").focus();
      } catch(err) {status.textContent=explain(err);}
      finally {form.inert=false;}
    };
  });
}
