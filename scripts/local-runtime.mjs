import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {build} from "esbuild";
import {convertV4MiniflareOptions} from "miniflare";

// Both the account launcher and the integration harness bind to loopback.
// Only the ephemeral harness needs an inspector or access to test storage.
export async function localRuntime({port,plugins=[],assets,persist,inspect=false,testing=false}) {
  const config=JSON.parse(readFileSync("wrangler.jsonc","utf8"));
  assert.equal(config.vars.PILOT_OPEN,"false");
  assert.equal(config.workers_dev,false);
  assert.equal(config.preview_urls,false);
  assert.equal(config.routes,undefined);
  const {outputFiles}=await build({plugins,entryPoints:[config.main],bundle:true,format:"esm",write:false,external:["cloudflare:*"]});
  const script=outputFiles[0].text;
  const origin="http://localhost:"+port;
  const options=(invites,reserve="0")=>({
    ...convertV4MiniflareOptions({
      host:"127.0.0.1",port,cf:false,name:config.name,script,modules:true,unsafeInspectDurableObjects:testing,
      ...(testing && inspect?{inspectorPort:0}:{}),
      compatibilityDate:config.compatibility_date,
      durableObjects:{PILOT:{className:config.durable_objects.bindings[0].class_name,useSQLite:true}},
      bindings:invites?{LOCAL_ORIGIN:origin,PILOT_OPEN:"true",PILOT_RESERVED_PERCENT:reserve,INVITES:JSON.stringify(invites)}:config.vars,
      assets:{directory:assets??config.assets.directory,binding:"ASSETS",routerConfig:{has_user_worker:true,invoke_user_worker_ahead_of_assets:true}}
    }),
    ...(persist?{resourcePersistencePath:persist}:{})
  });
  return {config,script,origin,options};
}
