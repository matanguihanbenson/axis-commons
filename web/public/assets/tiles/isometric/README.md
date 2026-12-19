# Isometric town tiles

Imported from the user-provided `axis-commons-iso-tiles/iso-tiles` folder for the local Axis Commons town renderer.

- `atlas/` preserves the source 128 × 64 atlas and manifest.
- `ground/`, `roads/` and `sidewalks/` hold the runtime 128 × 64 individual tiles.
- `high-resolution/` keeps the 256 × 128 variants for a later display-quality check.
- `preview/` keeps the source street preview.
- `web/src/isometric/tiles.ts` contains the runtime name-to-file mapping.
- `docs/city-visual-spec.md` records the map geometry and how the pack is used.

The renderer uses the individual textures so each tile can be positioned and depth-sorted by the 2:1 isometric projection. It uses nearest-neighbor scaling at display time. Buildings, people and vehicles are separate assets or geometry, not part of this tile pack.
