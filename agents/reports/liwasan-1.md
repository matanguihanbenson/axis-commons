# Liwasan local build · 20 December 2026

This work relies on D-051, D-068, D-069, D-076 and the updates in D-082 through D-086. The changes are proposed for owner review. No deployment or new service fees.

## Try the town

Run `npm run dev`. In separate windows open the printed address with `?member=ana` and `?member=ben`. Both start in the park on distinct tiles. Use Walk to for a food stall, Kape, the terminal or the waterfront. In the café stand next to a seat, use Menu to sit and order, then try Cheers together. Exit café routes back to the park.

## What changed

- Replaced animated vehicle body swaps with front and rear views, bounded movement and separate service characters. A medic can walk, treat a patient and return with the stretcher. The taxi, bus and police have their own service routines.
- Added original street, character and café art. The [asset record](../../web/public/assets/city/README.md) lists the seven sheets and generation prompts. The supplied ground tiles are still used.
- Expanded the world to 72 × 72 tiles, centered on a fountain plaza with monuments, planted paths, four market counters and two-way avenues. Added a waterfront and terminal bay.
- Matched pointer picking to the visible scene. Keyboard taps and route changes preserve the step in progress. Shared staff jobs, door arrivals and building stages use the server alarm.
- Limited presence to connected members. Made the browser playtest use its own local world so another play session cannot claim the test player's tile.

## Evidence

- 79 tests pass, including lane separation and recycling, every service type, redirects, market arrival and privacy, job tiles, doorstep return and reachability.
- All seven scripted multiplayer checks pass with two local players and an observer. The scenarios include seat contention, private chat, reconnect and a complete house build.
- The isolated Chromium check covers 1280 × 800 and 360 × 720. It sends pointer and keyboard input, checks server acknowledgments, buys a skewer and exercises the café doors. Screenshots are local in `dist/checks`.
- The TypeScript build, web build and decisions check pass.

## Limits

Traffic and its temporary service actors run in each browser. Players can see different vehicles. Permanent workers follow shared short loops. The market bag lasts one visit. Kape is the only indoor venue. The town is finite, with a decorative sea beyond its shore. These are local functional checks. Frame rate on physical phones and owner acceptance of the artwork remain open.
