# Two-player Worker capacity check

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
