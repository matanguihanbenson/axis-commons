# Axis Commons tiles, importable

One atlas for every ground, city and roadside tile delivered on 19 Dec 2026.

- `axis-commons-tiles-128.png` — 28 tiles, 128x128 each, 7 columns x 4 rows
- `axis-commons-tiles.json` — Phaser/PixiJS atlas (frames keyed by tile name)
- `axis-commons-tiles-128.tsx` — Tiled tileset (tile ids match manifest indices)
- `manifest.json` — index, name, category, overlay flag, atlas position
- `axis-commons-tiles.ts` — typed name-to-index map with loader notes
- `street-test-preview.png` — assembled street proving sidewalk, curb, crosswalk and lane tiles line up

Grass-verge and village grass-to-cobblestone edges now exist for all four sides
(east/south/west are exact pixel rotations of the north tile, no quality change),
so no manual rotation is needed in the game.

Lane markings are transparent overlays: place them on a layer above asphalt.
Everything else is opaque ground. Scale the ground layer to the world grid;
128 px matches the current character frames.

## Axis Commons integration

The browser loads `axis-commons-tiles.json` as a PixiJS spritesheet and renders
its 128x128 source frames on the existing 48x48 world grid. Grass, plaza paving,
concrete paths, asphalt and crosswalks now use this pack. The horizontal lane
marking is drawn above its asphalt base. Buildings, props and vehicles remain
on the existing city atlas because this pack contains no replacements for them.
