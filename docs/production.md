# Deploying Axis Commons at commons.pr-axisdev.com

**Current status · Local prototype only.** The current bundle selects Ana and connects to the visitor's loopback address by default. The Node host accepts test identities. Publishing this build today would leave players without a secure shared game. This guide separates the work still needed in the repository from the later account and DNS changes.

## 1. Run the two-player game locally first

From a clean checkout with Node 22.13 or newer, use PowerShell at the repository root.

```powershell
npm ci
npm run check:decisions
npm test
npm run build:web
npm run dev
```

Open [Ana](http://127.0.0.1:5173/?member=ana) and [Ben](http://127.0.0.1:5173/?member=ben). Walk to different tiles, note the time and ground conditions and reload. Restart the development host and check again.

- The local host on port 8080 owns `.local/world.json`, `.local/cars.json` and `.local/room-keys.json`. It saves the world every five seconds while connected, on a member's last disconnect and on clean shutdown. A crash can lose recent changes.
- Each member resumes at the last tile actually reached. A blocked or occupied tile, changed map or missing room key can change the return point. A page refresh may stop a walk. The server keeps one shared game clock, road water and snowpack. The UTC calendar sets the season. City time pauses while nobody is in an active city area. A real month change can change the forecast while retained snow melts gradually.
- A restart rebuilds live NPCs and traffic. A passenger can return on foot. Current trips, seat holds, tickets, conversations and the rest of the in-memory prototype are outside this save. Stop the host before backing up all three files together. Preserve any unreadable file and restore the last valid copy. Keep test saves out of Git and production.

## 2. Select the free hosting layout

Use the [technical plan](technical-plan.md) and the project's [security and visibility rules](../rules.md). One Cloudflare Worker serves the subdomain. One named Durable Object controls the invited pilot. Its embedded SQLite database is created through a class migration. There is no separate D1 database or public Node process in this design.

| Address | Destination | Purpose |
| --- | --- | --- |
| `https://commons.pr-axisdev.com/` and assets | Workers Static Assets | Built Vite client and art |
| `https://commons.pr-axisdev.com/api/*` | Worker and pilot object | Health, sign-in, sessions and allowed HTTP actions |
| `wss://commons.pr-axisdev.com/ws` | Worker upgrade forwarded to the same pilot object | Live intentions, approved snapshots and shared clock |

Both players use HTTPS and WSS on standard port 443. Leave ports 5173 and 8080 private. Do not forward router ports, expose an IP address, run a tunnel to the development host or start a separate paid WebSocket server.

In Cloudflare, select the account that owns the active `pr-axisdev.com` zone. Under Workers & Pages and Billing, verify **Workers Free**, available quota after other applications and no paid upgrade, trial or metered fallback. If any step needs new spending, keep testing locally. Leave DNS unchanged for now.

| Meter | Free plan checks before release |
| --- | --- |
| [Workers limits](https://developers.cloudflare.com/workers/platform/limits/) | 100,000 dynamic requests/day, 10 ms CPU per invocation and 128 MB per isolate. Check the compressed Worker size and per-invocation usage. |
| [Static assets](https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/) | Direct asset requests are free and unlimited. Check [file limits](https://developers.cloudflare.com/workers/platform/limits/) of 20,000 files and 25 MiB per file. |
| [Durable Object compute](https://developers.cloudflare.com/durable-objects/platform/pricing/) | 100,000 request units/day and 13,000 GB-s/day. Count connection opens, HTTP, alarms and incoming application messages at the documented 20 to 1 billing ratio. Outgoing messages are free. |
| [SQLite usage](https://developers.cloudflare.com/durable-objects/platform/pricing/) | 5 million rows read/day and 100,000 written/day. Account for indexes, deletes and object key-value storage. Check [storage limits](https://developers.cloudflare.com/durable-objects/platform/limits/) of 1 GB per free object and 5 GB across the account. |

A 10 Hz save of a single row would consume **864,000 writes per day**. One dirty climate row every active minute uses at most 1,440 scheduled writes a day before other operations. Keep the local five-second file interval separate from hosted storage. Browser FPS cannot establish cloud capacity. Test the real simulation cost first. A free limit can interrupt play and saves.

## 3. Prepare the Worker project locally

**Implementation required.** The current [Node server](../src/server.ts) uses Node sockets and files. Build a Worker adapter around the same TypeScript world and protocol. Avoid importing the Node server or test seed into that adapter.

1. Create `worker/index.ts` with a default fetch handler and an exported `PilotWorld` class extending `DurableObject<Env>` from `cloudflare:workers`. Keep the intention validator, limits and recipient filtering shared. Give the Worker a separate TypeScript check using the generated binding types.
2. Add Wrangler to development dependencies. Commit the reviewed lockfile. Ignore `.wrangler/`, `.dev.vars` and local secret files. Keep credentials out of the Vite bundle and source control.

```powershell
npm install --save-dev wrangler@4
```

3. Prepare `wrangler.jsonc` at the repository root. The following proposed config routes [API and socket requests](https://developers.cloudflare.com/workers/static-assets/binding/) through the Worker and keeps preview endpoints off. Serve only `dist/web`. Serving the entire `dist` directory could publish compiled server files and test captures.

```jsonc
{
  "$schema": "./node_modules/wrangler/config-schema.json",
  "name": "axis-commons",
  "main": "worker/index.ts",
  "compatibility_date": "2026-06-01",
  "workers_dev": false,
  "preview_urls": false,
  "assets": {
    "directory": "./dist/web",
    "binding": "ASSETS",
    "run_worker_first": ["/api/*", "/ws"]
  },
  "durable_objects": {
    "bindings": [{ "name": "PILOT", "class_name": "PilotWorld" }]
  },
  "migrations": [
    { "tag": "v1", "new_sqlite_classes": ["PilotWorld"] }
  ],
  "routes": [
    { "pattern": "commons.pr-axisdev.com", "custom_domain": true }
  ]
}
```

4. Run `npx wrangler types` and check the generated environment type. The [first class migration](https://developers.cloudflare.com/durable-objects/reference/durable-objects-migrations/) selects SQLite. Each named object gets its own storage when used. Keep the binding, object name and migration history stable. Append new tags for later class changes. Table schema changes need their own migrations. Skip `wrangler d1 create`.

## 4. Implement sign-in before enabling sockets

1. Provide `/api/health` with a minimal readiness response, `/api/session` for the authenticated member, passkey registration and sign-in routes, recovery and sign-out. Respond to private HTTP requests with `Cache-Control: no-store`. Keep enrollment and play closed if any required settings or secrets are missing.
2. Issue an expiring, single-use invite privately. Consume it atomically when registering a verified passkey. Use a [maintained verifier](https://simplewebauthn.dev/docs/packages/server) after testing its Worker compatibility and CPU cost. Require user verification, single-use challenges, exact origin `https://commons.pr-axisdev.com` and relying party ID `commons.pr-axisdev.com`. Keep test credentials and local origins separate.
3. Give each player an opaque [host-only session cookie](https://developer.mozilla.org/en-US/docs/Web/Security/Practical_implementation_guides/Cookies) with the `__Host-` prefix, Secure, HttpOnly, SameSite=Strict and Path=/. Validate expiration and revocation on the server. Close all associated sockets on sign-out or revocation. Test recovery before inviting anyone.
4. Remove the fixed production identity from [the browser client](../web/src/main.ts). Obtain identity from the session. Exclude the local test roster, URL identity selector and test clock controls from hosted play. The browser sends intentions only.

## 5. Connect both players through WebSockets

The following integration sketches show the boundaries of the future adapter. The authorization and world handlers still need implementation. Do not publish these fragments as a standalone server.

### A. Browser

After `/api/session` succeeds, construct the address from the page origin. Keep the current local Vite to Node development URL in a development-only branch. For the same-origin Worker build, use the following.

```ts
const url = new URL("/ws", location.href);
url.protocol = location.protocol === "https:" ? "wss:" : "ws:";
const socket = new WebSocket(url);
```

The browser includes the applicable session cookie. Keep credentials out of query strings and logs. Do not trust a client-supplied member ID. Replace the local identity-bearing join with an authenticated resume intention. Until the first snapshot arrives, show a connecting state and keep movement disabled.

### B. Worker

For the production environment, enforce the exact hostname. Route `/api/*` to the appropriate handlers. For `/ws`, require the correct method, upgrade and browser origin. Check the session in the object before accepting the socket. Use an explicit local origin allowlist in the development environment.

```ts
// Inside the Worker fetch handler, after matching the exact /ws path.
if (request.method !== "GET" ||
    request.headers.get("Upgrade")?.toLowerCase() !== "websocket") {
  return new Response("WebSocket upgrade required", {status: 426});
}
if (request.headers.get("Origin") !== "https://commons.pr-axisdev.com") {
  return new Response("Origin refused", {status: 403});
}
const id = env.PILOT.idFromName("invited-pilot-v1");
return env.PILOT.get(id).fetch(request);
```

Return the upgrade response intact. Never let the browser select a different object or room by supplying a routing ID. Route both players' session operations and live connections to the same named authority. Inside it, keep membership and visibility separate for each place, table and private room.

### C. Durable Object

Use [WebSocket Hibernation](https://developers.cloudflare.com/durable-objects/best-practices/websockets/). In the object's `fetch`, check admission, protocol, session, account and connection limits. Reject an invalid session before the handshake. On success use a pair as follows.

```ts
// session has already been validated against server storage.
const pair = new WebSocketPair();
const [client, server] = Object.values(pair);
this.ctx.acceptWebSocket(server);
server.serializeAttachment({
  memberId: session.memberId,
  sessionId: session.internalId,
  connectionId: crypto.randomUUID()
});
return new Response(null, {status: 101, webSocket: client});
```

- Use `ctx.acceptWebSocket` with the [hibernation callbacks](https://developers.cloudflare.com/durable-objects/api/hibernatable-websockets-api/). Keep only minimal internal references in attachments. Exclude raw credentials, positions and message content.
- In `webSocketMessage`, read the attachment, revalidate authorization and check payload size, type, sequence, action ID and rate limits. On resume send the current allowed snapshot, map revision, server time, clock and surface. For each action, execute the shared authoritative world logic and send only authorized changes. Deduplicate retries of purchases and other durable operations.
- In `webSocketClose` and `webSocketError`, use one idempotent cleanup path. Match the connection ID so a delayed close cannot remove a newer session. On the last connection for that member, stop movement at the completed tile and save the return state. Follow the existing seat hold and trip rules.
- On wake, load persistent data before handling a message. Enumerate `ctx.getWebSockets()`, deserialize attachments, check sessions again and rebuild place membership. Stop simulation timers when nobody is actively playing. Use an alarm for the next real deadline. Pending timers can keep an object awake. Never depend on receiving a shutdown callback.
- Reconnect with bounded exponential backoff and jitter. A lost network connection can retry. An expired or revoked session must return to sign-in. On reconnect apply a fresh server snapshot before resuming input. Avoid replaying stale movement, chat or purchases. Show whether progress was saved if storage fails.

## 6. Initialize SQLite and persist the world

Run idempotent schema initialization in the object before accepting play, using `ctx.blockConcurrencyWhile` to serialize startup. The following example covers the shared climate only. Keep the rest of the schema in separate versioned migrations.

```ts
const sql = this.ctx.storage.sql;
sql.exec(`CREATE TABLE IF NOT EXISTS world_climate (
  singleton INTEGER PRIMARY KEY CHECK (singleton = 1),
  format_version INTEGER NOT NULL,
  clock_ms INTEGER NOT NULL CHECK (clock_ms >= 0),
  snow REAL NOT NULL CHECK (snow BETWEEN 0 AND 28),
  water REAL NOT NULL CHECK (water BETWEEN 0 AND 5)
)`);
const [row] = sql.exec("SELECT * FROM world_climate WHERE singleton = 1").toArray();
```

Seed a fresh world only after a successful empty read. On later starts, construct and validate the [checkpoint](../src/world/checkpoint.ts) from the stored version, clock and ground depths. Restore membership rights and keys before validating each player's return tile. A failed read or unknown version must close admission and preserve existing data. Write a dirty climate snapshot using bound parameters.

```ts
const save = world.checkpoint();
if (save.surface) {
  sql.exec(
    `INSERT INTO world_climate (singleton, format_version, clock_ms, snow, water)
     VALUES (1, ?, ?, ?, ?)
     ON CONFLICT(singleton) DO UPDATE SET
       format_version = excluded.format_version, clock_ms = excluded.clock_ms,
       snow = excluded.snow, water = excluded.water`,
    save.version, save.clock, save.surface.snow, save.surface.water
  );
}
```

1. Start with dirty saves every active minute and on orderly departure. Measure actual writes. Keep movement streams and animation frames out of SQL. Through the object's private `ctx.storage.put` API, replace a single return record for each authenticated member. This API also uses [SQLite-backed storage](https://developers.cloudflare.com/durable-objects/api/sqlite-storage-api/) and consumes quota. Persist a safe server-validated location. Keep no route history and remove stale records on account deletion.
2. Add migrations for credentials, sessions, invites, member profiles, permissions, ownership, moderation and other durable state. Use transactions and unique operation IDs for grants and purchases. Acknowledge a durable action only after it commits. Failed saves must produce a visible error and block changes that cannot be stored.
3. Revalidate map, access and occupancy on resume. Keep private locations out of unrelated snapshots and logs. Do not import local demo identities or save files into production.

## 7. Test the Worker without publishing

After implementing the adapter and configuration, run from a fresh checkout. Use [local bindings](https://developers.cloudflare.com/workers/local-development/) and disposable development identities throughout.

```powershell
npm ci
npx wrangler types
npm run check:decisions
npm test
npm run build:web
npx wrangler deploy --dry-run --outdir dist/worker-check
npx wrangler dev --local --port 8787
```

1. Run the new Worker type check and integration tests. Test two isolated browser profiles against the local Worker using a loopback development origin. Enroll different accounts. Confirm that a used invite fails, and that changing the query string cannot impersonate someone else.
2. Open **Developer Tools → Network → WS**. Select the `/ws` request. Confirm status **101 Switching Protocols** for a signed-in client and inspect Messages for the initial approved state. Both players must see the same game clock and accumulated precipitation. An unauthenticated or wrong-origin connection must fail before upgrade.
3. Walk to different places during snow, wait through one save interval, disconnect, stop Wrangler and restart with the same local persistence directory. Verify clock, ground, return tiles, keys and ownership. Test interrupted walks, network loss, delayed closes, a revoked room key and occupied tiles. Test socket sleep and wake on the locked hosted pilot as well.
4. Check rate limits, block and report, replay attempts, permission changes, sign-out, storage failures and private area boundaries. Complete the [release checks](playtest.md). Confirm account deletion, retention, backups and recovery with disposable data.
5. Measure CPU per invocation, database rows, bandwidth, active duration and memory with the full city. Keep nearby updates restricted to authorized recipients. Run the existing local Node regression with `node --expose-gc scripts/two-player-fps.mjs --islands --bundle --rain`. Set `CHROME_PATH` if needed. Repeat the real two-player journey on the Worker separately.

## 8. Bind the subdomain and deploy a locked pilot

**This stage changes the Cloudflare account. Reserve it for an approved release.** Recheck the linked plan limits on release day.

1. In Cloudflare **DNS → Records**, look up the exact name `commons.pr-axisdev.com` and record any existing service and values. A conflicting CNAME prevents custom-domain creation. Resolve existing service ownership and plan the cutover before replacing any record. Leave mail, apex DNS and unrelated subdomains untouched.
2. Use the [Worker Custom Domain](https://developers.cloudflare.com/workers/configuration/routing/custom-domains/) in the configuration above. Cloudflare provisions DNS and a certificate for the hostname. Avoid a second CNAME to a preview site. Review repository deployment triggers so a source push cannot publish an unreviewed build.
3. Require a closed default when secrets or admission settings are absent. Verify the dry run, which files are public, and the first migration. Sign in using the authorized Cloudflare account and check its identity before the first deploy.

```powershell
npx wrangler login
npx wrangler whoami
# Only after confirming the intended free account, zone and release
npx wrangler deploy
```

4. In **Workers & Pages → axis-commons → Settings → Variables and Secrets**, set required server-only values as encrypted secrets. Alternatively use [Wrangler secrets](https://developers.cloudflare.com/workers/configuration/secrets/) through `npx wrangler secret put NAME` once per name defined by the adapter, entering values interactively. Never put private values in command arguments, logs, screenshots or client code. Review the resulting version and [Wrangler deployment commands](https://developers.cloudflare.com/workers/wrangler/commands/workers/).
5. Check **Settings → Domains & Routes** for the exact hostname. Verify the certificate and load `https://commons.pr-axisdev.com`. Confirm the expected application version, a healthy `/api/health`, a rejected anonymous socket and a successful authorized `wss://commons.pr-axisdev.com/ws` upgrade. Verify that there are no requests to localhost and no alternate preview hosts.
6. Enable only the two approved invitees. Confirm one shared authority and two distinct identities. Run the preceding recovery and privacy checks again. Check Workers and Durable Objects metrics for quota headroom. The proposed [budget policy](technical-plan.md) pauses expansion at 70% of a daily allowance and closes admissions at 85%. Monitor storage and CPU limits separately. If the free plan cannot sustain the simulation, keep the game local.

## 9. Troubleshoot and recover

| Symptom | Check |
| --- | --- |
| Page opens but the game tries port 8080 | Inspect the shipped WebSocket URL, rebuild without local environment overrides and confirm the Worker version. |
| Socket returns HTML, 200 or 404 | Check the exact path, the Worker-first rule and that the upgrade reaches the object unchanged. |
| Socket returns 401 or 403 | Verify the host-only cookie, session expiration, admission policy, exact Origin and passkey relying party. Keep the origin check enabled. |
| Socket drops during play | Inspect close codes, invocation errors, duration, CPU, memory and quotas. Check resume and hibernation after a disconnect. Never log raw session data. |
| Players see different cities or start over | Verify the namespace binding, stable object name, storage version, member IDs and restore ordering before reconnect. |

Record the commit, Worker version, migrations, schema version, restore bookmark and prior hostname settings for each release. Test restoration with disposable data.

- For a code regression, close admission and verify that the last version can read today's schema. Use **Deployments → Rollback** when compatible. A [Worker rollback](https://developers.cloudflare.com/workers/versions-and-deployments/rollbacks/) leaves storage unchanged and may be unavailable across certain migrations.
- For corrupted storage, stop writes. Review the impact on every member before approving recovery. Hosted [SQLite point-in-time recovery](https://developers.cloudflare.com/durable-objects/api/sqlite-storage-api/) covers the whole object, including key-value state, within 30 days. Reconcile subsequent purchases, deletions and revocations before reopening. Local JSON files require their own backup.
- To withdraw the release, close admissions and restore only the affected hostname through the approved change process. Retain the object and migration history for recovery.

Project decisions used here include D-001, D-002, D-004, D-007, D-016, D-094, D-102, D-109, D-123, D-138 and D-139.
