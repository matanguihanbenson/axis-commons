# Axis Commons · Liwasan Park

[Local controls](help-local.md) · [Playtest](playtest.md) · [Asset prompts](../web/public/assets/city/README.md)

Local implementation for owner review. Decisions D-051, D-068, D-082 through D-097.

## Ground and depth

The shared town layout spans 288 × 288 tiles in sixteen districts. Each tile represents 2 m along a world axis. A 128 × 64 diamond has its center at ((x − y + height) × 64, (x + y + 1) × 32). The browser maps pointer coordinates through the actual scene transform, including canvas scaling. The camera follows the interpolated actor from the first frame. The promenade follows the shore. Every avenue and boulevard ends in a covered depot on land.

The supplied isometric pack covers the ground. The renderer inverse-projects the camera bounds, builds nearby 8 × 8 blocks with tiles, paint and depth-sorted sprites, and keeps an extra margin ready for travel. It releases distant blocks. Shared textures, the tile index and the collision grid stay in memory. Shops occupy 3 × 3 blocked footprints. The center fountain uses a 3 × 3 base and animated spray and ripples. Players and NPCs use the same 40-pixel art grid and 1.94 world scale. Buildings and tall props fade when they obscure the local player.

Six transparent sheets in `web/public/assets/city/` supply shops, landmarks, attractions, gardens, café furniture and vehicles. Alpha masks for the visible pixels also handle pointer picking. The loader resolves each frame onto a fixed color grid and uses nearest-neighbor textures. The male and female base sheets in `assets/characters` each have eight headings and six walking frames. An identity selects the body, skin tone, hair, clothing and accessories. Work uniforms override the clothing choices. Construction and finished houses use the modular lot renderer.

The west side has three elevated stations and two rows of market carts. The museum and offices face the plaza from the east. The fair occupies the far side of Station Row. A walkable bridge leads to Blossom Island. Nine cross streets use marked pedestrian routes. Both axes carry traffic. Junctions alternate phases and check whether the last vehicle has cleared before admitting cross traffic.

## Travel

A normal tile takes 625 ms and a diagonal 884 ms. This is a brisk game pace of 3.2 m/s. Directional input is screen-relative. The browser buffers brief taps, allows chords and can slide along one legal side of a blocked diagonal. The server owns the path, checks its revision, rejects blocked destinations and keeps the active step and clock on a redirect. The shared alarm finishes doorway walks and advances active staff jobs and construction. Town and café snapshots include connected people in that place.

Thirteen avenues and nine boulevards cross the region. Avenue crossings start at column 4 and repeat every eight tiles. Each lane center is 0.94 tiles from the divider. Edge lines give the road a painted width of 3.56 tiles. The host integrates traffic in steps of at most 1/60 s. Vehicles reserve room for the full body before crossing a queue, brake for pedestrians, turn into bays and dwell at stops. Their starting positions represent a service day already in progress. A vehicle enters an end garage, pauses, and rejoins the opposite lane after checking clearance. Its identity stays the same.

## Street services and market

| Vehicle | Activity |
| --- | --- |
| Taxi | A shopper hails a cab, boards and gets out at a second stop |
| Ambulance | A cyclist and walker collide. A medic provides first aid and escorts the patient to a clinic |
| Bus | A commuter walks to a stop, boards and gets off farther along the line. The station service parks in its bay |
| Police | A bag is taken. The victim reports the theft and an officer takes a statement |

Vehicle textures contain the body only. Each role owns its walking, waiting and work poses in the actor renderer. An encounter starts with residents on foot. A player can report it or let the witness do so. A call waits until a compatible vehicle on that avenue can brake before the stop. The local server keeps 143 mobile residents, their apartment units, goals, routes, dispatch, riders and 340 vehicles in memory. Residents choose work, shops, home or rest. They weigh walking against the distance to and from transit. Long walks and shopping bags can prompt a curbside taxi request. A pickpocket needs contact with a shopper carrying a purchase. A bicycle collision requires approaching movement on a serviceable sidewalk. These rules produce a variable number of calls, including quiet periods. Staff outside vehicles retain their server jobs. Lighting, minigames and discovery effects are local.

While someone is in town, the server sends the same town frame to town clients approximately every 100 ms. The browser interpolates about 135 ms behind the host and holds the last frame during a gap. The clock runs while someone is outdoors or in a station. Station clients receive only the commuters in that hall and shared room presence. The two-player local prototype sends full frames. Measure bandwidth and load before considering larger groups.

## Transport

The western rail corridor runs along column 17. Three connected pixel coaches travel above a separate deck at an elevation of 228 world pixels. The supports use blocked land tiles. A ticket hall and lift mark each entrance in column 19. North Gardens, Liwasan Central and South Quay serve rows 5, 33 and 60. The train takes ten seconds per leg and dwells for six seconds. It changes ends at the outer stations. The same service clock drives its position, doors and boarding.

Each station is a separate walkable place. An empty Skycard can be loaded for five credits at the counter. The host checks the completed walk, gate, station, direction and balance before deducting one credit. Cancellation or disconnect before boarding refunds that credit. A boarded passenger reaches the destination hall. The card stays private and persists only for the life of the local server. Commuters use the same fare and load values and keep their identities at the counter and turnstiles.

For road service a player chooses a directed route. The server checks the route ID, place, arrival and pickup distance before accepting a booking. The browser follows the booked vehicle. The server assigns an available destination tile on arrival. People can share trains and buses. A taxi accepts one request. Road services stay on their own avenue.

Twelve stalls sell snacks, fruit, drinks and flowers. One item costs one of four free visit tickets. The server verifies adjacency after arrival, deduplicates retries and returns bag contents only to the purchaser. Tickets and items are local, non-tradable and reset on a fresh join. The menu displays the balance and contents. Kape remains the playable indoor venue.

## Checks

Run `npm test`, `npm run build:web`, `npm run check:decisions` and `npm run playtest:local`. Use `npm run check:browser` to launch an isolated test world and client. Override `CHROME_PATH` for a different Chromium executable. Screenshots land under `dist/checks`.
