# Axis Commons Vehicles

## Ambulance
- `ambulance/ambulance-movement.png`: transparent 8 directions x 4 frames, 256 x 160 px cells
- `ambulance/ambulance-movement.json`: Phaser/PixiJS atlas
- `ambulance/actions/ambulance-patient-loading.png`: 8 frames, 320 x 192 px cells
- `ambulance/actions/ambulance-patient-loading-reverse.png`: patient unloading sequence
- `ambulance/actions/ambulance-idle-{north,east,south,west}.png`: 4-frame idle bob

## Taxi
- `taxi/taxi-movement.png`: transparent 16 directions x 3 frames, 224 x 160 px cells
- `taxi/taxi-movement.json`: Phaser/PixiJS atlas
- `taxi/actions/taxi-passenger-pickup.png`: 8 frames, 320 x 192 px cells
- `taxi/actions/taxi-passenger-pickup-reverse.png`: passenger drop-off sequence
- `taxi/actions/taxi-idle-{north,east,south,west}.png`: 4-frame idle bob

## Bus
- `bus/commons-bus.svg`: original local vector bus art, sized for the town's measured street scale.
- The bus follows the north avenue, stops at two passenger points, pulls into a marked terminal bay, waits, then returns to its route.

Individual frames, GIF previews, and `vehicle-behavior.json` state/event timings are included.

## In-game use
- Traffic follows smooth sampled routes with lane-specific direction and orientation. Vehicles accelerate and brake gradually, follow cars in their lane, and leave the map before respawning after a delay.
- Taxis pull to the curb and play the passenger pickup or drop-off sequence. Ambulances travel at emergency pace and yield when a pedestrian is close to a marked crossing. Buses serve two stops and park in the north-side terminal.
- Traffic remains decorative and client-side. It does not change authoritative player movement or collision. Reduced-motion mode freezes each vehicle where it is.
- `docs/city-visual-spec.md` records the road layout, vehicle states and terminal.
