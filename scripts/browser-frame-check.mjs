import { spawn } from "node:child_process";
import WebSocket from "ws";

const CHROME =
  process.env.CHROME_PATH ||
  "C:/Users/werk/AppData/Local/ms-playwright/chromium-1243/chrome-win64/chrome.exe";
const DEBUG_PORT = 9226;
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
    for (let i = 0; i < 60; i++) {
      await sleep(300);
      const ready = await send("Runtime.evaluate", {
        expression: "Boolean(Array.isArray(window.firstFrameBuildingBounds) && window.firstFrameBuildingBounds.length > 0)",
        returnByValue: true
      });
      if (ready.result.value) break;
    }
    await sleep(50);

    const boundsResult = await send("Runtime.evaluate", {
      expression: "window.firstFrameBuildingBounds",
      returnByValue: true
    });
    const bounds = boundsResult.result.value || [];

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
      for (const b of bounds) {
        const lm = b.left, rm = width - b.right, tm = b.top, bm = height - b.bottom;
        if (Math.min(lm, rm, tm, bm) < MARGIN) {
          console.log(`  CLIPPED ${b.id}: left=${lm.toFixed(1)} top=${tm.toFixed(1)} right=${rm.toFixed(1)} bottom=${bm.toFixed(1)} (viewport ${width}x${height})`);
        }
      }
      throw new Error(`Frame check failed at ${width}x${height}: ${clipped} building(s) clipped.`);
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