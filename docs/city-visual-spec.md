# Axis Commons · Liwasan Park

[Local controls](help-local.md) · [Playtest](playtest.md) · [Asset prompts](../web/public/assets/city/README.md)

Local implementation for owner review. Decisions D-051, D-068, D-082 through D-089.

## Ground and depth

The shared town layout spans 72 × 72 tiles. Each tile represents 2 m along a world axis. A 128 × 64 diamond has its center at ((x − y + height) × 64, (x + y + 1) × 32). The browser maps pointer coordinates through the actual scene transform, including canvas scaling. The camera follows the interpolated actor from the first frame. The sea, promenade and road bridges continue beyond the playable shore.

The supplied isometric pack covers the ground. The renderer culls groups of 6 × 6 tiles outside the view and reuses depth-sorted sprites. Shops occupy 3 × 3 blocked footprints. The center fountain uses a 3 × 3 base and animated spray and ripples. Players and NPCs use the same 40-pixel art grid and 1.94 world scale. Buildings and tall props fade when they obscure the local player.

Six transparent sheets in `web/public/assets/city/` supply shops, landmarks, attractions, gardens, café furniture and vehicles. Alpha masks for the visible pixels also handle pointer picking. The loader resolves each frame onto a fixed color grid and uses nearest-neighbor textures. The male and female base sheets in `assets/characters` each have eight headings and six walking frames. An identity selects the body, skin tone, hair, clothing and accessories. Work uniforms override the clothing choices. Construction and finished houses use the modular lot renderer.

The west side has a covered rail platform and two rows of market carts. The museum and offices face the plaza from the east. The fair occupies the far side of Station Row. A walkable bridge leads to Blossom Island. Two cross streets use marked pedestrian routes. Both axes carry traffic. Junctions alternate phases and check whether the last vehicle has cleared before admitting cross traffic.

## Travel

A normal tile takes 625 ms and a diagonal 884 ms. This is a brisk game pace of 3.2 m/s. Directional input is screen-relative. The browser buffers brief taps, allows chords and can slide along one legal side of a blocked diagonal. The server owns the path, checks its revision, rejects blocked destinations and keeps the active step and clock on a redirect. The shared alarm finishes doorway walks and advances active staff jobs and construction. Town and café snapshots include connected people in that place.

Avenue centerlines run along rows 9, 18, 27, 45, 55 and 64. Cross streets occupy columns 22 and 50. Avenue crossings start at column 4 and repeat every eight tiles. Each direction has its own lane 0.75 tiles from the divider, with five vehicles per direction per street. A monotone longitudinal coordinate controls the approach, turn into a bay, dwell and departure. The local simulation limits each integration step to 1/60 s and discards long background-tab gaps. Vehicles brake for a leader, a pedestrian near a crossing or a service stop. They recycle beyond the visible bridges.

## Street services and market

| Vehicle | Activity |
| --- | --- |
| Taxi | A shopper hails a cab, boards and gets out at a second stop |
| Ambulance | A cyclist and walker collide. A medic provides first aid and escorts the patient to a clinic |
| Bus | A commuter walks to a stop, boards and gets off farther along the line. The station service parks in its bay |
| Police | A bag is taken. The victim reports the theft and an officer takes a statement |

Vehicle textures contain the body only. Each role owns its walking, waiting and work poses in the actor renderer. An encounter starts with residents on foot. A player can report it or let the witness do so. A call waits until a compatible vehicle on that avenue can brake before the stop. Calls, crowds, lighting, minigames and discovery progress run in the browser. Players can observe different encounters. Staff outside the vehicles use server jobs. There are eight repeating scenarios. Vehicle movement does not change player positions.

Twelve stalls sell snacks, fruit, drinks and flowers. One item costs one of four free visit tickets. The server verifies adjacency after arrival, deduplicates retries and returns bag contents only to the purchaser. Tickets and items are local, non-tradable and reset on a fresh join. The menu displays the balance and contents. Kape remains the playable indoor venue.

## Checks

Run `npm test`, `npm run build:web`, `npm run check:decisions` and `npm run playtest:local`. Use `npm run check:browser` to launch an isolated test world and client. Override `CHROME_PATH` for a different Chromium executable. Screenshots land under `dist/checks`.
