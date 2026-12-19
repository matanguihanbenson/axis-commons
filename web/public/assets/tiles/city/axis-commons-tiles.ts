// Axis Commons ground/city/roadside tiles. One 128px atlas, 28 tiles, 7 columns.
// Phaser: this.load.spritesheet("axis-tiles", "axis-commons-tiles-128.png", { frameWidth: 128, frameHeight: 128 });
// PixiJS: load axis-commons-tiles.json as a spritesheet; textures are keyed by tile name.
// Tiled: open axis-commons-tiles-128.tsx (tile ids match the indices below).
// Overlay tiles (lane markings) are transparent: draw them above asphalt, not instead of it.
export const AXIS_TILE_SIZE = 128;
export const AXIS_TILE_COLUMNS = 7;
export const AxisTile = {
  "grass": 0,
  "road-cobblestone": 1,
  "city-asphalt-road": 2,
  "city-concrete-sidewalk": 3,
  "city-plaza-paving": 4,
  "city-brick-pavers": 5,
  "roadside-sidewalk-north": 6,
  "roadside-sidewalk-east": 7,
  "roadside-sidewalk-south": 8,
  "roadside-sidewalk-west": 9,
  "roadside-corner-north-west": 10,
  "roadside-corner-north-east": 11,
  "roadside-corner-south-west": 12,
  "roadside-corner-south-east": 13,
  "roadside-grass-verge-north": 14,
  "roadside-grass-verge-east": 15,
  "roadside-grass-verge-south": 16,
  "roadside-grass-verge-west": 17,
  "roadside-village-grass-cobblestone-north": 18,
  "roadside-village-grass-cobblestone-east": 19,
  "roadside-village-grass-cobblestone-south": 20,
  "roadside-village-grass-cobblestone-west": 21,
  "road-crosswalk-horizontal": 22,
  "road-crosswalk-vertical": 23,
  "road-lane-dash-horizontal": 24,
  "road-lane-dash-vertical": 25,
  "road-lane-solid-horizontal": 26,
  "road-lane-solid-vertical": 27,
} as const;
export type AxisTileName = keyof typeof AxisTile;
