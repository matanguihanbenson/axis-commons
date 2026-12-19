import type { IsoBuildingSpec } from "./buildings.js";
import type { RoadBand } from "./traffic.js";
import { TOWN_SQUARE_BUILDING_FOOTPRINTS, TOWN_SQUARE_ROADS } from "../../../src/world/townSquareLayout.js";

const buildingStyles: Record<string, Omit<IsoBuildingSpec, "id" | "x" | "y" | "width" | "depth">> = {
  "leaf-and-page": { label: "BOOKS", floors: 3, front: 0xe7d4af, side: 0xd8c8a8, roof: 0x344546, trim: 0x57858a, sign: 0x57858a },
  "bright-care": { label: "CLINIC", floors: 2, front: 0xe7d4af, side: 0xd8c8a8, roof: 0x4d6160, trim: 0x477e80, sign: 0x3d8b78 },
  "corner-mart": { label: "MART", floors: 3, front: 0xb9654f, side: 0x9a4f42, roof: 0x6a5748, trim: 0x397b75, sign: 0x397b75 },
  "sweet-corner": { label: "DESSERT", floors: 2, front: 0xd8b2ad, side: 0xb68483, roof: 0x665662, trim: 0xf0c878, sign: 0x975b86 },
  "little-arcade": { label: "ARCADE", floors: 2, front: 0x8c72a4, side: 0x6b5687, roof: 0x51435e, trim: 0xf1bc6f, sign: 0x684d86 },
  "petal-lane": { label: "FLOWERS", floors: 2, front: 0xbdd0b4, side: 0x8ea88d, roof: 0x47624d, trim: 0xe1bd6e, sign: 0x527a56 },
  "post-office": { label: "POST", floors: 2, front: 0xd7c5a2, side: 0xb6a17d, roof: 0x58645e, trim: 0xb45146, sign: 0x9c4d45 },
  "warm-loaves": { label: "BAKERY", floors: 2, front: 0xd6c39a, side: 0xb7a47e, roof: 0x537c65, trim: 0xd3a64a, sign: 0xa45c3e },
  "story-house": { label: "LIBRARY", floors: 2, front: 0xd2c6a8, side: 0xb4a484, roof: 0x5b564c, trim: 0x567590, sign: 0x4e6783 },
  "makers-studio": { label: "STUDIO", floors: 2, front: 0xd7b494, side: 0xb79472, roof: 0x62554b, trim: 0x527f7a, sign: 0x527f7a },
  "fresh-market": { label: "GROCER", floors: 2, front: 0xc7d1ad, side: 0x9cac84, roof: 0x4d6850, trim: 0xedae51, sign: 0x58834d },
  "green-steps": { label: "GARDEN", floors: 2, front: 0xc5d3b5, side: 0x94aa85, roof: 0x506d50, trim: 0xdaa852, sign: 0x4f8150 },
  "tambayan-cafe": { label: "KAPE", floors: 2, front: 0xb98b67, side: 0x936c52, roof: 0x5e5e48, trim: 0x4e836c, sign: 0x446d5a }
};

export const CITY_BUILDINGS: readonly IsoBuildingSpec[] = TOWN_SQUARE_BUILDING_FOOTPRINTS.map((footprint) => ({
  ...footprint,
  ...buildingStyles[footprint.id]
}));

export const TRAFFIC_ROADS: readonly RoadBand[] = TOWN_SQUARE_ROADS.map((road) => {
  const centerY = (road.startY + road.endY) / 2;
  return {
    ...road,
    centerY,
    firstLaneY: centerY - 0.75,
    lastLaneY: centerY + 0.75
  };
});
