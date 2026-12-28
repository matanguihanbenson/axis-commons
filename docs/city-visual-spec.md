# Axis Commons · Liwasan Park

[Local controls](help-local.md) · [Playtest](playtest.md) · [Asset prompts](../web/public/assets/city/README.md)

Local implementation for owner review. Decisions D-051, D-068, D-082 through D-119.

## Ground and depth

The shared town layout spans 360 × 376 tiles in 25 districts. Each tile represents 2 m along a world axis. A 128 × 64 diamond has its center at ((x − y + height) × 64, (x + y + 1) × 32). The browser maps pointer coordinates through the actual scene transform, including canvas scaling. The camera follows the interpolated actor from the first frame. The promenade follows the shore. Every avenue and boulevard ends in a covered depot on land. Vehicles drive fully inside before reversing during their layover. The near entrance clips the body at its jamb and lintel. At the far end the solid wall and roof occlude the vehicle.

The supplied isometric pack covers the ground. The renderer inverse-projects the camera bounds, builds nearby 8 × 8 blocks with tiles, paint and depth-sorted sprites, and keeps an extra margin ready for travel. It releases distant blocks. Shared textures, the tile index and the collision grid stay in memory. Shops occupy 3 × 3 blocked footprints. The center fountain uses a 3 × 3 base and animated spray and ripples. Players and NPCs use the same 40-pixel art grid and 1.94 world scale. Buildings and tall props fade when they obscure the local player.

Five transparent sheets in `web/public/assets/city/` supply shops, landmarks, attractions, gardens and café furniture. Alpha masks for the visible pixels also handle pointer picking. The loader preserves hard pixel steps on people and props. Buildings and attractions use a higher-resolution grid and linear filtering to reduce shimmer during camera motion. The shared male and female bases in `dolls.ts` have eight headings and six walking frames. Each visible facing produces one strip on demand. The original base sheets remain in the asset archive. An identity selects the body, skin tone, hair, clothing and accessories. Work uniforms override the clothing choices. Construction and finished houses use the modular lot renderer.

The west side has three elevated stations and two rows of market carts. The museum and offices face the plaza from the east. Orchard Fair and Canopy Zoo flank Orchard End station. The wheel, carousel, arcade and playground share the fairgrounds. The zoo has six walkable viewing areas around animated, fenced animal exhibits. A walkable bridge leads to Blossom Island. Twelve cross streets use marked pedestrian routes. Both axes carry traffic. Junctions alternate phases and check whether the last vehicle has cleared before admitting cross traffic.

## Travel

A normal tile takes 625 ms and a diagonal 884 ms. This is a brisk game pace of 3.2 m/s. Directional input is screen-relative. The browser buffers brief taps, allows chords and can slide along one legal side of a blocked diagonal. The server owns the path, checks its revision, rejects blocked destinations and keeps the active step and clock on a redirect. The shared alarm finishes doorway walks and advances active staff jobs and construction. Town and café snapshots include connected people in that place.

Seventeen avenues and twelve boulevards cross the region. Avenue crossings start at column 4 and repeat every eight tiles. Each lane center is 0.94 tiles from the divider. Edge lines give the road a painted width of 3.56 tiles. The host integrates traffic in steps of at most 1/20 s. Vehicles reserve room for the full body before crossing a queue, brake for pedestrians, turn into bays and dwell at stops. Their starting positions represent a service day already in progress. A vehicle enters an end garage, pauses, and rejoins the opposite lane after checking clearance. Its identity stays the same.

## Street services and market

| Vehicle | Activity |
| --- | --- |
| Taxi | A shopper hails a cab, boards and gets out at a second stop |
| Ambulance | A cyclist and walker collide. A medic provides first aid and escorts the patient to a general hospital |
| Bus | A commuter walks to a stop, boards and gets off farther along the line. The station service parks in its bay |
| Police | A bag is taken. The victim reports the theft and an officer takes a statement |

The vehicle model projects the cabin, wheels and lamps together. Trains, buses and taxis open and close their doors during a stop. Each role owns its walking, waiting and work poses in the actor renderer. An encounter starts with residents on foot. A player can report it or let the witness do so. Dispatch checks for a driver with braking room on the correct side. A vehicle on a connecting boulevard may also approach the pickup if it can turn safely. The local server keeps 308 roaming residents, 256 additional car owners and a fleet of 628 vehicles including parked cars in memory. Residents choose work, shops, home or rest. They weigh walking against the distance to and from transit. Long walks and shopping bags can prompt a curbside taxi request. A pickpocket needs contact with a shopper carrying a purchase. A bicycle collision requires approaching movement on a serviceable sidewalk. These rules produce a variable number of calls, including quiet periods. Staff outside vehicles retain their server jobs. Manual lamp switches, minigames and discovery effects are local.

While someone is in town, the server sends the same town frame to town clients approximately every 100 ms. The browser interpolates about 135 ms behind the host and holds the last frame during a gap. The clock runs while someone is outdoors or in a station. After a host delay, the timetable advances through missed dwell windows, with a 30-second cap on each live tick. Street physics catches up at most 300 ms per tick. Station clients receive only the commuters in that hall and shared room presence. The two-player local prototype sends full frames. Measure bandwidth and load before considering larger groups.

## Transport

Six north-south corridors and a northern return viaduct form a continuous double-track loop. Coach positions wrap by distance along each track. Nine three-car trains per direction serve 32 stations across 25 districts. Each stop lasts six seconds followed by ten seconds of travel, except for the 74-second express run across the northern edge. The service repeats at each platform every 64 seconds. A rider can reach any other station on a single fare without transferring. Supports use blocked ground tiles and distant track spans leave the display list.

Each station is a separate walkable place. An empty Skycard can be loaded for five credits at the counter. The host checks the completed walk, gate, station, direction and balance before deducting one credit. Cancellation or disconnect before boarding refunds that credit. The host reserves three seconds at each end for the lift and the platform walk. Two numbered lifts connect the paid hall to the corresponding track. The camera follows the rider to the platform, aboard the train and down into the destination hall. The card stays private and persists only for the life of the local server. Commuters use the same fare and load values and keep their identities at the counter and turnstiles.

For road service the player selects a destination on the phone. The server plans a curb pickup and a legal journey from the actual location. The browser follows the booked vehicle. The server assigns an available destination tile on arrival. People can share trains and buses. A taxi accepts one request. A local pool serves linear routes. Drivers can also choose a connected street and a safe stopping point. Through services from the park approach the destination on its curb side. A turning driver reserves the junction, waits for earlier traffic and steers along a curve. Host snapshots carry world positions, lane orientation and turn heading.

The host calendar starts on a representative March day at 08:00. Each game hour takes one active minute and each month lasts one game day. The repeating year includes a winter from December through February. Forecasts change every two game hours. Temperature determines whether precipitation freezes. Rain and snowmelt add to road water, which drains and evaporates. Road grip changes cornering speed, braking, acceleration and spacing. The surface model is shared across town. Clients project local patches of snow, water, tire spray, lit windows and headlamps. Reduced motion disables particles.

Private cars have eight body styles and forty combinations of body and paint. Each owner has a home, a workplace and a fixed vehicle. Curbs connect to home garages or shared underground ramps. Parking is modeled at the entrance. Two general hospitals have four emergency bays between them. A reported collision triggers a dispatch, a medic pickup and an admission at a receiving hospital. Private cars and emergency vehicles cannot be booked as public transport.

Twelve stalls sell snacks, fruit, drinks and flowers. One item costs one of four free visit tickets. The server verifies adjacency after arrival, deduplicates retries and returns bag contents only to the purchaser. Tickets and items are local, non-tradable and reset on a fresh join. The menu displays the balance and contents. Kape remains open for café visits.


## Player vehicles and B1

Each eligible hotel or apartment entrance opens its own shared six-bay deck. The scene uses a top-down pixel floor with a mint lift zone, key kiosk, numbered spaces, bay lights, service cabinets and a striped ramp. Green means available and red means occupied or held. The overhead vehicle and the street sprite use the same model and paint. Select a destination to pull out, or a bay to reverse in.

The host owns keys, bay assignments, reservations, routes, driving speed and manoeuvre times. Only co-present visitors see the other parked cars. Street clients follow a driver's vehicle using the same timed positions as other traffic. The shutter is recessed behind the walkable pavement. A curved driveway pose follows the transition from the gate to the lane. Queue calculations allow for zebra stripes on the far side of a junction. Idle drivers consider existing and inbound traffic when choosing an address.


## Lobbies, keys and private rooms

All apartment and hotel footprints have street entrances. A public B1 connects to the elevator of the same building. A building without an attached B1 omits that floor. The host creates the current interior map on first use, using the furniture rectangles shared with the pixel renderer. Lobbies have a staffed desk and seating, corridors have four numbered doors per floor, and private units have a bedroom, lounge, wardrobe and light switch. Apartments have kitchen counters and hotel rooms have a desk and luggage.

The server checks completed walks, proximity, floor bounds, occupancy, and the requesting member's key. A hotel key and an apartment key are independent. A key marks a door only for its holder. A floor has shared presence and each unit has separate presence. No floor list exposes who holds a room.

## Night lighting

The ground and unlit sprite surfaces take the sky tint. Separate masks restore lit windows, signs and vehicle cabins. Apartment glass follows awake residents at home. The renderer groups adjacent glass pixels into panes so light color stays consistent across a window. Painted trim and roof details are excluded by sprite-specific regions. Static structures use a denser pixel grid with matched texture filtering for their lighting layers. The streamed road blocks add poles, soft light on the pavement and wet streaks in rain. Decorative fixtures, markets and the fountain have their own light colors. Station and train lighting follows the same clock. Rail headlights and tail markers swap ends with the direction of travel. The room light switch affects only that room.

## Southern shore

The street grid ends at row 359. A three-tile promenade and white sand stretch across the next 16 rows. Palm clusters, canopies and vendors leave a clear walk along the water. The ocean uses periodic color fields and separate glints. Beach foam follows the tide on the same projected plane. Reduced motion freezes the water. Street services use the nearest legal curb, followed by the last walk to the selected point.

## Phone and map

The overview distinguishes districts, stations and Pearl Beach. Local view uses a separate cached drawing of the actual streets, parks, rail line and buildings. Selecting a location changes the phone destination. The driver and route use the current vehicle position and pending turns. B1 and corridors receive only the resident poses at that address.

## Checks

Run `npm test`, `npm run build:web`, `npm run check:decisions` and `npm run playtest:local`. Use `npm run check:browser` to launch an isolated test world and client. Override `CHROME_PATH` for a different Chromium executable. Screenshots land under `dist/checks`. After `npm run build`, run `node scripts/two-player-fps.mjs` and repeat with `--rain`. The two separate 1280 × 800 windows use the same local world. One city bus starts a tile before its regular park pickup for a repeatable trip to Orchard Fair. Each client records post-render ticker intervals for movement, zoom and an occupied bus in motion. Samples in `dist/checks/fps-*.json` include the graphics adapter, world population, average FPS, 95th percentile frame time and worst frame. The weather override runs only on the isolated benchmark host. For the station check, run `node scripts/browser-click-check.mjs --rail`.

### Two-player measurement on 21 December 2026

Local Chromium used the Intel UHD Direct3D 11 adapter. Both headless windows stayed visible at 1280 × 800 and device pixel ratio 1. The city had 628 vehicles. In daylight, the first client received 312 actor poses and 370 vehicles outside depots. At night in rain, the first client received 312 actor poses and 370 vehicles outside depots.

The post-render ticker measures completed game frames per elapsed second, including stalls. It cannot verify physical monitor presentation. These are short samples from one computer. The bus trip includes braking and yielding. Both players rode the same bus through normal traffic after a staged park pickup.

| Conditions | Activity | Player | Seconds | FPS | P95 interval (ms) | Longest interval (ms) |
| --- | --- | --- | ---: | ---: | ---: | ---: |
| Day | Walk | Ana | 8 | 26.9 | 87.5 | 214.9 |
| Day | Walk | Ben | 8 | 29.6 | 68.7 | 444.4 |
| Day | Zoom | Ana | 10.5 | 28.1 | 76.8 | 582.8 |
| Day | Zoom | Ben | 10.5 | 36.2 | 60 | 136.3 |
| Day | Bus | Ana | 11 | 41.6 | 44.6 | 93.4 |
| Day | Bus | Ben | 11 | 39.1 | 46.5 | 137.9 |
| Rain at night | Walk | Ana | 9.2 | 25.4 | 81.7 | 178.3 |
| Rain at night | Walk | Ben | 8.1 | 24.9 | 83.9 | 209.5 |
| Rain at night | Zoom | Ana | 11.6 | 22.9 | 114 | 248 |
| Rain at night | Zoom | Ben | 11.6 | 25.8 | 103.7 | 236.6 |
| Rain at night | Bus | Ana | 11 | 25.9 | 80.4 | 302.3 |
| Rain at night | Bus | Ben | 11 | 22 | 96.1 | 694.8 |

The two windows share one GPU. Frame times still spike under load. A steady 60 FPS would require a 16.7 ms interval.

### D-120 · Two-player retest on 21 December 2026

Local Chromium used the Intel UHD Direct3D 11 adapter. Both headless windows stayed visible at 1280 × 800 and device pixel ratio 1. The city had 628 vehicles. In daylight, the first client received 314 actor poses and 368 vehicles outside depots. At night in rain, the first client received 309 actor poses and 368 vehicles outside depots.

The post-render ticker measures completed game frames per elapsed second, including stalls. It cannot verify physical monitor presentation. These are short samples from one computer. The bus trip includes braking and yielding. Both players rode the same bus through normal traffic after a staged park pickup.

| Conditions | Activity | Player | Seconds | FPS | P95 interval (ms) | Longest interval (ms) |
| --- | --- | --- | ---: | ---: | ---: | ---: |
| Day | Walk | Ana | 11.6 | 20.9 | 72.1 | 2320.5 |
| Day | Walk | Ben | 11.6 | 22.3 | 60.2 | 1430.6 |
| Day | Zoom | Ana | 11.9 | 23.5 | 67.6 | 2208.9 |
| Day | Zoom | Ben | 11.9 | 22.8 | 62.5 | 2318.6 |
| Day | Bus | Ana | 11.1 | 47 | 40.1 | 78.7 |
| Day | Bus | Ben | 11.1 | 49.7 | 34.4 | 62.9 |
| Rain at night | Walk | Ana | 11.3 | 52.9 | 32.7 | 60.4 |
| Rain at night | Walk | Ben | 11 | 50.9 | 35.5 | 85.4 |
| Rain at night | Zoom | Ana | 9 | 46.1 | 38.4 | 718.9 |
| Rain at night | Zoom | Ben | 9 | 46.9 | 41.5 | 242.1 |
| Rain at night | Bus | Ana | 11 | 54.1 | 29.2 | 52 |
| Rain at night | Bus | Ben | 11 | 54.7 | 29.4 | 59 |

The diagnostic option `--profile` adds CPU samples and WebGL counters. It was off for this table. The dedicated test bus waited at the curb until assigned. The two windows share one GPU. Frame times still spike under load. A steady 60 FPS would require a 16.7 ms interval.

### D-121 through D-125 · Trying the island routes locally

Start the game with `npm run dev`. The local address is `http://localhost:5173`. Keep the same host running for both players. UTC controls the date and season on port 8080. The game still advances one daylight cycle every 24 minutes of simulation. Tests use a separate fixture clock.

- Drag the main view to look around. Use **Recenter**, Home or Escape to return. Turn on **Sound** to hear the nearest vehicles and trains. The sound follows the camera. Movement and travel work with sound off.
- In Liwasan use **M** for the city map or **P** for the phone. Choose a street destination on the map or search by name. For rail, go into a station, load the card if needed, tap through and select the destination station on the map. The lift leads to the platform.
- Select **Islands**, or open the link from the phone. Choose Solara, Highwater, Westhaven or Coral Bay. Use a landmark or click the destination map. Bus and taxi passengers see the underwater crossing. On an outer island, the same planner also handles local travel. Choose Liwasan to return.
- For the metro, visit a stop and choose another stop on the same island. The train calls every 20 seconds along the line. The wait depends on its direction. Boarding is tied to its five-second stop.
- For a flight or boat, use **Walk to airport**, **Walk to pier** or **Ride to** the gate. Reopen **Islands** on arrival and select the service and destination. Collect the free airline ticket or register a jet, helicopter or yacht there. Tickets are single-use. Private ownership lasts until the local server process ends.
- On a built client, run `node scripts/browser-click-check.mjs --rail`, `node scripts/browser-click-check.mjs --islands` or `node scripts/browser-click-check.mjs --islands --flight`. Run `npm run build` before those checks. The island tests include a drag and recenter check, an underwater crossing and either the return by bus or the flight back.

The four new maps share a 240 × 240 plan. The core has shopping streets, suppliers, a business district, public services and an amusement park. Outside the core there are open plots, avenues, a skyway, a metro, a port and an airport. Streets have two general lanes, a bus lane and a cycle track in each direction. The crossing lights follow the last bike through the crossing. The skyway and metro have separate supports.

This is the first playable version. Island transfers use the same isometric world and shared travel clock. Players choose destinations on the map. Airliners follow ticket, boarding, taxiing, takeoff and landing stages. A registered player car can cross with its owner. Branded island suppliers drive to assigned Liwasan shops and return to their own berths. Freight routes do not manage stock. Open plots remain reserved for a future building tool. Outer-island traffic follows shared schedules.

### D-120, D-126 and D-127 · Expanded city retest on 21 December 2026

The earlier D-120 table predates the rail clearance and island work. The expanded map's development run below used the same 1280 × 800 windows, Intel UHD adapter, city population settings and rainy-night fixture. The two clients each reported 628 vehicles, 368 outside depots and 327 actor poses when the test began. The previous loss of parked cars is covered by a population regression test.

| Condition | Activity | Player | Seconds | FPS | P95 interval (ms) | Longest interval (ms) |
| --- | --- | --- | ---: | ---: | ---: | ---: |
| Rain at night | Walk | Ana | 46.1 | 33.2 | 53.6 | 413.9 |
| Rain at night | Walk | Ben | 46.1 | 31.2 | 61.5 | 404.5 |
| Rain at night | Zoom | Ana | 10.4 | 47.2 | 39.8 | 230.6 |
| Rain at night | Zoom | Ben | 10.4 | 46.3 | 44.7 | 191.5 |

The first development run above includes a long wait for movement while both windows continued drawing. On the next full attempt, both clients started with 321 actor poses and 628 vehicles. Ana and Ben recorded 16.2 and 15.5 FPS walking, then 19.6 and 15.4 FPS zooming. The worst interval was 1549.4 ms. Both full runs boarded the same bus, but it waited near the crossing past the moving-vehicle deadline. Neither produced a valid bus sample. The multiplayer socket test successfully completed a separate shared trip to West Station.

The isolated `node scripts/two-player-fps.mjs --rain --ride-only` fixture books two passengers directly on the host. It initializes 7.3 seconds of normal simulation for boarding, waits for the shared bus to move more than one tile, then samples the two windows under normal host timing. It measures ride rendering separately from walking, booking latency and the wait to leave the curb. In the isolated check the bus advanced roughly 0.6 tiles within 90 seconds. The movement threshold prevented an FPS claim from this run.

Performance is variable. Earlier attempts timed out during movement and pickup. A separate local bundle run before the boarding fix saw 25.1 and 23.9 FPS walking, 17.8 and 19.8 FPS zooming and a worst interval of 2.1 seconds. During troubleshooting, Windows reported 777 MB available and heavy paging between runs. These samples measure this computer under load. They cannot isolate the cost of the new map. The 60 FPS target and host stalls remain open.

### D-128 · Delayed street clock retest

The development fixture used two foreground Chromium clients at 1280 × 800 on Intel UHD, 628 vehicles, 369 initially outside depots and 320 actor poses. Each client walked to the park and boarded the same scheduled bus. Both moved 5.4 tiles during the ride sample. The test includes the pickup workflow and validates night and rain throughout. The scheduled bus is staged at the pickup until both clients request service.

| Activity | Ana FPS | Ben FPS | Ana P95 ms | Ben P95 ms | Ana worst ms | Ben worst ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Walking | 24.6 | 23.7 | 95.2 | 104 | 998.3 | 615.2 |
| Zooming | 23.4 | 24.3 | 118.9 | 126.2 | 1323.1 | 669.9 |
| Moving bus | 19.3 | 19.4 | 132.5 | 124.6 | 239.1 | 300.1 |

The host took longer than real time to drain the backlog. This completed journey does not establish stable performance. Run `node scripts/two-player-fps.mjs --rain` after building to repeat the test.

### D-129 to D-132 · Two-player rain retest and travel improvements

The same two-client foreground Chromium fixture ran at 1280 × 800 on Intel UHD. It retained 628 vehicles, 329 actor poses and 369 active vehicles. Both players walked, zoomed and boarded the same bus during night-time summer rain.

| Activity | Ana FPS | Ben FPS | Ana P95 ms | Ben P95 ms | Ana worst ms | Ben worst ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Walking | 37.1 | 41.1 | 51.9 | 48.7 | 550.2 | 435.3 |
| Zooming | 44.4 | 50.1 | 51.4 | 42.9 | 320.9 | 117.1 |
| Moving bus | 59.1 | 59.4 | 22.9 | 22.6 | 69.4 | 47.4 |

Both clients rode the same plaza bus and moved 8.6 tiles during the eleven-second ride sample. Bus travel is close to 60 FPS. Walking and zooming still miss the target, and intermittent long frames remain. Stable 60 FPS is not established. The browser checks also completed the Liwasan-to-Solara glass passage and the ticketed return flight. A separate drag-and-zoom check showed the full runway and terminal.

The follow-up two-client rainy-night ride-only check boarded both players onto `plaza-avenue--1-0`, then timed out after 90 seconds without one tile of visible movement. Its shared world clock advanced 3.6 simulation seconds during that wait. A direct replay of the staged server simulation moved the same bus 7.8 tiles in five simulated seconds, which confirms the route advances in that isolated case but does not validate live browser/server cadence. Chromium took 29 seconds to receive Ana's first frame and 103 seconds to receive Ben's first frame in this attempt. The airport screenshot was refreshed after the raised causeway was added and shows the full airport within the drag limits. Treat the last performance run as failed; the 60 FPS target and live bus cadence remain open.

### D-134 · Island vehicle scale, signals and drop-off

Road vehicles use the same profile-derived pixel width on the city, outer islands and passenger-trip overlays. Cross-island trips follow the bus or taxi cruise profiles and wait through red signal phases. The shared route timer keeps a bus or taxi visible as the passenger reaches the curb and continues along the destination road. Releasing a camera drag restores the normal canvas cursor. The latest `npm test` run passed all 157 tests; the Chromium airport-pan check also passed with the cursor-release assertion.

### D-135 · Traffic at the tunnel and shop deliveries

The live world uses the same street simulation for city drivers, island traffic and booked road journeys. A vehicle waiting inside a portal takes its turn when the receiving lane has space. The passenger camera follows that vehicle. The client draws one road sprite per driver and uses its own travel overlay during the underwater leg. Road arrival times change with the queue.

A delivery truck turns into a bay beside the shop. Drivers behind it wait during the maneuver. The opposite lane must clear for a far-side turn. Both lanes reopen while the handler unloads. The truck checks the sidewalk and waits for room to reverse before it rejoins traffic. A second supplier for the same bay waits off the street until the first truck has cleared it.

### D-136 · Glass passage and street visibility

A road crossing follows the same isometric camera from the transit canopy, down to the submerged road and back through the far portal. The host sends distance along the crossing. The client keeps that distance through the map handoff. The road reaches full depth after 26 tiles and has a matching climb at the other shore. The crossing takes 36 seconds before any wait for a gap in the destination lane.

The water surface is translucent over the passage. The tunnel lighting, glass ribs and seabed stay anchored to the road. Schools, rays and turtles move independently. Reduced motion holds the ambient swimmers still.

Street props, pedestrians, buildings, vehicles and their lighting use ground contact for draw order. Portals have a raised canopy and separate posts. Bridge pedestrians cross above traffic. Stores have marked receiving bays and a gap through the median where their service street crosses the avenue.

### Continuous rainy-night test, D-137 and D-138

Run `npm run build` then `node --expose-gc scripts/two-player-fps.mjs --islands --bundle --rain`. The isolated fixture holds the forecast at rainy 20:30 on the server and both 1280 by 800 clients. The simulation, traffic and dispatch clocks advance normally. Each client logs every rendered frame after both players connect. The test rejects hidden clients, frame caps and changes out of the rainy night. Reports stay under `dist/checks`. Use `node scripts/truck-check.mjs` to check truck frames and day and night road lighting. Set `CHROME_PATH` to an installed Chromium executable if needed.

The 24 December run used Chromium Headless Shell on Intel UHD. Each initial snapshot had 323 actor records and 628 city vehicle records including 370 active vehicles. The normal full island fleet and regional traffic remained enabled. Both clients walked, zoomed from about 0.26 to 0.78, rode a bus to Westhaven and took separate taxis back. The readings include ordinary waits, both crossings and stage transitions.

| Full 479-second session | Ana | Ben |
| --- | ---: | ---: |
| Mean FPS | 48.2 | 48.5 |
| Walking FPS | 42.2 | 42.4 |
| Zooming FPS | 48.3 | 48.5 |
| Outbound glass passage FPS | 37.8 | 37.8 |
| 95th percentile frame gap | 33.2 ms | 32.8 ms |
| Longest gap | 1,782.6 ms | 1,788.4 ms |
| Gaps of at least 100 ms | 238 | 236 |

Both worst gaps occurred on the approach to a transit. The 60 FPS goal remains open. The traffic file contained 951 observations and 18 unloading events. No estimated body contacts, negative bumper clearances or reverse movements were detected in the observed street traffic. Of 75 waits over 90 simulation seconds, 72 ended before the last recorded observation. This sampled monitor excludes parking maneuvers, ramps and vehicles inside a portal. It writes a report every ten simulated seconds. Results cannot rule out a brief overlap or certify that every queue cleared.

### Earlier sampled test, D-136

The historical `--sampled` test below used nine-second intervals, capped both clients at five FPS between samples and let the forecast advance. The fixture now holds the weather for the complete trip.

The 22 December 2026 Chromium run used Intel UHD Graphics. Both players rode the bus to Westhaven and took separate taxis back to Liwasan. The destination scene is prepared in small batches during the approach. The 9-second crossing sample included the chart change.

| Rainy night | Ana FPS | Ben FPS | Longest frame across both |
| --- | ---: | ---: | ---: |
| Liwasan plaza | 51.3 | 51.5 | 501.7 ms |
| Bus to the portal | 58.0 | 57.3 | 77.0 ms |
| Submerged crossing | 59.6 | 59.6 | 64.6 ms |
| Westhaven arrival | 59.3 | 59.2 | 77.6 ms |

The forecast changed to cloudy before the taxi requests. A return frame took 569 ms. Stable 60 FPS remains open. The monitor recorded ten unloading events and no estimated body intersections in 1,344 observations. Of 50 waits exceeding 90 simulation seconds, 46 ended before the last observation. The two remaining trucks and two cycles require a longer observation than the passenger trip.

After that browser run, the host was changed to leave room for suppliers to merge and to account for queued vehicles and planned turns when selecting routes for idle drivers. In a 930-second host replay with the Westhaven fleet and regional freight, 157 long waits were still open before the routing change and nine after it. The last run recorded 29 unload events and no estimated contacts across 4,646 samples. All 16 inter-island suppliers delivered. One was waiting again at the end. This replay does not measure browser FPS.
