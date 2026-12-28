import { spawn } from "node:child_process";
import { once } from "node:events";
import { watch } from "node:fs";
import { createServer } from "vite";

// Keep Vite in this process and start Node directly so Windows never leaves
// a separate npm shell serving a stale game after Ctrl+C.
const web = await createServer();
let world, compiler, timer;
let pending = false;
let closing = false;
const source = watch("src", { recursive: true }, (_, name) => {
  if (!name?.endsWith(".ts")) return;
  clearTimeout(timer);
  timer = setTimeout(rebuild, 300);
});

async function finishWorld() {
  const previous=world;
  world=undefined;
  if(!previous || previous.exitCode!==null || previous.signalCode!==null) return;
  const finished=once(previous,"exit");
  const timeout=setTimeout(()=>previous.kill(),5000);
  try {
    if(previous.connected) previous.send("checkpoint-and-exit",err=>{if(err) previous.kill();});
    await finished;
  } finally {
    clearTimeout(timeout);
  }
}

async function stop(code = 0) {
  if (closing) return;
  closing = true;
  source.close();
  clearTimeout(timer);
  compiler?.kill();
  await Promise.all([finishWorld(),web.close()]);
  process.exitCode = code;
}
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => stop());

async function rebuild() {
  if (compiler) { pending = true; return; }
  pending = false;
  compiler = spawn(process.execPath, ["node_modules/typescript/bin/tsc", "-p", "tsconfig.json"], {stdio:"inherit"});
  const [code] = await once(compiler, "exit");
  if (code === 0 && !closing && !pending) await finishWorld();
  compiler = undefined;
  if (closing) return;
  if (pending) return rebuild();
  if (code !== 0) {
    console.error("Build failed. Fix the errors and save a server file to retry. Any running world is unchanged.");
    return;
  }
  world = spawn(process.execPath, ["dist/src/server.js"], {
    stdio:["inherit","inherit","inherit","ipc"], env:{...process.env,PORT:"8080"}
  });
  const child = world;
  child.on("exit", () => {
    if (child === world && !closing) {
      console.error("The local world stopped. Check port 8080 and restart npm run dev.");
      void stop(1);
    }
  });
}
try {
  await web.listen();
  web.printUrls();
  await rebuild();
} catch (error) {
  console.error(error);
  await stop(1);
}
