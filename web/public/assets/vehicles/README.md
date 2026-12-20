# Axis Commons Vehicles

These earlier asset experiments remain available for reference. The live renderer uses [the new city sheets](../city/README.md).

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

Individual frames, GIF previews, and `vehicle-behavior.json` state/event timings are included.

## Current behavior

See [the city design](../../../../docs/city-visual-spec.md) for lane motion, off-road parking and independent service actors.
