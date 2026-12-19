# Axis Commons · Isometric town prototype

[Product draft](../README.md) · [Technical plan](technical-plan.md) · Draft implementation, owner review pending

This document records how the local town renderer applies the user-provided product draft's isometric sections and the supplied `axis-commons-iso-tiles` pack. It keeps the original December product draft intact. The reference illustration is a style target, not a bundled game asset.

## 1. World geometry and scale

- Ground uses a 2:1 isometric projection. One logical tile is a 128 × 64 px diamond and represents 2 m on each world axis.
- A tile's top point projects as `screenX = (x - y) × 64 + (mapHeight - 1) × 64`, `screenY = (x + y) × 32`. World positions use the diamond center.
- Buildings use measured 2 m footprints and 2.5 m storeys. The 56 px isometric avatar height represents about 1.75 m on the tile projection; doors use the same human-scale height. Character and vehicle artwork is scaled separately from its atlas cell dimensions.
- The town is 48 × 48 tiles with four districts, four avenues, four commons and thirteen storefronts. The camera keeps a steady, viewport-sized zoom and follows the avatar, so it does not fit the entire city on screen. A vertical render margin keeps rooflines visible without changing logical walk coordinates.
- Isometric projection, tile mapping, traffic, buildings and decorations live in `web/src/isometric/`. The authoritative town walkability and spawn remain in `src/world/`.

## 2. Town plan and walking

Four 6 m street bands run across rows 8–10, 19–21, 30–32 and 41–43. Each has two opposing lanes. Their centers are at 1.5 m on each side of the yellow divider, which leaves a clear gap between the car bodies and the marking. Crossings at columns 4, 12, 20, 28, 36 and 44 connect the sidewalks. Street tiles block walking outside those marked crossings.

The cafe is at the central Plaza. Its marked doorway is the only town exit into the cafe map. The town spawn opens onto the Plaza. Four buildable home lots sit at the town's outer corners. Paths and open grass connect the storefront blocks, parks and avenues.

Server movement runs at 0.9 m/s. A 2 m cardinal step takes about 2.22 seconds; a 2.83 m diagonal step takes about 3.14 seconds. The server sends accepted per-step times, and the browser animates each stride at that pace. Arrow keys and WASD map to screen directions in the isometric town. Holding a key walks one accepted step at a time; releasing finishes the current tile. Space and Stop halt movement. The touch joystick uses the same step timing instead of sending rapid rejected requests. The browser focuses keyboard movement on the world canvas, leaving text fields and buttons available for ordinary keyboard navigation. Reduced-motion mode renders the accepted destination without interpolation.

## 3. Traffic

Traffic uses smooth sampled routes with waypoint stops, a current speed and explicit states. Cars cruise at individual speeds, brake based on stopping distance, follow a same-lane vehicle, and yield for a pedestrian on a nearby crossing. They drive beyond the map edge and wait before reentering, so they never wrap visibly from one side of the town to the other. Ambulances have higher response speeds and retain more crossing priority, while still slowing for a close pedestrian.

Taxis pull to a curbside stop and play the supplied passenger pickup or drop-off frames before merging back into their lane. A bus serves passenger stops, leaves the north avenue through a smooth access spur, parks for ten seconds in a marked bay at the Bus Terminal, and rejoins the avenue. The terminal is placed in its own blocked lot between the north and market avenues, with a sidewalk approach at its north edge.

Vehicles remain decorative and client-side: traffic does not change player positions, collision or server authority. Sprite frames follow distance traveled, route turns derive their orientation from the route tangent, and reduced-motion mode freezes the fleet in place. Static ground tiles are cached instead of rebuilt after each player action.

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
