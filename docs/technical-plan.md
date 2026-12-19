# Axis Commons · Technical plan for a ₱0 pilot

[Product draft](../README.md) · [Isometric town spec](city-visual-spec.md) · [Playtest](playtest.md) · 19 December 2026 · Hosted design proposed, local prototype in progress

**Recommendation.** Use a static TypeScript client and one SQLite-backed Cloudflare Durable Object for the invited group. A Durable Object is a small server with its own persistent database. This lets one authority decide who got a seat, who can see a message and whether a reward was already earned. The main compromise is that this group shares one server location and one failure point.

**Budget policy.** Use existing hardware and local tools first. For hosting, use only an explicitly confirmed Workers Free account with enough unused quota. Do not enable a paid subscription, trial with automatic conversion, billable add-on, metered fallback or paid build pipeline. If that condition fails, keep testing locally. Existing domain renewal, equipment, connectivity, labor and any future professional review are outside the new service budget.

## 1. Minimal stack

| Layer | Proposed choice | Work it does |
| --- | --- | --- |
| Browser | TypeScript, Vite, ordinary HTML controls and [PixiJS](https://pixijs.com/8.x/guides/getting-started/intro) | Draw the original sprite layers, tile map and animations. Keep chat, settings and all actionable controls in the DOM. Preserve the [renderer license](https://github.com/pixijs/pixijs/blob/dev/LICENSE). |
| Static delivery | [Workers Static Assets](https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/) | Serve the shell, original artwork and map directly. Build locally. Only dynamic paths need application code. |
| HTTP entry | One [Cloudflare Worker](https://developers.cloudflare.com/workers/platform/pricing/) | Match the host and route, check origin, limit request size, serve `/api/*` and pass `/ws` upgrades to the pilot object. |
| Live world | One [Durable Object](https://developers.cloudflare.com/durable-objects/best-practices/rules-of-durable-objects/) with the [WebSocket Hibernation API](https://developers.cloudflare.com/durable-objects/best-practices/websockets/) | Authorize sessions, manage both zones and three tables, validate actions, choose recipients and reconstruct live state after sleep. |
| Persistence | The same object's [embedded SQLite database](https://developers.cloudflare.com/durable-objects/api/sqlite-storage-api/) | Store members, permissions, seats, activity boundaries, mementos, moderation and minimal test data. No separate database subscription. |
| Identity and assets | Browser passkeys, manually issued single-use invitations, system fonts, original sprites and generated stamp designs bundled with the app | Avoid delivery APIs for email or SMS, remote avatars, uploads, asset subscriptions and third-party login dependencies. |

**Local first.** Use the [Cloudflare Vite plugin or Wrangler with local bindings](https://developers.cloudflare.com/workers/local-development/). Keep remote bindings, preview deployments and production credentials out of local tests. Seed two fictional members in an isolated development store. Exclude the test login path and its data from hosted builds. Local development can prove behavior, but it cannot certify hosted quota use, placement or latency.

**What moved out of the early stack.** The first shell needs no server-rendered pages. The local prototype uses PixiJS 8 and Vite; touch, keyboard, reduced-motion and performance checks remain open. A room with fixed tiles, destinations and seats can use a short list of WebSocket actions. That removes the need for a separate Colyseus process, Redis presence service, managed Postgres or voice server during the pilot. Reconsider them when requirements justify their operational cost. D1 is also optional later for data shared across independent rooms.

## 2. What fits on Free

Provider documentation checked 19 December 2026. Confirm again before hosting. The limits below apply to different meters. Available headroom depends on other workloads on the account.

| Meter | Published Free allowance | Design consequence |
| --- | --- | --- |
| [Direct static assets](https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/) and [asset limits](https://developers.cloudflare.com/workers/platform/limits/) | Free, unlimited direct requests. Up to 20,000 files per version and 25 MiB per file. | Use static-first routing for the application shell, status page and art. Test deep links and API routing. Avoid a catch-all Worker invocation. |
| [Worker](https://developers.cloudflare.com/workers/platform/pricing/) | 100,000 requests/day and 10 ms CPU per invocation | One upgrade counts as one Worker request. Keep Worker logic short. Profile authentication and cold paths. |
| [Durable Object requests](https://developers.cloudflare.com/durable-objects/platform/pricing/) | 100,000/day | Count upgrades to the object, HTTP requests, RPC calls and alarms. Every 20 incoming WebSocket messages count as one request for pricing. Outgoing messages are excluded from that meter. |
| [Durable Object duration](https://developers.cloudflare.com/durable-objects/platform/pricing/) | 13,000 GB-s/day | Each active object uses 0.128 GB in the provider's worked examples. One continuously active object for 24 hours uses 11,059.2 GB-s. Two use 22,118.4 GB-s and exceed Free. |
| [Durable Object SQLite](https://developers.cloudflare.com/durable-objects/platform/pricing/) | 5 million rows read/day, 100,000 rows written/day, 5 GB total stored | Use indexed lookups. Count index changes, deletions and alarm scheduling. Keep positions and animation frames out of SQL. Storage accumulates across days. |

Daily limits reset at **00:00 UTC, or 08:00 in Manila**. Free service can reject requests or storage operations when a limit is exhausted. Treat that as possible downtime. Static delivery needs a separate error path that works when application code cannot run.

### A worked evening

Suppose 12 people share a neighborhood for two hours. Each spends 25% of the time walking and sends six other messages per minute on average. Allow ten non-message requests to the object per person including the upgrade, plus 60 alarm invocations per active object-hour. Those are planning assumptions, not measured averages or a polling schedule.

| Daily demand for this test | Destination changes, average 1/s while walking | Position stream, 15/s while walking |
| --- | ---: | ---: |
| Walking messages | 21,600 | 324,000 |
| All other incoming messages | 8,640 | 8,640 |
| Request equivalents for messages | 1,512 | 16,632 |
| Other calls and alarms | 240 | 240 |
| **Total object request equivalents** | **1,752** | **16,872** |
| Duration assuming no sleep during the test | 921.6 GB-s | 921.6 GB-s |

Recalculate for each group and add the results. Multiply people × seconds together × (walking fraction × movement rate + other messages per second). Divide by 20, round up for planning and add all non-message object calls and alarms. Duration is the sum of active object-seconds × 0.128. Count time outside the event as well. Do not multiply duration by connected people sharing the same object.

The example leaves room on **two** meters. Worker CPU, Worker traffic, storage, network quality and distribution of messages still need testing. For example, saving each of the 324,000 position updates would exceed the SQLite daily write allowance even with one row per update. For a separate storage estimate, 12 people each chatting twice per minute for 120 minutes produce 2,880 messages. One insertion and one expiry deletion per message already imply 5,760 row changes before indexes and other records.

### How to stay within budget

- Before each hosted test, check account plan, other applications' demand, storage, remaining daily quota and who can pause entry. Reserve capacity for moderation and cleanup.
- During the first tests, compare [provider metrics](https://developers.cloudflare.com/durable-objects/observability/metrics-and-analytics/) with local counters for raw messages, upgrades, other calls, alarms, SQL rows, duration, errors and reconnects. Dashboard message counts can show raw volume. Apply the 20-to-1 adjustment once, only to eligible incoming messages.
- Proposed operating rule for **any** daily meter, including existing usage — at 70% used, stop expanding the group and drop optional analytics. At 85%, close new admissions and wind down live sessions. Check storage independently. For per-invocation CPU failures, pause the affected feature immediately. Monitoring can lag.
- Keep a static closure page and a local Leave action. On failure, stop retries, label unsaved changes, retain a local mute for the current view and never show a successful report until committed. Publish a second staffed safety contact in the rules before inviting anyone. Avoid collecting sensitive evidence through an unapproved channel.
- Reduce hours, participants or features if demand rises. An upgrade requires a separate decision. A product limit of 12 is a test target, never a performance guarantee.

## 3. Room behavior

**One server, two zones.** The Worker routes requests for the pilot to a fixed object. The object verifies the session before accepting a world connection. The browser cannot create arbitrary object names. A member has one active world connection. A second tab offers a deliberate takeover. Invalidate the previous connection before accepting input from the replacement. Serialize all seat, relationship and block changes in the same object. Static wall collisions and seat ownership matter. Let avatars pass through one another to prevent doorway obstruction.

**Walking.** A click, tap or keyboard direction proposes a bounded destination on the current map. Validate the session, zone, sequence number, map revision, speed and path. Compute the current tile from the previous path and server time. Send accepted waypoints, start time, speed and sequence to eligible viewers in that zone. The browser renders intermediate steps. Handle stop and direction changes immediately. Derive proximity again on chat, seating and interaction. Do not trust client coordinates. Coalesce repeated keyboard input and measure the actual average rate.

**Sitting and drinks.** In one transaction check distance, availability, restrictions and duplicate action ID, then claim the seat. A unique seat key and a unique seated-member constraint settle races. Animate only the accepted result. Store a drink ready time, then render arrival locally. Repeated orders cannot create a second claim or duplicate stamp. Standing releases the seat. Leaving a zone clears its subscriptions.

**Shared focus.** A seated member starts a session. Store its start, end and participants. A late arrival receives time remaining. On host departure, offer control to the earliest remaining participant. If nobody remains, end the session. Finish once at the deadline. Browsers draw their own countdown. Use the object's [single alarm](https://developers.cloudflare.com/durable-objects/api/alarms/) for the nearest pending deadline and process all due tasks safely on retries. Also reconcile overdue work on wake.

**Sleep and recovery.** Avoid permanent timers, including game ticks and database heartbeats. The [lifecycle rules](https://developers.cloudflare.com/durable-objects/concepts/durable-object-lifecycle/) allow an idle object to sleep. Restore live member IDs, zone and short path state from compact socket attachments after sleep. Attachments disappear with the connection. Save seats and focus deadlines in SQLite. After unexpected disconnect, hold the seat for 30 seconds from detection, recheck the member and issue a fresh snapshot. A lost path can resume at a safe entrance. An explicit exit, suspension or block that requires separation releases the seat immediately. Test abrupt restarts separately from hibernation.

**Growth.** Locally exercise a second instance and friend routing with synthetic members before opening another hosted instance. Each additional active object consumes duration. If growth warrants it, split account, friend and moderation records into a shared store such as [D1](https://developers.cloudflare.com/d1/platform/pricing/) and give each instance its own room authority. Recheck [database limits](https://developers.cloudflare.com/d1/platform/limits/), migration rollback, cross-room block propagation and placement first. Never split a group silently or create unlimited rooms to handle overflow.

**Portability.** Keep map rules, seating, focus, Orbit permissions and award logic in plain TypeScript. Isolate Cloudflare bindings, storage and sockets behind small interfaces. Verify a local export and import of the pilot's durable records with fictional data. If the available free services change, the same rules and records can move to another runtime with new adapters.

## 4. Identity, privacy and operations

1. **Enrollment.** Give each invited tester an expiring single-use enrollment code privately. Atomically consume it when a [passkey](https://developer.mozilla.org/en-US/docs/Web/API/Web_Authentication_API) is registered. Use a maintained server verifier such as [SimpleWebAuthn](https://simplewebauthn.dev/docs/packages/server). Test its runtime compatibility and CPU cost before committing. Require user verification, single-use challenges, exact origin and the specific Commons host as relying party ID. Allow a second passkey and provide single-use recovery codes stored as digests. Test recovery and session revocation before inviting members.
2. **Sessions.** Use an opaque [host-only session cookie](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html) with `__Host-` prefix, Secure, HttpOnly, Path=/ and SameSite=Strict. Protect state-changing requests against CSRF. Apply the [WebSocket security checks](https://cheatsheetseries.owasp.org/cheatsheets/WebSocket_Security_Cheat_Sheet.html) on connection and on each action. Enforce expiry, logout and bans on open connections. Keep tokens and conversations out of logs and URLs.
3. **Visibility.** Send only co-present avatars in the same zone, plus explicitly permitted Orbit activity. Hidden members remain visible to people physically present in that area. Restrict conversation to seated participants during the pilot. Keep free-text proximity chat, DMs, links, uploads and voice disabled for this test. Label the audience in the composer.
4. **Safety.** Mute suppresses a speaker. Block ends the relationship and plans, suppresses messages and join actions in both directions and prevents a shared table. Offer immediate separation without naming the blocker. Keep reporting available after leaving or blocking. Validate inputs as plain text, limit size and rate by action, and use a locally reviewed English and Filipino filter alongside human decisions. Disable chat if report handling or moderation is unavailable.
5. **Data.** Use immutable member IDs and unique normalized handles. Keep one record per unordered Orbit pair, directional blocks and mutes, and a unique award per member and stamp. Keep a short server-side chat buffer for reports. Restrict evidence to the relevant conversation and timestamps. Store report decisions, appeals and staff actions with actor and reason. Prevent ordinary application roles from editing the audit log. This alone offers no guarantee against a database administrator.
6. **Retention proposal for review.** Expire ordinary messages after 10 minutes and invitations after their window. Keep a minimal record of second visits for 14 days. Remove closed report evidence after 30 days unless an authorized hold applies. Agree on account closure, appeal deadlines, audit retention, backups and deletion procedures before real use. Include [point-in-time recovery](https://developers.cloudflare.com/durable-objects/api/sqlite-storage-api/) in that review. Test restoring a disposable dataset and reapplying deletions and restrictions before reopening.

## 5. Proposed host

**`commons.pr-axisdev.com`** can serve the app, API and secure WebSocket on the same origin. A public DNS lookup on 19 December 2026 returned Cloudflare nameservers for `pr-axisdev.com` and no existing name for `commons.pr-axisdev.com`. Public DNS cannot confirm account ownership, the Workers plan, existing routes or future availability.

[Cloudflare Custom Domains](https://developers.cloudflare.com/workers/configuration/routing/custom-domains/) require a controlled active zone and an available hostname. Cloudflare provisions the DNS record and certificate when the domain is attached. No registrar transfer is proposed. Recheck for conflicts including CNAMEs, redirects, wildcard routes and cookies shared by other pr-axis services. Never replace an existing record as a side effect of a test.

After separate approval, scope the binding to the exact hostname, protect or disable alternate preview hosts and verify HTTPS, WSS, sign-in, deep links and the closure page. Use the intended hostname before enrolling real passkeys. For a Philippines-based group, test a Southeast Asia [location hint](https://developers.cloudflare.com/durable-objects/reference/data-location/) on first creation. Placement is best effort. Measure from the networks members actually use. No DNS, hosting or account changes are part of this proposal.
