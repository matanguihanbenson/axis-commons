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

Individual frames, GIF previews, and `vehicle-behavior.json` state/event timings are included.

## In-game use
- The town-square traffic uses the taxi and ambulance movement atlases, selecting east- and west-facing frames for the two road lanes.
- Vehicle frames keep their documented `(0.5, 0.9)` pivot and are scaled to the 48px road tile height.
- Traffic is decorative only. Passenger pickup, drop-off, idle, and emergency behaviors are not simulated.
