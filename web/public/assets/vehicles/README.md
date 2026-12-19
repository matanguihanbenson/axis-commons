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
- The isometric town selects south-east and north-west frames for opposing road lanes and keeps each atlas's documented `(0.5, 0.9)` pivot.
- Rendering scales match the town's measured road and vehicle proportions. Speed varies by vehicle, acceleration and braking are gradual, and frame changes follow distance traveled.
- Cars yield when a player stands on a marked crossing. Traffic stays client-side and decorative, with no effect on authoritative movement or collision. Passenger pickup, drop-off, idle and emergency-response behaviors are not simulated.
- `docs/city-visual-spec.md` records the road layout and traffic behavior.
