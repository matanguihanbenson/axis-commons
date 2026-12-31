# Deploying Axis Commons at commons.pr-axisdev.com

**Current status · Local only.** The production client and Cloudflare adapter are prepared for local verification. The domain is active and the owner reports Workers Free. No hosted route or remote storage is required for these tests.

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

To try the real passkey and SQLite path on port 5173, stop the demo, then follow [Play with a saved account](help-local.md#play-with-a-saved-account). `npm run play` uses a loopback Worker with its own storage. To check persistence against a disposable directory and temporary port, run `npm run build:web` followed by `node scripts/test-local-accounts.mjs`. This test uses a local browser with a virtual authenticator.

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
| [Workers limits](https://developers.cloudflare.com/workers/platform/limits/) | 100,000 dynamic requests/day, 10 ms CPU per incoming HTTP invocation, 128 MB per isolate and 64 MiB per Worker bundle. Check the [Durable Object CPU limit](https://developers.cloudflare.com/durable-objects/platform/limits/) separately. |
| [Static assets](https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/) | Direct asset requests are free and unlimited. Check [file limits](https://developers.cloudflare.com/workers/platform/limits/) of 20,000 files and 25 MiB per file. |
| [Durable Object compute](https://developers.cloudflare.com/durable-objects/platform/pricing/) | 100,000 request units/day and 13,000 GB-s/day. Count connection opens, HTTP, alarms and incoming application messages at the documented 20 to 1 billing ratio. Outgoing messages are free. |
| [SQLite usage](https://developers.cloudflare.com/durable-objects/platform/pricing/) | 5 million rows read/day and 100,000 written/day. Account for indexes, deletes and object key-value storage. Check [storage limits](https://developers.cloudflare.com/durable-objects/platform/limits/) of 1 GB per free object and 5 GB across the account. |

A 10 Hz save of a single row would consume **864,000 writes per day**. One checkpoint every 30 active seconds costs up to 2,880 scheduled writes a day before other operations. Keep the local five-second file interval separate from hosted storage. Browser FPS cannot establish cloud capacity. Test the real simulation cost first. A free limit can interrupt play and saves.

## 3. Run the Worker locally

From the repository root in a private interactive terminal, install the pinned dependencies and run the isolated checks. The browser test needs a local Chromium installation. Set `CHROME_PATH` to the executable if the project’s test browser is absent.

```powershell
npm ci
npm run typecheck
npm run check:decisions
npm run test:worker
```

For a manual test, stop the automated check first. Leave the regular two-player servers stopped. The following commands use [local bindings](https://developers.cloudflare.com/workers/local-development/).

```powershell
npm run invites:local -- 2
npm run dev:worker
```

1. Save the two invitation codes privately. They expire after 24 hours. The generator writes only digests, expirations and loopback settings to the ignored `.dev.vars` file. It refuses to overwrite that file. To replace an expired batch, move the old file to a private location and run the generator again. Existing accounts keep their passkeys.
2. Visit [localhost on port 8787](http://localhost:8787) in two separate browser profiles on this computer. Type **localhost** exactly. The IP spelling is a different WebAuthn origin. Each player chooses **Use an invite**, enters their own name and code, creates a passkey and saves both one-time recovery codes privately. Test credentials for localhost stay separate from the real domain.
3. Use **Menu → Account** for sign-out and adding a second key within ten minutes of sign-in. Choose **Recover account** at sign-in if needed. A successful recovery replaces all passkeys and recovery codes and terminates all existing sessions for that member. Store the replacement codes.
4. Stop the test with Ctrl+C. Keep `.wrangler/`, `.dev.vars` and browser credentials private. Reusing Wrangler's persistence directory preserves test accounts. Never import fictional credentials or Node test files into production.

## 4. Account boundary

[Worker settings](../wrangler.jsonc) omit public routes and disable both preview URLs and workers.dev. With `PILOT_OPEN` unset or false, or missing or malformed `INVITES`, authentication and play return 503. The health endpoint reports admission configuration only. Test actual database access separately. The blocked state can still serve static assets.

- [SimpleWebAuthn](https://simplewebauthn.dev/docs/packages/server) verifies discoverable passkeys with user verification, one-use three-minute challenges, an exact origin and a host-specific relying party ID. The deployed target is `https://commons.pr-axisdev.com`. Never copy `LOCAL_ORIGIN` to the hosted environment.
- `POST /api/options` and `POST /api/verify` handle enrollment, login, adding a key and recovery. Registration consumes an invitation in the same SQLite transaction as the member, credential, recovery digests and session. Names are unique without regard to ASCII case. IDs are immutable.
- `GET /api/session` restores the current account. The seven-day opaque cookie uses `__Host-commons`, Secure, HttpOnly, SameSite=Strict and Path=/. SQLite stores the digest. State-changing calls require the exact Origin, JSON and a custom header. `POST /api/logout` revokes this session. Keep codes and cookies out of logs.
- Hosted free-text chat stays disabled server-side while moderation is unavailable. Before enrolling real people, finish staff controls, help, reporting, blocking, moderation, retention, closure and recovery procedures. Database ban checks alone do not provide those tools.

## 5. Live game

The production client signs in before connecting to the same host at `/ws`. The object validates the origin and session, accepts a [hibernating WebSocket](https://developers.cloudflare.com/durable-objects/best-practices/websockets/) and binds its identity on the server. The first intention is `resume`. Only the Node demo accepts a member selector. A newer active tab replaces the previous game connection. The closed pilot has a provisional ceiling of twelve sockets, including pending connections.

Both hosts share the same [world](../src/world/world.ts), [validation and filtered updates](../src/realtime.ts). D-145 keeps one object for all five islands. Active players, camera views and approaching passengers determine which streets run. The last departure suspends an island in memory. As long as another city is active, the shared clock advances and the object can still consume duration. After the last disconnect the game checkpoints, cancels its timers and becomes eligible for [hibernation](https://developers.cloudflare.com/durable-objects/concepts/durable-object-lifecycle/). Persistent deadlines and account cleanup can still wake it. On wake, attachments are checked against saved sessions and the authoritative game is reconstructed. Treat sustained game CPU and traffic as unproven on Workers Free.

## 6. SQLite and return points

The [v1 class migration](https://developers.cloudflare.com/durable-objects/reference/durable-objects-migrations/) creates SQLite-backed storage for the named `invited-pilot-v1` object. Keep this name and `PILOT` binding stable. Append future class migrations and version data changes in [schema.ts](../worker/schema.ts). No D1 resource, connection string or external database is needed.

The independent SQLite schema advances to version 3 on first open. Version 2 removes sessions belonging to banned members and installs a trigger to revoke sessions atomically on future bans. Unbanning requires a fresh login. Each message still checks session ownership and expiry. Version 3 adds an optional public character name and a validated appearance to each account. The profile is bound to the sign-up challenge and created with the credential. Older accounts keep their username as a display name and import any saved look on first game load. Earlier builds cannot read the upgraded database. Test migration and rollback with disposable data before opening admission.

The [storage adapter](../worker/game.ts) keeps accounts, credentials, avatar choices, seats, awards, Orbit relationships, plans, lots, houses, room keys, car registrations, fare balances and other progress. Object key-value storage holds one replacement checkpoint of completed return tiles, clock and ground conditions. It checkpoints every 30 seconds in an active city, on disconnect and at selected transitions. A crash can lose recent movement. Traffic and trips rebuild from the last safe return point. Calendar season follows UTC and a later forecast can change the weather. Neither server records a trail of player positions.

## 7. Pre-release checks

1. Run the new Worker type check and integration tests. Test two isolated browser profiles against the local Worker using a loopback development origin. Enroll different accounts. Confirm that a used invite fails, and that changing the query string cannot impersonate someone else.
2. Open **Developer Tools → Network → WS**. Select the `/ws` request. Confirm status **101 Switching Protocols** for a signed-in client and inspect Messages for the initial approved state. Both players must see the same game clock and accumulated precipitation. An unauthenticated or wrong-origin connection must fail before upgrade.
3. Walk to different places during snow, wait through one save interval, disconnect, stop Wrangler and restart with the same local persistence directory. Verify clock, ground, return tiles, keys and ownership. Test interrupted walks, network loss, delayed closes, a revoked room key and occupied tiles. Test socket sleep and wake on the locked hosted pilot as well.
4. Check rate limits, block and report, replay attempts, permission changes, sign-out, storage failures and private area boundaries. Complete the [release checks](playtest.md). Confirm account deletion, retention, backups and recovery with disposable data.
5. Read the [local capacity report](worker-capacity.md). Estimate the intended day with `npm run budget:free`. Run `npm run bench:city`, `npm run bench:islands`, `npm run bench:sockets` and `npm run bench:worker` separately after the build. Set `CHROME_PATH` if needed. Keep nearby updates restricted to authorized recipients. The longer Node regression is `node --expose-gc scripts/two-player-fps.mjs --islands --bundle --rain`. Measure deployed CPU, memory and available account quotas only after separate approval.

## 8. Bind the subdomain and deploy a locked pilot

**This stage changes the Cloudflare account. Reserve it for an approved release.** Recheck the linked plan limits on release day.

1. In Cloudflare **DNS → Records**, look up the exact name `commons.pr-axisdev.com` and record any existing service and values. A conflicting CNAME prevents custom-domain creation. Resolve existing service ownership and plan the cutover before replacing any record. Leave mail, apex DNS and unrelated subdomains untouched.
2. Use the [Worker Custom Domain](https://developers.cloudflare.com/workers/configuration/routing/custom-domains/) only after approval. Add a top-level `"routes": [{"pattern":"commons.pr-axisdev.com","custom_domain":true}]` entry to `wrangler.jsonc` for the release. Cloudflare provisions DNS and a certificate for the hostname. Avoid a second CNAME to a preview site. Review repository deployment triggers so a source push cannot publish an unreviewed build.
3. Require a closed default when secrets or admission settings are absent. Verify the dry run, which files are public, and the first migration. Sign in using the authorized Cloudflare account and check its identity before the first deploy.

```powershell
npx wrangler login
npx wrangler whoami
# Only after confirming the intended free account, zone and release
npx wrangler deploy
```

4. In **Workers & Pages → axis-commons → Settings → Variables and Secrets**, set the server-only `INVITES` secret. Use `node scripts/invites.mjs 2` in a private terminal for a fresh hosted batch. Copy only the JSON digest list into the secret. Keep the codes separate. Alternatively use [Wrangler secrets](https://developers.cloudflare.com/workers/configuration/secrets/) through `npx wrangler secret put NAME` once per name defined by the adapter, entering values interactively. Never put private values in command arguments, logs, screenshots or client code. Review the resulting version and [Wrangler deployment commands](https://developers.cloudflare.com/workers/wrangler/commands/workers/).
5. Check **Settings → Domains & Routes** for the exact hostname. Verify the certificate and load `https://commons.pr-axisdev.com`. Confirm the expected application version, a closed `/api/health` response (503) and a rejected anonymous socket. Verify that there are no requests to localhost and no alternate preview hosts.
6. After separate approval and all safety checks, change the hosted `PILOT_OPEN` string to `true` in the reviewed release configuration and publish the new version. Enable only the two approved invitees. Verify an authorized `wss://commons.pr-axisdev.com/ws` upgrade. Confirm one shared authority and two distinct identities. Run the preceding recovery and privacy checks again. Check Workers and Durable Objects metrics for quota headroom. The proposed [budget policy](technical-plan.md) pauses expansion at 70% of a daily allowance and closes admissions at 85%. Monitor storage and CPU limits separately. If the free plan cannot sustain the simulation, keep the game local.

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

## Daily admission guard

The object stores one UTC-day aggregate of its own estimated resource use. The active-time estimate counts simulation timers and overlapping handlers once, excluding idle gaps. Cloudflare decides when hibernation occurs. At 70% the game pauses new sessions, authentication flows and upgrades. Logout stays available. Existing sessions require operator supervision, especially at the proposed 85% wind-down point. Unflushed work and external account use can make the counters incomplete. Use the actual Cloudflare account meters before deciding to open or expand the pilot.

The settings `PILOT_RESERVED_PERCENT` and `PILOT_CONNECTIONS` are optional string variables. They default to zero extra percentage points and twelve sockets, respectively. Invalid limits keep the pilot closed. Increasing the connection limit up to 100 is intended for controlled testing. It does not grant extra Free quota or verify concurrency. See the [capacity report](worker-capacity.md).

Project decisions used here include D-001, D-002, D-004, D-007, D-016, D-094, D-102, D-109, D-123, D-138, D-139, D-140, D-141, D-142, D-143 and D-144.
