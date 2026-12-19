# Build report: route-based traffic and bus terminal

Date: 20 December 2026

## Decision IDs

- D-051 keeps traffic client-side and decorative.
- D-066 is superseded for vehicle motion and behavior by D-071.
- D-070 provides the scale reference for the custom bus sprite.
- D-071 defines route following, service stops, traffic states and the local bus terminal.

## Changes

- Replaced modulo lane movement with sampled waypoint routes, gradual speed changes, same-lane following, pedestrian yields and delayed offscreen respawn.
- Added curbside taxi pickup and drop-off stops using the existing action frames.
- Added a higher-speed emergency response behavior for ambulances.
- Added a custom local SVG bus, two bus stops, a terminal access route, marked parking bays and a blocked terminal lot with a walkable sidewalk entrance.
- Kept traffic out of server movement, collision and authority.

## Validation

- `npm test`: passed, 74 tests.
- `npm run build:web`: passed.
- `npm run check:decisions`: passed, 71 entries.
- Vehicle behavior JSON parsed successfully.

## Local preview

No deployment or paid service was used. The existing Vite and WebSocket services occupy ports 5173 and 8080, so the normal combined local command could not start a second copy. I started Vite on `127.0.0.1:5175` with the existing local WebSocket service. Its first browser load exposed an incorrect attempt to load per-frame taxi drop-off files; both pickup and drop-off art are single horizontal strips, so the loader now slices those into frames. The web build and core tests pass after the fix. The browser automation timed out during the final reload, so a live visual check of the fixed render remains outstanding. The preview server is available at `http://127.0.0.1:5175/?member=ana` while that process remains running.
