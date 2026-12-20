# Axis Commons · Liwasan Park

[Local controls](help-local.md) · [Playtest](playtest.md) · [Asset prompts](../web/public/assets/city/README.md)

Local implementation for owner review. Decisions D-051, D-068, D-082 through D-085.

## Ground and depth

The shared town layout spans 72 × 72 tiles. Each tile represents 2 m along a world axis. A 128 × 64 diamond has its center at ((x − y + height) × 64, (x + y + 1) × 32). The browser maps pointer coordinates through the actual scene transform, including canvas scaling. The camera follows the interpolated actor from the first frame. The sea, promenade and road bridges continue beyond the playable shore.

The supplied isometric pack covers the ground. The renderer culls groups of 6 × 6 tiles outside the view and reuses depth-sorted sprites. Shops occupy 3 × 3 blocked footprints. The center fountain uses a 3 × 3 base and animated spray and ripples. The player is 67 projected pixels tall before zoom. NPCs are about 61 pixels tall. Buildings and tall props fade when they obscure the local player.

The seven transparent PNG sheets in `web/public/assets/city/` contain storefronts, park objects, people, work poses, player walk cycles, café furniture and vehicles. The loader separates connected alpha regions, pads the frames and anchors feet and tires consistently. Construction and finished houses still use the original modular lot renderer.

## Travel

A normal tile takes 625 ms and a diagonal 884 ms. This is a brisk game pace of 3.2 m/s. Directional input is screen-relative. The browser buffers brief taps, allows chords and can slide along one legal side of a blocked diagonal. The server owns the path, checks its revision, rejects blocked destinations and keeps the active step and clock on a redirect. The shared alarm finishes doorway walks and advances active staff jobs and construction. Town and café snapshots include connected people in that place.

Street centerlines run along rows 9, 18, 27, 45, 55 and 64. Crossings start at column 4 and repeat every eight tiles. Each direction has its own lane 0.75 tiles from the divider, with five vehicles per direction per street. A monotone longitudinal coordinate controls the approach, turn into a bay, dwell and departure. The local simulation limits each integration step to 1/60 s and discards long background-tab gaps. Vehicles brake for a leader, a pedestrian near a crossing or a service stop. They recycle beyond the visible bridges.

## Street services and market

| Vehicle | Activity |
| --- | --- |
| Taxi | Pulls over while the driver opens the door and a passenger walks to the car |
| Ambulance | Waits as a medic approaches a patient, kneels and escorts the stretcher back |
| Bus | Exchanges riders and uses the station bay on the westbound station route |
| Police | Pauses on patrol while the officer steps out to signal |

Vehicle textures contain the body only. Each role owns its walking, waiting and work poses in the actor renderer. Service tracks run in the browser and share a vehicle's stop clock. They have no authority over player collisions. Staff outside the vehicles use server jobs. These are short repeating routines, with no simulated medical outcomes, fares or bus rides.

Four stalls offer skewers, calamansi juice, mango and flowers. One item costs one of four free visit tickets. The server verifies adjacency after arrival, deduplicates retries and returns bag contents only to the purchaser. Tickets and items are local, non-tradable and reset on a fresh join. The menu displays the balance and contents. Kape remains the playable indoor venue.

## Checks

Run `npm test`, `npm run build:web`, `npm run check:decisions` and `npm run playtest:local`. Use `npm run check:browser` to launch an isolated test world and client. Override `CHROME_PATH` for a different Chromium executable. Screenshots land under `dist/checks`.
