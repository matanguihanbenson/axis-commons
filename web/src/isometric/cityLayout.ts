import type { IsoBuildingSpec } from "./buildings.js";
import type { RoadBand } from "./traffic.js";
import { TOWN_SQUARE_ROADS } from "../../../src/world/townSquareLayout.js";

const palette = {
  cream: 0xe7d4af,
  clay: 0xb9654f,
  blue: 0x57858a,
  teal: 0x397b75,
  gold: 0xd3a64a,
  pale: 0xd8c8a8,
  dark: 0x344546,
  leaf: 0x5a8253
};

export const CITY_BUILDINGS: readonly IsoBuildingSpec[] = [
  { id: "leaf-and-page", label: "BOOKS", x: 4, y: 0, width: 4, depth: 2, floors: 3, front: palette.cream, side: palette.pale, roof: palette.dark, trim: palette.blue, sign: palette.blue },
  { id: "corner-mart", label: "MART", x: 8, y: 0, width: 4, depth: 2, floors: 3, front: palette.clay, side: 0x9a4f42, roof: 0x6a5748, trim: palette.teal, sign: palette.teal },
  { id: "green-steps-bakery", label: "BAKERY", x: 4, y: 16, width: 4, depth: 2, floors: 2, front: 0xd6c39a, side: 0xb7a47e, roof: 0x537c65, trim: palette.gold, sign: 0xa45c3e },
  { id: "little-arcade", label: "ARCADE", x: 8, y: 16, width: 4, depth: 2, floors: 3, front: 0x8c72a4, side: 0x6b5687, roof: 0x51435e, trim: 0xf1bc6f, sign: 0x684d86 },
  { id: "tambayan-cafe", label: "KAPE", x: 12, y: 8, width: 4, depth: 3, floors: 2, front: 0xb98b67, side: 0x936c52, roof: 0x5e5e48, trim: 0x4e836c, sign: 0x446d5a }
];

export const TRAFFIC_ROADS: readonly RoadBand[] = TOWN_SQUARE_ROADS.map((road) => ({
  ...road,
  firstLaneY: road.startY + 0.75,
  centerY: (road.startY + road.endY) / 2,
  lastLaneY: road.endY - 0.75
}));
