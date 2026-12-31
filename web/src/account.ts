import {startAuthentication,startRegistration,browserSupportsWebAuthn} from "@simplewebauthn/browser";
import type {PublicKeyCredentialCreationOptionsJSON,PublicKeyCredentialRequestOptionsJSON} from "@simplewebauthn/browser";
import "./account.css";
import {characterEditor,harbor} from "./characterEditor.js";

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
    notice.textContent="";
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

export function editLook(initial:string|undefined,submit:(avatar:string)=>boolean) {
  const dialog=document.createElement("dialog");
  dialog.className="lookDialog";
  dialog.setAttribute("aria-labelledby","editTitle");
  dialog.innerHTML=`<h2 id="editTitle">Edit character</h2>
    <div class="studio"></div><p role="status"></p>
    <div class="commands"><button>Cancel</button><button class="primary">Save character</button></div>`;
  document.body.append(dialog);
  const editor=characterEditor(dialog.querySelector(".studio")!,initial);
  dialog.onclose=()=>{editor.dispose();dialog.remove();};
  dialog.querySelector<HTMLButtonElement>(".commands button")!.onclick=()=>dialog.close();
  dialog.querySelector<HTMLButtonElement>(".primary")!.onclick=()=>{
    if(submit(editor.value())) {
      get("accountNotice").textContent="Saving character…";
      dialog.close();
    } else dialog.querySelector("p")!.textContent="Disconnected. Nothing was saved. Reconnect and retry.";
  };
  dialog.showModal();
}

export async function authenticate():Promise<Account> {
  const app=get("app");
  app.hidden=true;
  const gate=document.createElement("main");
  gate.id="admission";
  gate.innerHTML=`
    <article>
      <canvas id="gateSkyline" aria-hidden="true"></canvas>
      <small>LIWASAN · INVITE ONLY</small>
      <h1>Axis Commons</h1>
      <p id="gateStatus" role="status">Checking your passkey session…</p>
      <form id="gateForm" hidden>
        <section id="starter" hidden><h2>Your character</h2><div class="studio"></div></section>
        <label hidden>Username<input id="gateName" autocomplete="username" maxlength="20" autocapitalize="none" pattern="[a-zA-Z][a-zA-Z0-9_]{2,19}" placeholder="e.g. tala_07">
        <small>3 to 20 letters, digits or underscores. Start with a letter.</small></label>
        <label hidden>Character name <span>(optional)</span><input id="nickname" maxlength="20" autocomplete="off" placeholder="Defaults to your username"></label>
        <label hidden><span id="codeLabel"></span><input id="gateCode" type="password" autocomplete="off" maxlength="64"></label>
        <button id="gateGo" type="submit">Sign in with a passkey</button>
        <div class="commands"><button type="button" id="gateJoin">Sign up with an invite</button><button type="button" id="gateRecover">Recover account</button><button type="button" hidden id="gateBack">Back to sign in</button></div>
      </form>
      <section id="codes" hidden><pre></pre><button id="gateDone">I saved my codes · Enter town</button></section>
      <button id="gateRetry" hidden>Check again</button>
    </article>`;
  document.body.append(gate);
  harbor(get<HTMLCanvasElement>("gateSkyline"));
  const nickname=get<HTMLInputElement>("nickname");
  let editor:ReturnType<typeof characterEditor>|undefined;
  function createProfile(join:boolean) {
    gate.classList.toggle("creating",join);
    get("starter").hidden=nickname.parentElement!.hidden=!join;
    nickname.disabled=!join;
    if(join) editor=characterEditor(gate.querySelector(".studio")!);
    else {editor?.dispose();editor=undefined;}
  }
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
      createProfile(join);
      name.disabled=!join;
      name.parentElement!.hidden=!join;
      name.required=join;
      code.parentElement!.hidden=login;
      code.required=!login;
      get("codeLabel").textContent=join?"Invitation code":"Recovery code";
      get("gateJoin").hidden=get("gateRecover").hidden=!login;
      get("gateBack").hidden=login;
      go.textContent=login?"Sign in with a passkey":join?"Create account & passkey":"Replace my passkeys";
      status.textContent=login?"Pick up where you left off in the city.":join?"Choose your look and a name other players will see. You can change your look later.":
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
        const a=await passkey(mode,mode==="join"?
          {handle:name.value.trim(),nickname:nickname.value.trim()||undefined,avatar:editor!.value(),code:code.value.trim()}:
          mode==="recover"?{code:code.value.trim()}:{});
        form.hidden=true;
        createProfile(false);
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
