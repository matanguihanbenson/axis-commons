import { spawn } from "node:child_process";

const server = spawn("npm", ["run", "dev:server"], {
  stdio: "inherit",
  shell: true
});
const web = spawn("npm", ["run", "dev:web"], {
  stdio: "inherit",
  shell: true
});

function stop() {
  server.kill();
  web.kill();
  process.exit();
}

process.on("SIGINT", stop);
process.on("SIGTERM", stop);
server.on("exit", (code) => {
  if (code !== 0) {
    web.kill();
    process.exit(code ?? 1);
  }
});
web.on("exit", (code) => {
  if (code !== 0) {
    server.kill();
    process.exit(code ?? 1);
  }
});