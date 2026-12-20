import { spawn } from "node:child_process";
import WebSocket from "ws";

const CHROME =
  process.env.CHROME_PATH ||
  "C:/Users/werk/AppData/Local/ms-playwright/chromium-1243/chrome-win64/chrome.exe";
const DEBUG_PORT = 9226;
const BASE_URL = "http://localhost:5173/?member=ana";

const PLAYER_X = 2880;
const PLAYER_Y = 1664;
const PLAYER_PADDED_Y = 1848;
const MIN_PLAYABLE_SCALE = 40 / 56;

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

async function main() {
  const chrome = spawn(CHROME, [
    "--headless=new",
    "--disable-gpu",
    "--no-first-run",
    "--disable-extensions",
    "--disable-background-networking",
    "--disable-sync",
    `--remote-debugging-port=${DEBUG_PORT}`,
    "--user-data-dir=C:/Users/werk/AppData/Local/Temp/browser-frame-check-profile",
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
    }
  });

  await send("Page.enable");
  await send("Runtime.enable");

  for (const [width, height] of [[1280, 800], [390, 844]]) {
    await send("Emulation.setDeviceMetricsOverride", {
      width,
      height,
      deviceScaleFactor: 1,
      mobile: width < 500
    });
    await send("Page.navigate", { url: BASE_URL });
    // wait for intro (1.8s) + buffer so playable zoom is active
    await sleep(3000);
    for (let i = 0; i < 25; i++) {
      const probe = await send("Runtime.evaluate", {
        expression: "window.worldLayer ? window.worldLayer.scale.x : 0",
        returnByValue: true
      });
      if ((probe.result.value || 0) >= MIN_PLAYABLE_SCALE - 1e-9) break;
      await sleep(200);
    }

    // first-frame check (snapshot captured at first frame)
    let bounds = [];
    for (let i = 0; i < 10; i++) {
      const r = await send("Runtime.evaluate", {
        expression: "window.firstFrameBuildingBounds",
        returnByValue: true
      });
      bounds = r.result.value || [];
      if (bounds.length > 0) break;
      await sleep(200);
    }

    const MARGIN = 16;
    let worst = null;
    let clipped = 0;
    for (const b of bounds) {
      const leftMargin = b.left;
      const rightMargin = width - b.right;
      const topMargin = b.top;
      const bottomMargin = height - b.bottom;
      const minMargin = Math.min(leftMargin, rightMargin, topMargin, bottomMargin);
      if (minMargin < MARGIN) clipped += 1;
      if (!worst || minMargin < worst.minMargin) {
        worst = { id: b.id, left: leftMargin, right: rightMargin, top: topMargin, bottom: bottomMargin, minMargin };
      }
    }
    const fitCount = bounds.filter((b) => {
      const lm = b.left; const rm = width - b.right; const tm = b.top; const bm = height - b.bottom;
      return lm >= MARGIN && rm >= MARGIN && tm >= MARGIN && bm >= MARGIN;
    }).length;
    if (worst) {
      console.log(`${width}x${height}: ${fitCount}/${bounds.length} buildings fit; worst=${worst.id} margins left=${worst.left.toFixed(1)} right=${worst.right.toFixed(1)} top=${worst.top.toFixed(1)} bottom=${worst.bottom.toFixed(1)}`);
    }
    if (clipped > 0) {
      throw new Error(`Frame check failed at ${width}x${height}: ${clipped} building(s) clipped.`);
    }

    // playable zoom check after 3 seconds
    let transformResult = null;
    for (let i = 0; i < 40; i++) {
      const r = await send("Runtime.evaluate", {
        expression: "window.worldLayer ? ({ x: window.worldLayer.x, y: window.worldLayer.y, scale: window.worldLayer.scale.x, px: (window.playerWorldPosition||{x:0,y:0}).x, py: (window.playerWorldPosition||{x:0,y:0}).y }) : null",
        returnByValue: true
      });
      if (r.result.value) { transformResult = r; break; }
      await sleep(200);
    }
    if (!transformResult) throw new Error("worldLayer not ready");
    const t = transformResult.result.value;
    const scale = t.scale;
    const playerWorldX = t.px;
    const playerWorldY = t.py;
    const playerScreenX = t.x + playerWorldX * scale;
    const playerScreenY = t.y + playerWorldY * scale;
    const centerX = width / 2;
    const centerY = height / 2;
    const offsetX = playerScreenX - centerX;
    const offsetY = playerScreenY - centerY;
    const scaleOk = scale >= MIN_PLAYABLE_SCALE - 1e-9;
    const inViewport = playerScreenX >= 0 && playerScreenX <= width && playerScreenY >= 0 && playerScreenY <= height;
    const centered = Math.abs(offsetX) <= 24 && Math.abs(offsetY) <= 24;
    console.log(`${width}x${height} @3s: scale=${scale.toFixed(3)} (min ${MIN_PLAYABLE_SCALE.toFixed(3)}) player=(${playerScreenX.toFixed(1)}, ${playerScreenY.toFixed(1)}) centerOffset=(${offsetX.toFixed(1)}, ${offsetY.toFixed(1)}) scaleOk=${scaleOk} inViewport=${inViewport} centered=${centered}`);
    if (!scaleOk || !inViewport || !centered) {
      throw new Error(`Playable check failed at ${width}x${height}: scaleOk=${scaleOk} inViewport=${inViewport} centered=${centered}`);
    }
  }

  ws.close();
  chrome.kill();
  console.log("Frame check passed.");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
