import net from "node:net";
import { spawn } from "node:child_process";

const sleep = ms => new Promise(resolve => setTimeout(resolve,ms));

async function reservePort() {
  const listener = net.createServer();
  await new Promise((resolve, reject) => {
    listener.once("error", reject);
    listener.listen(0, "127.0.0.1", resolve);
  });
  const address = listener.address();
  if (!address || typeof address === "string") {
    throw new Error("Could not reserve a local test port.");
  }
  await new Promise((resolve, reject) => {
    listener.close((error) => error ? reject(error) : resolve());
  });
  return address.port;
}

async function waitForServer(port) {
  const deadline = Date.now() + 10_000;
  while (Date.now() < deadline) {
    const listening = await new Promise((resolve) => {
      const probe = net.createConnection({ host: "127.0.0.1", port });
      probe.once("connect", () => {
        probe.destroy();
        resolve(true);
      });
      probe.once("error", () => {
        probe.destroy();
        resolve(false);
      });
    });
    if (listening) {
      return;
    }
    await sleep(50);
  }
  throw new Error("Local test server did not start.");
}

export async function testWorld(options = {}, nodeArgs = []) {
  const port = await reservePort();
  const server = spawn(process.execPath, [...nodeArgs, "dist/src/server.js"], {
    stdio: ["ignore","ignore","inherit"], env: { ...process.env, ...options, PORT: String(port) }
  });
  try {
    await waitForServer(port);
    return { port, server };
  } catch (error) {
    server.kill();
    throw error;
  }
}
