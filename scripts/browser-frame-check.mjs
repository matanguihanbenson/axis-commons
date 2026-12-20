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
        expression: "Boolean(window.worldLayer && Array.isArray(window.buildingRects) && window.buildingRects.length > 0)",
        returnByValue: true
      });
      if (ready.result.value) break;
    }
    await sleep(50);

    const transformResult = await send("Runtime.evaluate", {
      expression: "(window.startCameraTransform || { x: window.worldLayer.x, y: window.worldLayer.y, scale: window.worldLayer.scale.x })",
      returnByValue: true
    });
    const rectsResult = await send("Runtime.evaluate", {
      expression: "window.buildingRects",
      returnByValue: true
    });
    const transform = transformResult.result.value;
    const rects = rectsResult.result.value || [];

    let fullyVisible = 0;
    let crossing = 0;
    let minLeft = Infinity, minRight = Infinity, minTop = Infinity, minBottom = Infinity;
    for (const rect of rects) {
      const left = rect.x * transform.scale + transform.x;
      const top = rect.y * transform.scale + transform.y;
      const right = left + rect.width * transform.scale;
      const bottom = top + rect.height * transform.scale;
      const intersects = !(right < 0 || left > width || bottom < 0 || top > height);
      const inside = left >= 0 && top >= 0 && right <= width && bottom <= height;
      if (inside) {
        fullyVisible += 1;
        minLeft = Math.min(minLeft, left);
        minRight = Math.min(minRight, width - right);
        minTop = Math.min(minTop, top);
        minBottom = Math.min(minBottom, height - bottom);
      } else if (intersects) {
        crossing += 1;
        console.log(`  CLIPPED ${rect.id}: left=${left.toFixed(1)} top=${top.toFixed(1)} right=${right.toFixed(1)} bottom=${bottom.toFixed(1)} (viewport ${width}x${height})`);
      }
    }

    const margins = fullyVisible > 0
      ? `margins left=${minLeft.toFixed(1)} right=${minRight.toFixed(1)} top=${minTop.toFixed(1)} bottom=${minBottom.toFixed(1)}`
      : "no buildings fully visible";
    console.log(`${width}x${height}: ${fullyVisible}/${rects.length} buildings fit; ${crossing} clipped; ${margins}`);
    if (crossing > 0) {
      throw new Error(`Frame check failed at ${width}x${height}: ${crossing} building(s) clipped.`);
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