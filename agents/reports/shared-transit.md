# Shared town and passenger transport · 20 December 2026

This local build relies on D-051, D-068, D-082 through D-090 and the changes in D-091, D-092 and D-093. New decisions await owner review. The pilot uses the existing free toolchain and in-memory WebSocket server. No hosting or deployment changes.

## Try it together

Open the local preview with `?member=ana` and `?member=ben` in separate windows. For this session the new preview uses port 5177 and the new town uses port 8087. A fresh run of `npm run dev` prints its own local address.

- Choose **Ride → Bus → Liwasan Park → West Station** in both windows. Select the route before the bus arrives. The waiting list and vehicle are shared.
- Choose **Ride → Train → Liwasan Central → South Quay**. Watch the platform west of the market, boarding, three connected cars and arrival. Select a station sign or press E by a lift to see departures.
- Try a taxi from the park. One cab serves one request. Choose **Calls** to follow a journey or report a street incident. Reporting changes the same request for the other player.

## What changed

The host updates 68 residents and 80 road vehicles while the town is occupied. The two clients interpolate the same poses, trips, greetings and incidents. A resident keeps their identity through shopping, a journey, or an encounter. Injuries require contact with a moving cyclist and theft requires contact with a shopper carrying a purchase. Civilian trips can happen without any incidents.

The raised line follows column 17. Its land supports and three entrances use the v6 map. The shuttle uses continuous motion and doors at stops. A person can cancel before boarding. A temporary disconnect releases a waiting booking and preserves an active ride.

## Verification

- 91 tests cover server rules, map geometry, walks, active journeys, cancellation, reconnect, demand, encounters, dispatch, traffic and interpolation.
- Ten local multiplayer checks include comparing the same server frame in both sockets, a shared bus ride and town visibility after entering Kape.
- Chromium at 1280 × 800 and 360 × 720 verified click, keyboard tap, walking and market purchase. Desktop also covered a call panel, fountain, café, train boarding and arrival. See `dist/checks/rail-station.png`, `rail-ride.png` and `rail-arrival.png` after the browser check.
- A separate 15-minute simulation with seed 2026 generated 126 taxi requests across 57 pickup and destination combinations, 13 bus requests, 11 thefts and 13 bicycle collisions. All road destinations were walkable. Some trips remained active when the run ended. These counts describe one run.
- Production web build and sequential decision log checks passed.

## Limits

This prototype sends whole town frames. One measured frame was about 14.7 kB. Measure bandwidth and load before growing beyond the local pilot. The simulation pauses while the town is empty and resets on server restart. Player road trips use named routes on one avenue. Traffic and vehicle availability can mean waits over a minute. Additional emergency types, private driving and a wider rail network remain outside this build. Lighting and discovery effects stay local. Viewport checks do not measure performance on physical phones.
