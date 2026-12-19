# Axis Commons Female Base Walk Cycle

Importable transparent spritesheet extracted from the supplied reference image.

- Sheet: `axis-commons-female-base-walk.png`
- Atlas: `axis-commons-female-base-walk.json` (Phaser / TexturePacker hash format)
- Frame size: 128 x 128 px
- Grid: 6 columns x 8 rows
- Rows: south, south-west, west, north-west, north, north-east, east, south-east
- Columns: walk frames 0-5
- Anchor / pivot: x 0.5, y 0.92 (feet baseline)
- Suggested playback: 7-8 fps, loop

Individual transparent frames are in `frames/`. Direction GIF previews are in `previews/`.

Phaser: load with `this.load.atlas("female-base", "axis-commons-female-base-walk.png", "axis-commons-female-base-walk.json")`, then create animations from frames named `female-base-south-0` through `female-base-south-5`, and similarly for each direction.

PixiJS: load the JSON atlas; frame names follow the same pattern.

Godot / Unity: slice the PNG as a 6 x 8 grid with 128 x 128 px cells.

The current Axis Commons game uses this base walk cycle for every player. Character selection and customization are deferred.

Note: the cosmetics shown on the right side of the source image are catalogue references, not aligned animation layers, so they are not included as equipable sprites in this pack.
