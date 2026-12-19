# Axis Commons · Isometric town prototype

[Product draft](../README.md) · [Technical plan](technical-plan.md) · Draft implementation, owner review pending

This document records how the local town renderer applies the user-provided product draft's isometric sections and the supplied `axis-commons-iso-tiles` pack. It keeps the original December product draft intact. The reference illustration is a style target, not a bundled game asset.

## 1. World geometry and scale

- Ground uses a 2:1 isometric projection. One logical tile is a 128 × 64 px diamond and represents 2 m on each world axis.
- A tile's top point projects as `screenX = (x - y) × 64 + (mapHeight - 1) × 64`, `screenY = (x + y) × 32`. World positions use the diamond center.
- Buildings use measured 2 m footprints. The current modular shop facades use 48 px per storey. Character and vehicle artwork is scaled separately from its atlas cell dimensions.
- The town is 16 × 18 tiles. A vertical render margin keeps rooflines visible without changing logical walk coordinates.
- Isometric projection, tile mapping, traffic, buildings and decorations live in `web/src/isometric/`. The authoritative town walkability and spawn remain in `src/world/`.

## 2. Town plan and walking

Two 6 m street bands run through the 2 m grid at rows 3–5 and 12–14. Each has two opposing 3 m lanes with their centers 1.5 m from the center divider. Crossings are at columns 2, 8 and 13. The middle row carries the supplied yellow dashed center marking. Street tiles block walking outside the marked crossings.

The cafe is an accessible building at the Plaza edge. Its marked doorway is the only town exit into the cafe map. The town spawn opens onto the Plaza. The four house lots remain at the map corners, outside the vehicle lanes.

Server movement runs at 1.4 m/s. A 2 m cardinal step takes about 1.43 seconds; a 2.83 m diagonal step takes about 2.02 seconds. The server sends the accepted per-step times, and the browser interpolates along those waypoints. A player's first step can begin immediately after joining. Reduced-motion mode renders the accepted destination without interpolation.

## 3. Traffic

Four client-rendered vehicles use the two directional lanes in each street band. Taxi and ambulance sizes follow their vehicle measurements; desired speeds vary from 5.8 to 9.3 m/s with gradual acceleration and braking. Sprites face along the isometric road direction and advance their atlas frames by distance traveled rather than on one shared timer.

Vehicles yield at a marked crossing when a pedestrian is on it and the nearest car is within 12 m. They remain decorative: traffic is not collision authority and does not update player positions. Reduced-motion mode freezes vehicles on their lanes.

## 4. Supplied tile pack

The tile pack is imported into `web/public/assets/tiles/isometric/`:

| Folder | Contents |
| --- | --- |
| `atlas/` | 128 × 64 source atlas and its manifest |
| `ground/` | Grass, plaza, cobblestone and brick paving |
| `roads/` | Asphalt and the two directional lane-mark tiles |
| `sidewalks/` | Sidewalk and four curb orientations |
| `high-resolution/` | 256 × 128 source variants retained for later review |
| `preview/` | Supplied street preview |

`web/src/isometric/tiles.ts` maps the runtime texture names to these bundled files. The renderer uses the 128 × 64 tiles so their geometry matches the projection. The kit supplies ground and road artwork, not character, vehicle or building artwork. Shops are drawn from reusable PixiJS geometry and the existing character and vehicle atlases remain in their own asset folders.

## 5. Review status

This is the first local playable interpretation of the draft. The product owner still needs to review the final art direction, object proportions and street layout. Test the build at two-player scale, on touch and keyboard, and with reduced motion before calling the renderer complete. No deployment, domain change, paid service or external asset service is part of this local work.
