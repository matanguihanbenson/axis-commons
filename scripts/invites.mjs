import {createHash,randomBytes} from "node:crypto";
import {existsSync,writeFileSync} from "node:fs";

const local=process.argv[2]==="--local";
const count=Number(process.argv[local?3:2]??2);
if(!Number.isInteger(count) || count<1 || count>100) throw Error("Choose 1 to 100 invitations.");
if(local && existsSync(".dev.vars")) throw Error("Existing .dev.vars preserved. Save it privately before generating a new local batch.");
if(!process.stdout.isTTY) throw Error("Use a private interactive terminal. Do not pipe invitation codes to logs.");
const codes=Array.from({length:count},()=>randomBytes(32).toString("base64url"));
const expires=Date.now()+24*3600*1000;
const list=JSON.stringify(codes.map(code=>({hash:createHash("sha256").update(code).digest("hex"),expires})));
if(local) writeFileSync(".dev.vars","LOCAL_ORIGIN=http://localhost:8787\nPILOT_OPEN=true\nINVITES='"+list+"'\n",{flag:"wx",mode:0o600});
else console.log("Private INVITES setting for a future release\n"+list);
console.log("Share one code per person privately. Expires "+new Date(expires).toISOString()+"\n"+codes.join("\n"));
