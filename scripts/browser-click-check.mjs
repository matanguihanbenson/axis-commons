import WebSocket from "ws";
import { spawn } from "node:child_process";

const CHROME =
  process.env.CHROME_PATH ||
  "C:/Users/werk/AppData/Local/ms-playwright/chromium-1243/chrome-win64/chrome.exe";
const DEBUG_PORT = 9225;
const BASE_URL = "http://localhost:5173/?member=ana";

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function waitForChrome() {
  const deadline = Date.now() + 10_000;
  while (Date.now() < deadline) {
    try {
      const response = await fetch(`http://127.0.0.1:${DEBUG_PORT}/json/version`);
      if (response.ok) return;
    } catch {}
    await sleep(100);
  }
  throw new Error("Chrome did not start.");
}

function computeTransform(width, height) {
  const scale = Math.min(0.72, Math.max(0.32, Math.min(width / 1800, height / 1100)));
  const playerX = (24 - 27) * 64 + 47 * 64 + 64;
  const playerY = (24 + 27) * 32 + 32;
  const paddedPlayerY = playerY + 184;
  const mapWidth = (48 + 48) * 64;
  const mapHeight = (48 + 48) * 32 + 184 + 24;
  let x = width / 2 - playerX * scale;
  let y = height / 2 - paddedPlayerY * scale;
  if (mapWidth * scale <= width) x = (width - mapWidth * scale) / 2;
  else x = Math.min(0, Math.max(width - mapWidth * scale, x));
  if (mapHeight * scale <= height) y = (height - mapHeight * scale) / 2;
  else y = Math.min(0, Math.max(height - mapHeight * scale, y));
  return { x, y, scale };
}

function scenePoint(tile) {
  return {
    x: (tile.x - tile.y) * 64 + 47 * 64 + 64,
    y: (tile.x + tile.y) * 32 + 32
  };
}

async function main() {
  const chrome = spawn(CHROME, [
    "--headless=new",
    "--disable-gpu",
    "--no-first-run",
    "--disable-extensions",
    "--disable-background-networking",
    "--disable-sync",
    `--remote-debugging-port=${DEBUG_PORT}`,
    "--user-data-dir=C:/Users/werk/AppData/Local/Temp/browser-click-check-profile",
    "--window-size=1280,800",
    "about:blank"
  ], { stdio: "ignore" });

  await waitForChrome();
  const list = await (await fetch(`http://127.0.0.1:${DEBUG_PORT}/json/list`)).json();
  const target = list.find((entry) => entry.type === "page");
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    ws.on("open", resolve);
    ws.on("error", reject);
  });

  let id = 0;
  const pending = new Map();
  const sent = [];
  const received = [];
  function send(method, params = {}) {
    return new Promise((resolve, reject) => {
      const my = ++id;
      pending.set(my, { resolve, reject });
      ws.send(JSON.stringify({ id: my, method, params }));
    });
  }
  ws.on("message", (raw) => {
    const msg = JSON.parse(String(raw));
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) reject(new Error(JSON.stringify(msg.error)));
      else resolve(msg.result);
    } else if (msg.method === "Network.webSocketFrameSent") {
      try { sent.push(JSON.parse(msg.params.response.payloadData)); } catch {}
    } else if (msg.method === "Network.webSocketFrameReceived") {
      try { received.push(JSON.parse(msg.params.response.payloadData)); } catch {}
    }
  });

  await send("Page.enable");
  await send("Runtime.enable");
  await send("Network.enable");

  for (const [width, height] of [[1280, 800], [320, 568]]) {
    await send("Emulation.setDeviceMetricsOverride", {
      width,
      height,
      deviceScaleFactor: 1,
      mobile: width < 500
    });
    await send("Page.navigate", { url: BASE_URL });
    for (let i = 0; i < 40; i++) {
      await sleep(300);
      const result = await send("Runtime.evaluate", {
        expression: "document.querySelector('#status')?.textContent",
        returnByValue: true
      });
      if (result.result.value === "Connected") break;
    }
    await sleep(500);

    const transformResult = await send("Runtime.evaluate", {
      expression: "({ x: window.worldLayer.x, y: window.worldLayer.y, scale: window.worldLayer.scale.x })",
      returnByValue: true
    });
    const transform = transformResult.result.value;
    const tile = { x: 24, y: 24 };
    const point = scenePoint(tile);
    const clickX = Math.round(transform.x + point.x * transform.scale);
    const clickY = Math.round(transform.y + point.y * transform.scale);

    sent.length = 0;
    received.length = 0;
    await send("Input.dispatchMouseEvent", {
      type: "mousePressed",
      x: clickX,
      y: clickY,
      button: "left",
      clickCount: 1
    });
    await send("Input.dispatchMouseEvent", {
      type: "mouseReleased",
      x: clickX,
      y: clickY,
      button: "left",
      clickCount: 1
    });
    await sleep(1000);

    const walk = sent.find((entry) => entry.intention?.kind === "walk");
    const destination = walk?.intention?.destination;
    const response = received.find((entry) => entry.ok === true && entry.data?.stepDurationsMs);
    const stepDurations = response?.data?.stepDurationsMs ?? [];
    const mappingOk = destination?.x === tile.x && destination?.y === tile.y;
    const stepTimingOk =
      stepDurations.length > 0 &&
      stepDurations.every((duration) => duration === 250 || duration === 354) &&
      response?.data?.destination?.x === tile.x &&
      response?.data?.destination?.y === tile.y;

    console.log(
      `${width}x${height}: click ${clickX},${clickY} -> ${JSON.stringify(destination)} (expected ${tile.x},${tile.y}) ${mappingOk ? "PASS" : "FAIL"}`
    );
    console.log(
      `  stepDurationsMs=${JSON.stringify(stepDurations)} endpoint=${JSON.stringify(response?.data?.destination)} ${stepTimingOk ? "PASS" : "FAIL"}`
    );
    if (!mappingOk || !stepTimingOk) {
      throw new Error(`Browser click check failed at ${width}x${height}.`);
    }
  }

  ws.close();
  chrome.kill();
  console.log("Browser click check passed.");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
