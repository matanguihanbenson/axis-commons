# Local Worker capacity and Free plan estimates

## D-147 · Kape shifts and apartment saves, 31 December 2026

The café shares one live order between up to two workers. The server checks the actor, ticket, step, timing and recipe. It recalculates demand only on first clock-in and each successful handoff. Walking animations, shot timers and drink layers run in the browser. The job adds no simulation interval, scheduled alarm or external service. An unfinished ticket is transient. A cold restart can clear the shift.

Only a completed order, purchase or furniture change writes personal progress. Both paychecks commit in one transaction. Each account has one row with an inventory bounded by the catalog, six placement slots and at most eight recent transactions. Achievement state derives from counters. The Worker sends private shop and apartment replies to the owner. Unchanged wallets are omitted from subsequent roster patches.

### Local evidence

- `npm run typecheck` and `npm test` passed, with 225 tests. The suite covers contribution requirements, concurrent work, a dropped coworker, replay, rollback, promotions, private snapshots, stale purchases, ownership and invalid placements.
- `npm run test:life` runs two real browser clients against a disposable Worker and SQLite database. The pair clocked in and completed the same order using separate accounts and parallel pastry and espresso actions. Both received 195 coins and 20 XP. The preparation sample recorded zero SQL writes. Serving wrote four SQLite rows for two new indexed progress records. Normal session checks, housekeeping and metering still count.
- The buyer entered Garden Flats, got a key, used the lift, placed an aquarium and reopened the game. The saved layout, balance, XP and achievements returned. The other balance was unchanged. `node scripts/test-local-accounts.mjs` separately verified a purchased fern and 2,320 coins across a full local server restart.

### Daily estimates for two players

Run `npm run budget:free -- 2 2 2 2 1 --kape` or `npm run budget:free -- 2 24 24 2 1 --kape`. These scenarios assume both players online together, one incoming action per second each including all café and furniture actions, full idle reserves, up to 120 completed shared tickets per active hour and 10 furniture changes per player-hour. Each changed personal record reserves two written rows even on later updates. Increase the input rate or writes for heavier play.

| Daily use | 2 hours | 24 hours | Account allowance |
| --- | ---: | ---: | ---: |
| Worker HTTP requests | 8 | 8 | 100,000 |
| Durable Object requests | 761 | 8,813 | 100,000 |
| SQLite rows read | 45,406 | 533,806 | 5,000,000 |
| SQLite rows written | 2,409 | 17,889 | 100,000 |
| Duration in GB-s | 921.6 | 11,059.2 | 13,000 |

The two-hour case fits the planning reserves. Continuous 24-hour activity reaches 85.1% of the daily duration allowance. The local meter pauses new joins at 70% pressure and the estimator flags 85% as **close**. Other applications share these account limits. Local samples cannot establish hosted CPU time, billing or uninterrupted availability. The pilot stays closed by default. See [Durable Object pricing](https://developers.cloudflare.com/durable-objects/platform/pricing/) and [Workers limits](https://developers.cloudflare.com/workers/platform/limits/).

## D-146 · Rainy-night timing and persistent characters, 31 December 2026

The [account launcher](help-local.md#play-with-a-saved-account) is separate from the fictional Node demo. It uses passkeys, same-origin sockets and local SQLite. The release configuration stays closed. Nothing in the load harness opens admission or raises the 12-connection pilot ceiling.

### Changes and regression checks

- Each junction now indexes the drivers who reserve or hold it. A queued driver searches the relevant sorted crosswalks. The before and after 440-step storm replays produced the same SHA-256 digest and 82,303,362 bytes. In this pair of local runs p95 fell from 47.57 to 38.89 ms. Timing varies with host load.
- A client requests roster patches when resuming. The server reuses identical member rows only against the same socket, member, place, map revision and sequence. Other players' private fields never form the baseline. Fresh and woken connections start from a complete roster. The client skips rebuilding unchanged menus.
- The renderer measures static street markings and shadows once per block. It skips offscreen paint and draws each of the original rain layers through non-overlapping cells, including the filtered edges. A late batch can arrive exactly on its simulation timestamp, so interpolation now accounts for time between packets as well as clock offset. It uses only confirmed motion.
- The local integration suite checks account isolation, passkey recovery, server-side appearance validation, avatar edits, a saved walking destination, hibernation and session revocation. The separate restart test creates a disposable account, shuts down Miniflare, starts a new instance against the same directory and checks identity, look, session and return position.

### A hundred simulated players

These are local, in-process simulation and serialization timings, with 20 receivers on each island. Each case runs 200 steps at 100 ms of simulated time per step. The test preserves all 564 residents, 628 fleet slots and over 2,000 regional motors. Its wall times include handling, physics, output and test bookkeeping. They cannot measure browser FPS, Cloudflare CPU time or sustained all-day capacity.

| Workload | Accepted / blocked | Planned tiles | Median | p95 | Longest | Output bytes |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Clear walks | 200 / 0 | 3,200 | 40.12 ms | 81.45 ms | 270.68 ms | 366,268,992 |
| Crowded starts | 110 / 90 | 1,577 | 37.28 ms | 84.33 ms | 262.51 ms | 349,655,257 |

The crowded starts intentionally aim at occupied or blocked tiles. The 90 blocked requests were explicit movement refusals. The full-roster walking control sent 419,181,332 bytes. The patch protocol saved 12.6% on this workload without changing routes. Both runs still had individual steps above the 100 ms budget. Keep the pilot closed until hosted limits and sustained traffic are verified.

### Two real browser sessions

Two separate passkey sessions ran uncapped on one Intel UHD GPU under Chromium at 1280 × 800 per player. The local Worker and both clients used the same simulated rainy night. The continuous interval begins after both clients join and includes waiting and boarding. The harness checks that each player is visible, moves, zooms and rides. It saves a screenshot after timing ends when passed `--capture`.

| Player | Walk FPS | Zoom FPS | Shared bus FPS | Continuous FPS | p95 frame | Longest frame | Frames over 100 ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Luna | 45.1 | 41.7 | 44.8 | 42.7 | 48.1 ms | 409.9 ms | 22 |
| Dara | 47.0 | 43.8 | 44.2 | 42.3 | 47.5 ms | 286.8 ms | 30 |

Both clients followed bus `plaza-avenue--1-5` for over 11 seconds of sampled motion. The final 98.6-second continuous run had p95 Worker callback spacing of 568 ms and a maximum gap of 2,836 ms. The longest observed hold of the displayed simulation clock was 3.03 seconds. This is separate from frame time. D-145's longer trial had higher average FPS and a longer maximum callback gap. The preceding two trials in this session varied from 41.0 to 43.8 FPS with maximum gaps of 723 and 1,358 ms. These runs do not establish steady 60 FPS or a consistent reduction in stalls.

A separate `node scripts/worker-sockets.mjs --bus` control closed Chromium after passkey enrollment. Both WebSockets boarded the same vehicle and agreed on its moving coordinates. Over 53.7 seconds the Worker had 97 ms median, 113 ms p95 and 1,385 ms maximum callback spacing. The two-second idle sample after both disconnects had zero street ticks and zero SQL or key-value operations. A long scheduling gap remains possible even without either renderer.

### Reproduce on the local test machine

Run these commands separately. The browser checks require the local Chromium executable described below. The storm, disposable credentials, simulated clients and performance instrumentation live only in the test harness.

```powershell
npm test
node --import ./scripts/storm-host.mjs scripts/island-load.mjs --walking
node --import ./scripts/storm-host.mjs scripts/island-load.mjs --moving
npm run test:worker
node scripts/test-local-accounts.mjs
node --expose-gc scripts/two-player-fps.mjs --worker --repeat --capture
```

## D-145 · Sleeping islands and districts, 29 December 2026

This local build relies on D-001, D-002, D-003, D-004, D-020, D-026, D-091, D-096, D-123, D-130 and D-138 through D-145. D-145 supersedes the D-144 parking-only sleep rule and revises active-time estimation. The pilot stays closed with the same connection and budget limits.

### A trip with one player

1. The host observes the player's district and its neighbors. It also follows a dispatched driver, train, garage, building entrance or same-island camera view when applicable. Panning sends a bounded district change, without moving the player or saving a camera trail.
2. Booking prepares the destination scene. On the way back, Liwasan builds hidden arrival blocks with the current road surface one at a time. The receiving streets wake before the camera crosses the chart boundary. In the tunnel that starts 12 tiles before the midpoint. For a timed ferry or flight the host looks 4.5 simulation seconds ahead.
3. When the last observer crosses, the original island stops local street physics. Its in-memory residents, vehicles, lane positions and route tasks remain available for the return. A player still on that island keeps their surroundings awake. Multiple observers share one set of active districts.
4. Working streets include connecting lanes, intersection reservations, response jobs, occupied crossings and garage maneuvers. Regional suppliers and through services can follow travel schedules for off-street portions on sleeping shores. They queue normally before entering an active street. The shared clock, weather and scheduled services keep advancing while another city is occupied. Unobserved traffic can develop differently from a fully stepped city.
5. After the last disconnect the server saves progress and stops recurring simulation and save timers. Durable deadlines such as account cleanup can still wake the shared object. A cold restart restores completed tiles, persistent progress, the game clock and ground conditions. Exact traffic queues, mid-trip motion and NPC poses remain transient under D-139.

Sleeping one island saves local simulation work. All five islands share one object, so one continuously active island can still keep the object awake all day. The local meter excludes idle gaps between events and counts overlapping handlers once. Actual [hibernation](https://developers.cloudflare.com/durable-objects/concepts/durable-object-lifecycle/) and billed duration depend on Cloudflare. No hosted usage was measured.

### Local verification

The Worker and browser tests used local processes and test accounts. The suite covered a solo ferry journey in both directions, the same residents on return, suspended traffic, a two-player bus crossing, a taxi return while the other player stays, camera changes, supplier deliveries and a simulated day with nobody connected. The Worker test also checked passkey login, recovery, cold restore and socket reconnection after forced object eviction.

Two authenticated WebSockets boarded the same moving bus. In 54.783 seconds the host advanced 54.9 simulation seconds. Its median callback gap was 95 ms, p95 was 111 ms and the maximum was 711 ms. Both clients received one full street frame and 551 deltas. After disconnect and the save, the next 2.146 seconds had zero ticks, alarms, scheduled alarms, packets, SQL or KV reads or writes. Both transient timers were off. The local estimate stayed at 59,585 active ms. This verifies shutdown in the local runtime, with no claim about provider billing.

The two visible 1280 × 800 Chromium clients ran uncapped on Intel UHD Graphics with Direct3D 11 at 20:30 in continuous rain. There were 564 residents, 628 Liwasan vehicles and 80 regional motors in the final test. Traffic outside the camera stays in the data for the map. The renderer interpolates nearby traffic, occupied cars and dispatches without blending every distant vehicle whenever a player rides. Screen bounds checks avoid temporary points for offscreen poses.

| Final run | Player 1 FPS | Player 2 FPS | p95 frame time in ms, P1 / P2 | Worst frame in ms, P1 / P2 |
| --- | ---: | ---: | ---: | ---: |
| Walk, 8.6 s | 44.8 | 45.7 | 40.3 / 33.6 | 114.3 / 82.6 |
| Zoom, 9.3 s | 51.4 | 49.9 | 37.4 / 39.7 | 77.6 / 96.2 |
| Moving together on the bus, 11.2 s | 45.3 | 44.5 | 48.5 / 48.3 | 263.4 / 278.1 |
| Continuous including dispatch, pickup and boarding, 219 s | 47.2 | 46.9 | 37.2 / 36.4 | 545.0 / 754.6 |

The continuous run had 40 and 42 frames of at least 100 ms. Both passengers moved seven tiles during the ride sample. The final Worker sample recorded 128.1 simulated seconds in 169.808 seconds, with a p95 callback gap of 876 ms and a maximum of 3.379 seconds. Warm-up separately reached 3.749 seconds. An earlier 65.6-second run before the final freight and interpolation changes averaged 47.6 / 47.1 FPS with a maximum server gap of 872 ms. The workloads varied in dispatch time and host load. These runs do not establish an improvement in FPS. The 60 FPS target and elimination of stalls remain open.

### Five active islands

Each rainy-night run used 100 in-process simulated members, 20 per island, with 200 steps of 100 simulated ms each. Times include the authoritative simulation, input and publication work, and hashing the output. These were synthetic receivers without browsers or hosted connections. All five sets of active districts were empty after disconnect in both runs.

| Workload | Accepted / blocked | Awake districts at end, Liwasan + each outer island | Median step | p95 step | Worst step | Bytes before compression |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Clear paths | 200 / 0 | 13 + 8 each | 72.18 ms | 196.70 ms | 799.12 ms | 419,181,332 |
| Crowded starts | 110 / 90 | 4 + 9 each | 72.48 ms | 206.37 ms | 1,986.74 ms | 367,136,397 |

The clear run scheduled 3,200 walking tiles. In the crowded test the game rejected blocked paths. Both retained 564 residents and 628 Liwasan vehicles. Regional motor counts were 2,026 and 2,024 respectively. The observed district counts exclude connecting lanes and safety work. Peak sampled Node heap was 110,527,528 and 107,529,240 bytes. Neither run maintained the 100 ms step budget at p95. These short tests cannot establish a 24-hour Workers Free capacity or justify increasing live admission.

```powershell
npm test
npm run test:worker
npm run bench:sockets -- --bus
npm run bench:worker -- --repeat
npm run bench:islands -- --walking
npm run bench:islands -- --moving
```

## D-144 · Simultaneous players across five islands, 29 December 2026

This revision extends D-001, D-002, D-004, D-020, D-026, D-091, D-123 and D-138 through D-143. The hosted pilot is still closed. All experiments used local processes. Nothing in the following commands opens the public pilot.

```powershell
npm test
npm run test:worker
npm run bench:islands -- --hundred
npm run bench:islands -- --hundred --legacy
npm run bench:islands -- --moving
npm run bench:islands -- --walking --legacy
npm run bench:islands -- --walking
npm run bench:worker -- --stride
npm run bench:sockets -- --bus
npm run budget:free -- 100 24 24 100 0.1
npm run budget:free -- 100 24 24 100 0.1 --regular
```

### What changed

- A held key or joystick direction requests up to 16 validated tiles on the server. The browser can renew near the last tile, redirect, or finish the current step on release or blur. The speed is unchanged at 625 ms per straight tile. An uninterrupted straight route needs about one message per ten seconds after startup. A tap, turn, obstruction or release changes this rate. Clicking a destination continues to use one walk request. Disconnection stops the route.
- The browser negotiates `delta-v2`. Unchanged motor identities and appearances can refer back to the previous ordered snapshot, with exact positions, door state, headings, models and loading state. Place changes, backpressure gaps and private trips reset the shared baseline. Old clients still get the old format. The server caches a public roster once per place per publication and applies each player's private information separately. NPC and movement changes go to the affected places. A player crossing a doorway updates both sides.
- When an outer island has neither observers nor a passenger trip for 30 seconds, unassigned circulating drivers can finish their loops, enter a depot and sleep. They keep their identities and rejoin through the usual gap checks when the island is visited or booked. Regional deliveries, passenger trips, cross-island services and the central city keep their real physics while the simulation is active. Parking off camera can change the future timing of an unwatched queue. This does not put an entire interconnected island to sleep.
- Reference weather now uses lazy hourly anchors and exact minute integration. UI-only tint and clock labels are computed on demand. Actual snow and water remain authoritative, advance with street physics and survive checkpoints. No elapsed-time approximation replaces live incidents, vehicle interactions or ground accumulation.
- The Worker records HTTP calls reaching the object, inbound frames, alarms, SQL cursor totals, KV operations, alarm schedules and estimated active time in one aggregate UTC-day ledger. It uses existing events and no extra timer. It normally flushes about once a minute and on the last disconnect, sooner for large message or write volumes. The calculator now includes a ledger write reserve. Forced saves, cold starts and activity patterns can vary.

### What the guard protects

New admissions pause at 70% of a tracked daily meter including the configured reserve, or 70% of the free object's storage limit. Existing sessions can still play and log out. This is an admission guard, not a hard account-wide spending cap. It cannot see other Workers, requests stopped upstream, all provider billing overhead or unflushed usage after an eviction. Idle time before eviction can also overestimate active duration. At 85%, the operating plan calls for winding sessions down. The guard does not forcibly disconnect existing players.

The optional `PILOT_RESERVED_PERCENT` setting reserves the same percentage on each daily meter for other applications. The optional `PILOT_CONNECTIONS` integer permits a controlled test ceiling of 1 through 100. Neither setting changes the closed-by-default switch. The configured default remains 12 connections. Increasing this setting requires a separate operational decision. The pure calculator still flags any peak above the default pilot. It does not contact Cloudflare.

### All-day planning

At 100 players the raw [object request allowance](https://developers.cloudflare.com/durable-objects/platform/pricing/) would permit about 0.23 inbound messages per player per second before upgrades, alarms and any other account traffic. One action every four seconds already consumes 108,000 units per day for actions alone. One shared object active for 24 hours consumes 11,059.2 GB-s, about 85.1% of the 13,000 daily allowance. It reaches the project's conservative 70% admission threshold after about 19 h 45 min even with no other usage. This limits late joins and reconnects.

The regular-input case assumes exactly one action every ten seconds per player, with no long gaps or extra heartbeats. The conservative case reserves full idle heartbeats and session sweeps in addition to that input. Both cases budget one indexed session read per inbound message and idle check, two extra reads per action or resume, and 500 additional reads and 500 additional writes per player for account and gameplay events. These are planning reserves. They cannot bound account activity, purchases or abusive traffic.

| Projected daily use | Object request units | SQLite reads | SQLite writes | Duration |
| --- | ---: | ---: | ---: | ---: |
| Regular input | 44,605 | 2,642,300 | 54,852 | 11,059.2 GB-s |
| Including all idle reserves | 51,805 | 3,362,300 | 54,924 | 11,059.2 GB-s |

The former four-read allowance for each message and idle sweep gave 6,386,400 projected reads in the conservative case. Part of the improvement comes from refining reserves for idle checks. Directory lookups now occur on connection and wake. The game continues to check the session digest, player and expiry in SQLite on each message and idle sweep. Schema version 2 revokes sessions transactionally when an account is banned. A ban also incurs deletion and index writes. The projections still exceed the project's pilot admission threshold on duration. At one action every five seconds the conservative read estimate exceeds the free limit.

### Local measurements

The 100-player comparison ran a deterministic local Node simulation for 200 street steps (20 simulated seconds) on a rainy night. Each of the five islands had 20 simultaneous synthetic receivers. All 564 residents, 628 city vehicles and 2,026 regional motors were present. No alarms fired. These receivers hashed packets in process. They did not render, issue gameplay commands or use real network connections.

| Publication mode | Bytes before compression | Packets | Median step | p95 step | Worst step | Sampled peak Node heap |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Previous format and global publication | 873,455,640 | 32,100 | 65.8 ms | 120.65 ms | 573.19 ms | 108,564,048 B |
| Regional deltas and scoped publication, initial run | 372,201,660 | 22,500 | 68.75 ms | 159.3 ms | 720.24 ms | 108,159,632 B |
| After isolating scheduled events from publication | 372,201,660 | 22,500 | 47.63 ms | 122.61 ms | 516.41 ms | 109,457,768 B |

Both optimized runs produced the same SHA-256 digest over all transmitted bytes. A separate regression test verifies that a scoped roster update leaves a due doorway crossing for the host to announce to both places.

Bytes fell by 57.4% and packets by 29.9%. Absolute traffic is still high at about 18.6 MB per simulated second across 100 receivers. Cloudflare does not bill outgoing WebSocket messages as requests. These savings affect transport and client work. Step times include hashing, differ between runs and exceeded the 100 ms target at p95. Node heap alone cannot establish total isolate memory or Worker CPU usage.

Two additional local tests sent one staggered, validated movement request every 100 ms across the population, or one request every ten seconds per player. They used the same rainy-night physics, full population and 20 simulated seconds as the receiver test. Both include action replies and changes to visible player lists. Neither includes passkey sessions, WebSocket network costs or rendering.

| Input pattern | Accepted / blocked | Planned tiles | Uncompressed bytes | Packets | Median step | p95 step | Worst step |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Diagonal directions near crowded spawns | 110 / 90 | 1,577 | 388,605,257 | 24,900 | 74.92 ms | 178.44 ms | 743.78 ms |
| Clear paths, previous format and global publication | 200 / 0 | 3,200 | 1,032,010,492 | 40,300 | 75.28 ms | 142.74 ms | 568.41 ms |
| Clear paths, scoped updates | 200 / 0 | 3,200 | 430,284,732 | 26,700 | 76.85 ms | 188.23 ms | 815.12 ms |
| Clear paths, scoped updates repeated | 200 / 0 | 3,200 | 430,284,732 | 26,700 | 81.05 ms | 204.13 ms | 491.36 ms |

The clear-path comparison saved 58.3% of bytes and 33.7% of packets. The comparison uses the same stride inputs for both formats. Both scoped runs had worse p95 step times than the previous format. The second scoped run produced the same payload digest with the regression suite finished. The next performance work should profile CPU time in physics and packet generation independently. Neither the 100 ms server interval nor smooth rendering is assured.

The crowded test chooses diagonal directions without first checking obstacles. The clear-path test finds a different walkable row for each player on each island, then asks each to walk 16 tiles out and back. The staggered start gives ten seconds with all 100 routes active. Planned tiles include the portions of the second paths still in progress at the end. The measured server times also include the test harness, and other processes were running. This is a short simulation of input and fan-out, not a day-long capacity test.

The local Worker browser run used two passkey users at 1280 by 800, uncapped, at 20:30 in rain. Full graphics and population were enabled.

| Phase | FPS, first / second | p95 frame, ms | Longest frame, ms |
| --- | --- | --- | --- |
| Walking | 40.7 / 41.5 | 63.2 / 53.5 | 151.7 / 161.1 |
| Zooming | 45.2 / 41.3 | 41.3 / 44.2 | 177.3 / 508.1 |

Both booked the same bus. Boarding timed out after 125 seconds with about 23 seconds of city progress. There is no valid browser bus FPS or full-trip score for this run. The Worker advanced 143.6 simulated seconds over 372.4 wall seconds through zoom. Resource contention on the test machine makes it difficult to isolate individual causes. Neither a sustained 60 FPS nor a responsive 100-player deployment was demonstrated.

A separate keyboard test received 16-step routes on both clients with two commands each (press and release). Neither player drifted during the check 1.1 seconds after stopping. That run timed out on the subsequent click test. The harness now releases the key on browser time and avoids clicking an already reached destination. This timing change awaits another rendered run.

To separate boarding from rendering, two disposable passkey sessions used local WebSockets with Chromium closed after enrollment. The test waited for the actual walk durations returned by the server (6.768 s and 17.134 s). Both clients boarded the same park-to-fair bus at the same city time, reported identical coordinates after it moved over a tile and decoded 490 deltas each. Each had three accepted requests including resume and zero rejections. Over 54.776 wall seconds the server advanced 54.7 simulated seconds, with a median tick interval of 95 ms, p95 of 116 ms and maximum gap of 4,066 ms. After warmup there were 12 SQL reads, two SQL writes, one KV write and one alarm schedule. The street timer stopped after disconnect. This check ends after motion begins and provides no rendered FPS.

The local passkey and SQLite tests covered the admission pause, logout during a pause, hibernation, cold restore, recovery, expiry and session revocation on ban. One integration attempt timed out on the first socket after hibernation. The retry passed with close-code diagnostics. No timeout or session deadline was relaxed.

## Earlier five-island estimates, D-142 and D-143

These figures predate the admission ledger, regional deltas and held-key routing. Use the current calculator for planning.

Decisions D-001, D-002, D-004, D-020, D-026, D-091, D-123, D-128, D-132, D-133, D-135, D-138, D-139, D-140, D-141, D-142 and D-143. No deployment or paid fallback. The hosted pilot stays closed. Its limit is 12 connections across all places. A daily visitor count alone says little about peak connections, time with at least one player present or the number of actions.

**A hundred people playing continuously together will not fit this pilot.** One new action every four seconds each would produce 2.16 million incoming messages a day. Those actions alone would use 108,000 object request units. A hundred shorter visits can fit under the assumptions below. This is a planning estimate, not a claim about the available quota in a particular account.

### Reproduce locally

```powershell
npm run budget:free
npm run budget:free -- 100 1 12 10 1
npm run bench:islands
```

The calculator arguments in order are daily players, hours each, hours with the object active, peak concurrent connections and actions per player per second. The optional `other` field on `estimate` takes additional daily usage by meter. Include other applications, extra logins, retries, failed joins, account housekeeping, large social workloads and any new features. Run the socket and browser checks separately using the instructions below.

| Scenario | Active hours | Peak | Actions/s each | Object request units | Row reads | Row writes incl. reserve | GB-s | Planning result |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| 2 × 2 h | 2 | 2 | 4 | 2,921 | 236,208 | 1,240 | 921.6 | Below 70% |
| 100 × 1 h | 12 | 10 | 1 | 19,705 | 1,610,400 | 51,440 | 5,529.6 | Below 70% |
| 120 × 1 h | 12 | 12 | 1 | 23,646 | 1,932,480 | 61,440 | 5,529.6 | Below 70%, at connection cap |
| 100 × 1 h | 12 | 10 | 4 | 73,705 | 5,930,400 | 51,440 | 5,529.6 | Read reserve exceeds Free |
| 100 × 1 h | 24 | 10 | 1 | 19,705 | 1,610,400 | 52,880 | 11,059.2 | Above 85% duration guidance |
| 100 × 24 h | 24 | 100 | 4 | 1,736,605 | 141,170,400 | 52,880 | 11,059.2 | Exceeds cap, requests and reads |
| Free daily allowance | | | | 100,000 | 5,000,000 | 100,000 | 13,000 | Shared across the account |

- Assume a single visit and four dynamic HTTP requests including the upgrade per visitor. These are also counted against the separate 100,000 outer Worker requests. Allow ten object alarm calls per visitor and one resume message. Divide inbound WebSocket messages by 20 once. Outgoing data still uses CPU and bandwidth.
- Allow four reads for each incoming message and each 15-second session sweep. This deliberately budgets both the full idle heartbeat rate and the full idle sweep rate even when input replaces them. The server validates every action against SQLite. Add 500 reads and 500 writes per visitor as planning reserves covering registration, forced saves, index changes, cleanup, alarms and ordinary durable actions. These are assumptions, not measured per-user rates or enforced bounds. In the 100-visitor, 12-hour example, **50,000 of the 51,440 writes are reserve**. A workload heavy in durable actions can exceed this allowance.
- One active object costs 0.128 GB per second of active wall time across all five islands, independent of the number of players. Five continuously active objects would use 55,296 GB-s per day. Keep the shared object. A faster tick helps responsiveness but does not reduce duration if it stays awake. Idle periods must be real hibernation or inactivity. Include startup and cooldown in active hours.
- The [technical plan](technical-plan.md) proposes pausing expansion at 70% usage and closing admissions at 85% of any daily allowance. Those are project targets, not Cloudflare limits or a live quota controller. The tool assumes unused allowances unless supplied other usage. Keep testing local without confirmed headroom. Daily limits reset at 00:00 UTC (08:00 in Manila). Exhausting the SQLite daily limits can prevent objects from starting.
- Check [object pricing](https://developers.cloudflare.com/durable-objects/platform/pricing/), [object limits](https://developers.cloudflare.com/durable-objects/platform/limits/) and [Worker limits](https://developers.cloudflare.com/workers/platform/limits/). The outer Worker has a 10 ms Free CPU allowance. The object has its own default 30-second CPU budget, refreshed by inbound events. A timer alone does not grant a fresh invocation budget. Neither local timing nor a V8 heap sample proves the 128 MB isolate limit, startup time or deployed CPU compliance. Stored data has separate limits of 1 GB per free SQLite object and 5 GB per account.

### How the simulation saves work

Traffic, incidents and NPC encounters depend on the order of events. The server keeps those interactions in memory at 100 ms steps while the street simulation is active. It never writes a row per vehicle or resident per tick. It stores one shared recovery checkpoint about every 30 active seconds, plus immediate saves for joins, departures and selected durable changes. A full day produces at most 2,880 scheduled checkpoints plus forced saves. Checkpoints restore the clock, surface and positions. After eviction, traffic is regenerated. An unattended city does not replay hours of interactions.

The browser renders interpolated confirmed poses at the display rate. Heartbeats drop from four to at most one per idle minute, with recent commands standing in for a heartbeat. The host checks idle sessions separately, expires abandoned streams and writes only changed seating assignments. Two members on the same island can reuse a single serialized view of its public traffic each tick. Private journey overlays and player-specific presence remain separate. Shared schedules avoid recomputing the same outer-island pedestrians four times, while player crossings and boarding stay local to their own island.

### Local replays

The five-island fixture uses ten successive groups of ten synthetic members, two per island. Each group receives 20 ticks of the full simulation. It tests the hot path with 100 saved identities over 20 simulated seconds. It does not run for a day, open 100 simultaneous sockets, render ten windows or measure Cloudflare billing. All three runs produced 3,240 messages totaling 86,632,980 bytes with the same SHA-256 digest, 564 residents, 628 local vehicles, 2,026 regional motors and zero durable alarm deadlines. The first run measured 60.17 ms median and 132.97 ms p95 per step including serialization and hashing. The revised run measured 47.76 ms median and 95.26 ms p95 with a 444.09 ms maximum. The final replay after the outer-island map conversion measured 55.94 ms median, 118.13 ms p95 and 480.01 ms maximum. Host load varied. The 100 ms budget was exceeded on more than 5% of steps in that last run.

The two-player 700-tick rainy-night replay also retained the original full message digest. Each compact receiver reconstructed every pose. Its 432 activity deadlines generated zero durable alarm deadlines. The sampled Node heap peak was about 87.4 MB in this run, compared with about 107 MB before the numeric walkability grid. These samples vary with garbage collection.

### Local Worker and two-window retest

Two real passkey accounts joined a temporary SQLite-backed Worker. In the socket-only run, both accounts issued a walk command each second for one minute. The 120 movement commands were accepted, and each receiver got a full snapshot followed by 618 consecutive deltas over the connection. The measured interval had 611 callbacks in 65.66 seconds, 65.7 seconds simulated, 241 SQL reads (previously 261), one SQL write, two KV writes and one alarm schedule. The extra alarm callback was a durable deadline. There were no ticks, requests from clients, alarms or storage operations during the separate two-second idle sample after disconnect. This is a short idle check.

The socket run included local inspector sampling. Median and p95 gaps were 100 and 119 ms, with a 2,718 ms maximum. The first heap probe timed out during warmup. The later V8 sample showed 22.9 MB used and 86.2 MB allocated. These are point measurements, not peak Worker memory or deployed CPU measurements.

A final socket run without the inspector accepted all 120 walks in 60.35 seconds, advanced 60.3 seconds of simulation and recorded 595 callbacks. Median, p95 and maximum gaps were 100, 115 and 544 ms. This interval used 240 SQL reads, zero direct SQL writes, two KV checkpoint writes, one alarm schedule and one alarm invocation. Both streams delivered 600 consecutive deltas after their full snapshots. The street timer again stopped on disconnect. Do not project a single minute of walking onto all game actions or infer a causal effect from the difference in maxima.

The full browser test used two visible 1280 × 800 Chromium contexts on Intel UHD Graphics, the local Worker and a 20:30 rainy-night fixture. No frame cap was set during measurement. The first renderer paused only for the second client's cold start. Both then moved on foot, zoomed and traveled 21.3 tiles aboard the same Liwasan bus. The city kept all 564 residents, 628 local vehicles and regional traffic (190 regional motors at the end).

| Measured interval | Luna FPS | Dara FPS | Luna p95 frame time | Dara p95 frame time |
| --- | ---: | ---: | ---: | ---: |
| Walk | 44.7 | 44.4 | 39.6 ms | 37.0 ms |
| Zoom | 49.0 | 45.6 | 37.7 ms | 43.3 ms |
| Moving bus | 47.9 | 49.7 | 32.1 ms | 29.5 ms |
| Continuous, including waiting | 48.8 | 48.6 | 31.8 ms | 31.2 ms |

The 70.562-second Worker window advanced 70.6 seconds of simulation with median, p95 and maximum callback gaps of 114, 352 and 788 ms. It handled six inbound messages, 24 SQL reads, two SQL writes, two checkpoint writes, one alarm schedule and one alarm invocation after warmup. Setup used eight HTTP calls, two inbound messages, 46 SQL reads, two KV reads and 62 combined writes. The clients received 30,283,680 bytes in the measured window. Their worst frame times were 127.3 and 257.3 ms, with three and five frames over 100 ms.

**Stable 60 FPS and uninterrupted simulation were not achieved.** An earlier run in this session averaged 47.4 and 46.7 FPS, with a 6.122-second server gap and only 156.7 simulated seconds in 261.716 wall seconds. Averages alone hide stalls. Machine load, route timing, warmup and browser scheduling vary. Do not treat the difference in maximum gaps between runs as a guaranteed improvement.

### Where further savings are possible

1. **Measure actual play mix first.** The movement-only socket fixture averaged about two row reads per action. At that rate the 100 × 1 h example at one action per second would spend about 720,000 reads on input validation before idle checks and other costs. The planning model deliberately doubles that rate. Do not remove per-action revocation checks to reach a target. Measure shops, seats, property, reconnects and transport separately before increasing admission.
2. **Budget each additional message.** One extra inbound event per second throughout 100 one-hour visits costs 18,000 object units. A click-to-walk route is already one intention. The next candidate is a server-validated held direction with immediate cancel on key release, focus loss or disconnection. Test short taps, lane crossings and late cancels before changing keyboard controls. A cheaper animation packet does not lower the incoming-message bill.
3. **Keep inactive time truly idle.** Hibernation already works with waiting sockets. Revisit occupied interiors only after proving that ongoing pickups, crossings, incidents and wake deadlines keep their ordering. Reconstruct purely time-based effects from stored timestamps. Do not treat private journeys or emergencies as functions of elapsed time alone.
4. **Separate bandwidth from quota.** A future per-island delta protocol can avoid retransmitting unchanged motor identities and livery. Require a per-socket baseline, full resync after a gap and exact pose comparisons before enabling it. Bandwidth and client parsing may fall while daily duration and request units stay unchanged.
5. **Check the account before opening.** No local script can see other Workers, abusive traffic or live billing. With no paid fallback, plan for interruption when Free limits are exhausted. The build includes no scheduled traffic alarm, remote analytics collector or automatic plan change.

## Earlier two-player evidence, D-141

The remaining measurements and estimates below describe the previous build, including its former 15-second heartbeat. Use the updated calculator above for planning.

Local evidence for D-001, D-002, D-004, D-020, D-026, D-091, D-123, D-138, D-139, D-140 and D-141. Tested 28 December 2026. Admission stays closed. All hosts, registrations, credentials and SQLite data used here were disposable and local.

## Reproduce

Run separately from the repository root with the dependencies installed and a Chromium executable available through `CHROME_PATH` or the project's test browser cache.

```powershell
npm test
npm run test:worker
npm run bench:city
node --import ./scripts/storm-host.mjs scripts/city-cost.mjs verify 700 --compare
npm run bench:sockets -- --heap
npm run bench:worker
```

- The city replay uses two connected members and 700 deterministic 100 ms steps. Comparison mode decodes and checks both streams on every tick. Exclude its extra decoding and assertions from performance comparisons.
- The socket run enrolls two independent users, closes the browser and sends a walk intention per player each second for a minute. It checks stream continuity and the end of simulation after disconnect.
- The graphics run uses separate browser contexts, real local registration and two visible 1280 × 800 Pixi canvases on the same machine. Both clients walk, zoom and request the same bus. Phase statistics require two players, uncapped renderers and rain at night. The test fixture pins the forecast and time of day at 20:30 while the city clock, road physics, residents and service schedules advance. Only the local test bundle contains the weather override and counters.
- Inspect `sim-verify.json`, `worker-sockets.json` and `fps-worker-bundle-after-rain.json` under `dist/checks`. The browser file updates after each phase. Check the exit status and all six samples before treating it as a completed run.

## Preserving the city

The seeded replay had 564 residents, 628 local vehicles and 168 regional motors at the end. Some residents were indoors and some vehicles parked. The SHA-256 of the original 2,264 full messages matched before and after the traffic changes. Both receivers reconstructed every compared frame with exact coordinates, clothing, animation and traffic state. No rendering settings or population limits changed.

| Both receivers over 70 simulated seconds | Result |
| --- | ---: |
| Full application payload | 117,602,382 bytes |
| Compact payload including presence | 48,787,510 bytes |
| Reduction | 58.5% |
| Activity deadlines reached | 432 |
| Persistent deadlines reached in this replay | 0 |

The change saves about 68.8 MB per replay. At this pace, one player would still receive about 2.79 Mbit/s before transport overhead or compression. Private journey packets and other locations can differ. Each socket starts with a full snapshot and gets another after a missed baseline. The server sends shared changes only for the common street view. Other views keep their own privacy filters.

The old scheduler treated activity as persistent work. At the replay rate, continuously scheduling one alarm per such deadline would exceed 530,000 alarms a day. This is a risk estimate. The baseline browser test triggered 71 actual local alarm callbacks in 92.8 seconds while lagging. The Worker now uses the running street clock or one transient timer for animation and paths. Seat holds, building stages, lot release, session expiry and cleanup retain persistent deadlines.

## Local runtime observations

After sign-in the independent socket test ran 61.31 seconds. The two connections issued 120 walk requests in total. The game accepted all 120. An earlier raw-socket test targeted blocked tiles on alternate requests and the server refused them. The final test uses two walkable paths and fails on a refusal. Both clients kept their frame baselines. No pause or visual downgrade was applied to the city.

| Meter | Startup through first frames | Timed socket sample |
| --- | ---: | ---: |
| Requests forwarded to the object, including upgrades | 8 | 0 |
| WebSocket application messages received | 2 | 120 |
| Alarm callbacks | 0 | 1 |
| SQL rows read plus key reads | 50 | 261 |
| SQL rows written | 58 | 1 |
| Key writes | 2 | 2 |
| Alarm schedules | 2 | 1 |
| SQLite database size | 126,976 bytes | 126,976 bytes |

This totals about 16 object request units through the end of the sample, with rounding up on the aggregate 122 messages. The counters include local SQL cursor counts, key method calls and alarm calls. The test-only meter reads bypass the HTTP entry and are excluded. A fresh object can reset the counters on wake. The table excludes disconnect and later cleanup. Two seconds of observation after disconnect showed zero city ticks.

The local Worker sent 986 city updates across both sockets in 493 ticks. Median callback spacing was 116 ms and the 95th percentile was 165 ms. A 579 ms stall remained. The clock repaid earlier delays in small batches, advancing 61.356 simulated seconds during this sample. The longest startup gap was 849 ms. This falls short of steady 100 ms updates. Use Cloudflare's own counters to verify billing if a pilot is approved.

The loopback inspector reported 28.4 MB used on the game Worker V8 heap after sign-in and 37.6 MB after the walk sample. V8 reported 92.3 MB total heap capacity at the latter point. These point samples exclude some isolate memory and cannot prove the peak stayed below the limit. The local SQLite file size is a short-run observation only.

## Two simultaneous game windows

Both Chromium contexts used Intel UHD Graphics through Direct3D 11. Both players boarded the same moving bus in Liwasan. Each run used the same client settings. The table reports mean frames per second for each active phase, in player order. Server counters run through waiting and boarding too. Frames per second during waiting were not included in the three phase means.

| Phase | Original FPS | Updated FPS, run A | Updated FPS, run B | 95th percentile gap A / B, slower player | Worst gap across updated runs |
| --- | ---: | ---: | ---: | ---: | ---: |
| Walk | 37.9 / 38.8 | 41.2 / 42.3 | 33.5 / 35.7 | 51.9 / 74.7 ms | 537 ms |
| Zoom | 37.6 / 37.6 | 51.3 / 52.0 | 37.0 / 35.1 | 34.6 / 70.2 ms | 227.2 ms |
| Bus | 41.3 / 40.6 | 37.2 / 36.7 | 39.0 / 39.3 | 34.5 / 44.6 ms | 748.9 ms |

| Local Worker with both windows running | Original | Updated A | Updated B |
| --- | ---: | ---: | ---: |
| Timed seconds after startup | 92.785 | 94.241 | 165.768 |
| City callbacks | 61 | 232 | 262 |
| Simulated seconds advanced | 73.2 | 58.0 | 65.5 |
| Longest update gap | 10.808 s | 6.156 s | 5.643 s |
| Alarm callbacks / schedules | 71 / 71 | 1 / 1 | 1 / 1 |
| SQL reads / writes | 332 / 4 | 73 / 3 | 103 / 3 |
| Checkpoint key writes | 3 | 3 | 5 |
| Incoming WebSocket messages | 12 | 21 | 28 |
| Total outgoing application bytes | 10,075,627 | 18,455,206 | 20,441,094 |

**Performance remains below target.** The bounded catch-up loop yields after at most two street substeps. Under severe contention players got more frequent updates, but the world advanced more slowly overall. Run A had a median update gap of 260 ms and a 95th percentile of 1,049 ms. Run B had gaps of 368 ms and 1,796 ms respectively. Both bus phases were slower than the baseline. Another intermediate test stalled before boarding. A single machine ran the Worker, both renderers and other desktop processes. Treat these as observed runs with different timing and routes through traffic. Only the deterministic replay isolates the byte savings.

With the 20 to 1 incoming-message ratio and one alarm, each updated browser run used about three object request units after startup. Each updated run required eight initial HTTP calls including upgrades, two or three initial application messages, 47 to 53 reads and 62 writes for registration and startup. Short, stalled runs undercount potential game activity. Use the higher input-rate case below for planning.

## Estimating Workers Free usage

These are estimates for one active SQLite-backed object and two players sharing it. They use [Cloudflare's Durable Objects pricing](https://developers.cloudflare.com/durable-objects/platform/pricing/), [object limits](https://developers.cloudflare.com/durable-objects/platform/limits/) and [Workers limits](https://developers.cloudflare.com/workers/platform/limits/). Allow for all other applications in the account. Recheck those limits before any launch.

| Daily use for this one city | Two hours | Eight hours | 24 hours | Free allowance |
| --- | ---: | ---: | ---: | ---: |
| Active duration in GB-s | 921.6 | 3,686.4 | 11,059.2 | 13,000 |
| Duration share | 7.1% | 28.4% | 85.1% | 100% |
| Object request units, planning case | 3,028 | 11,812 | 35,236 | 100,000 |
| SQLite reads, planning case | 239,080 | 953,320 | 2,857,960 | 5,000,000 |
| SQLite writes, planning case | 1,240 | 1,960 | 3,880 | 100,000 |

- Duration equals active wall seconds times 0.128 GB, including time waiting on an active timer. Simultaneous players share one object's duration. Count active setup and cooldown in the session time. The project's proposed 70% pause and 85% closure thresholds make a continuously active city unsuitable. These thresholds are operational guidance. This code does not enforce an account-wide spending cap.
- The planning case assumes **four actions per second from each player** throughout play plus one application heartbeat each every 15 seconds. Divide incoming messages by 20 and round up. Reserve 100 additional object requests for admissions, alarms, resumes and cleanup. Outgoing frames add no request units. Two new accounts normally use eight dynamic HTTP requests including both upgrades. Reconnects, failures, other visitors and health probes add requests. The outer Worker has its own 100,000 dynamic requests/day. Direct static assets are separate.
- Allow four row reads per action, heartbeat and 15-second per-player session sweep, plus 1,000 setup and cleanup reads. Allow one checkpoint write every 30 active seconds plus 1,000 additional writes for signups, alarm scheduling, forced saves and other changes. These planning reserves are assumptions for movement and transit. Repeated purchases, reconnects, account changes or abuse require separate measurement. SQLite keys, index updates and alarm scheduling matter. Stored data persists across days.
- The local esbuild Worker bundle was 953,215 bytes before compression. The production build contained 362 static files, largest 2,944,779 bytes. The published limits are 64 MiB for the uncompressed Worker and 20,000 assets at up to 25 MiB each. Verify actual release packaging separately.
- The outer Worker has 10 ms CPU per Free invocation. The Durable Object has a separate default 30-second CPU budget per invocation. The 128 MB isolate ceiling includes more than the JS heap. This local experiment cannot verify deployed CPU, memory peaks, network conditions, available account quota or sustained operation. The database also shares the account's 5 GB total. Keep the pilot closed until the remaining checks in [the production guide](production.md) have been approved.
