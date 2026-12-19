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

No deployment or paid service was used. A second local launch could not start because Vite port 5173 and WebSocket port 8080 were already occupied. The existing 5173 tab showed a blank canvas; the cached 5174 tab became unreachable when refreshed. The code and automated checks pass, but the updated vehicle and terminal rendering still needs a live browser review after the existing local processes are restarted or released.
